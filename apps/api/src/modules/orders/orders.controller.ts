import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { DatabaseService } from '../../database/database.service';
import { RealtimeService } from '../../common/realtime.module';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Orders & Payments')
@Controller('api/v1/orders')
export class OrdersController {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  @Get('check-pincode/:pincode')
  async checkPincode(@Param('pincode') pincode: string) {
    const clean = pincode.trim();
    if (!/^\d{6}$/.test(clean)) throw new BadRequestException('Enter a valid 6-digit Indian pincode');

    const { rows } = await this.db.query(
      `SELECT * FROM delivery_zones WHERE is_active = TRUE AND ($1 = ANY(pincodes) OR zone_type = 'nationwide')
       ORDER BY CASE WHEN $1 = ANY(pincodes) THEN 0 ELSE 1 END LIMIT 1`,
      [clean],
    );
    const zone = rows[0];
    return {
      pincode: clean,
      serviceable: Boolean(zone),
      zoneName: zone?.zone_name || 'Pan-India Courier',
      sameDayEligible: Boolean(zone?.same_day_eligible),
      storePickupEligible: Boolean(zone?.store_pickup_eligible),
      deliveryCharge: Number(zone?.delivery_charge ?? 49),
      freeAbove: Number(zone?.free_above ?? 999),
      estimatedDays: zone ? `${zone.estimated_days_min}-${zone.estimated_days_max} business days` : '2-6 business days',
    };
  }

  @Post('checkout')
  async createOnlineOrder(
    @Body()
    body: {
      idempotencyKey?: string;
      source?: 'website' | 'whatsapp';
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      deliveryType?: 'delivery' | 'store_pickup';
      shippingAddress?: any;
      pincode?: string;
      couponCode?: string;
      paymentMethod: 'razorpay' | 'cod';
      items: Array<{ variantId: string; sku?: string; quantity: number }>;
    },
  ) {
    if (!body?.items?.length) throw new BadRequestException('Cart is empty');
    if (!body?.customerPhone || !body?.customerName) throw new BadRequestException('Customer name and phone required');

    if (body.idempotencyKey) {
      const dup = await this.db.query(`SELECT * FROM orders WHERE idempotency_key = $1`, [body.idempotencyKey]);
      if (dup.rows[0]) return { order: dup.rows[0], idempotentReplay: true };
    }

    return this.db.transaction(async (tx) => {
      const settingsRes = await tx.query(`SELECT * FROM store_settings LIMIT 1`);
      const settings = settingsRes.rows[0];
      const taxEnabled = Boolean(settings?.tax_registration_enabled);

      const custRes = await tx.query<{ id: string }>(
        `INSERT INTO customers (full_name, phone, email) VALUES ($1,$2,$3)
         ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name, email = COALESCE(EXCLUDED.email, customers.email)
         RETURNING id`,
        [body.customerName, body.customerPhone, body.customerEmail || null],
      );
      const customerId = custRes.rows[0].id;

      const seqRes = await tx.query<{ current_number: number }>(
        `UPDATE invoice_sequences SET current_number = current_number + 1 WHERE prefix = $1 RETURNING current_number`,
        [settings?.invoice_prefix || 'DVPS'],
      );
      const seqNum = seqRes.rows[0]?.current_number || Date.now();
      const orderNumber = `ORD-${settings?.invoice_prefix || 'DVPS'}-${seqNum}`;

      const orderSource = body.source === 'whatsapp' ? 'whatsapp' : 'website';
      // Create order shell first to reserve stock against its UUID
      const oRes = await tx.query(
        `INSERT INTO orders (
          order_number, invoice_number, idempotency_key, source, status, customer_id, delivery_type,
          shipping_address, pincode, coupon_code, payment_status
        ) VALUES ($1,$2,$3,$4,'new',$5,$6,$7,$8,$9,'pending') RETURNING *`,
        [
          orderNumber,
          `INV-${orderNumber}`,
          body.idempotencyKey || null,
          orderSource,
          customerId,
          body.deliveryType || 'delivery',
          JSON.stringify(body.shippingAddress || {}),
          body.pincode || null,
          body.couponCode || null,
        ],
      );
      const order = oRes.rows[0];

      let subtotal = 0;
      let totalTax = 0;
      for (const item of body.items) {
        const qty = Number(item.quantity);
        if (qty <= 0) throw new BadRequestException('Invalid quantity');

        const vRes = await tx.query(
          `SELECT v.*, p.id AS p_id, p.name AS product_name, p.is_expiry_tracked,
                  p.active_status AS p_active_status, p.website_visible AS p_website_visible,
                  COALESCE(v.gst_rate, p.gst_rate, tr.rate_percent, 0) AS tax_rate,
                  COALESCE(tr.is_inclusive, TRUE) AS tax_inclusive
           FROM product_variants v
           JOIN products p ON p.id = v.product_id
           LEFT JOIN tax_rules tr ON tr.id = p.tax_rule_id
           WHERE v.id::text = $1 OR ($2 <> '' AND v.sku = $2)
           ORDER BY CASE WHEN v.id::text = $1 THEN 0 ELSE 1 END
           LIMIT 1`,
          [item.variantId, item.sku || ''],
        );
        const v = vRes.rows[0];
        if (!v || !v.p_active_status || !v.p_website_visible || !v.is_active) {
          throw new BadRequestException(`${v?.product_name || 'Item'} is not available for online ordering`);
        }

        const resOk = await tx.query<{ ok: boolean }>(
          `SELECT reserve_variant_stock($1, $2, $3, 15) AS ok`,
          [v.id, order.id, qty],
        );
        if (!resOk.rows[0]?.ok) {
          throw new BadRequestException('Insufficient stock for one or more items in your cart');
        }
        item.variantId = v.id;
        if (v.is_expiry_tracked) {
          const validBatch = await tx.query<{ qty: string }>(
            `SELECT COALESCE(SUM(available_qty),0)::text AS qty FROM inventory_batches
             WHERE variant_id = $1 AND status = 'active' AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)`,
            [v.id],
          );
          if (Number(validBatch.rows[0]?.qty || 0) < qty) {
            throw new BadRequestException(`Insufficient non-expired stock for ${v.product_name}`);
          }
        }
        const unitPrice = Number(v.website_price ?? v.sale_price ?? v.selling_price);
        const lineTotal = unitPrice * qty;
        const rate = taxEnabled ? Number(v.tax_rate || 0) : 0;
        const lineTax = rate > 0 && v.tax_inclusive ? Number((lineTotal - lineTotal / (1 + rate / 100)).toFixed(2)) : 0;

        subtotal += lineTotal;
        totalTax += lineTax;

        await tx.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, sku, product_name, variant_name, quantity, unit_price, tax_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [order.id, v.p_id, v.id, v.sku, v.product_name, v.variant_name, qty, unitPrice, lineTax, lineTotal],
        );
      }

      // Coupon discount
      let discountAmount = 0;
      if (body.couponCode) {
        const cRes = await tx.query(
          `SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) AND is_active = TRUE AND (ends_at IS NULL OR ends_at > NOW())`,
          [body.couponCode.trim()],
        );
        const c = cRes.rows[0];
        if (c && subtotal >= Number(c.min_order_amount || 0)) {
          discountAmount = c.discount_type === 'percent' ? (subtotal * Number(c.discount_value)) / 100 : Number(c.discount_value);
          if (c.max_discount_amount) discountAmount = Math.min(discountAmount, Number(c.max_discount_amount));
          discountAmount = Number(discountAmount.toFixed(2));
          await tx.query(`UPDATE coupons SET used_count = used_count + 1 WHERE id = $1`, [c.id]);
        }
      }

      const netSubtotal = Math.max(0, subtotal - discountAmount);
      const shippingCharge =
        body.deliveryType === 'store_pickup' || netSubtotal >= Number(settings?.free_shipping_threshold ?? 999)
          ? 0
          : Number(settings?.flat_shipping_fee ?? 49);
      const totalAmount = Number((netSubtotal + shippingCharge).toFixed(2));

      const updated = await tx.query(
        `UPDATE orders SET subtotal = $2, discount_amount = $3, tax_amount = $4, shipping_charge = $5, total_amount = $6, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [order.id, subtotal, discountAmount, totalTax, shippingCharge, totalAmount],
      );

      // If COD, confirm order & commit stock immediately
      if (body.paymentMethod === 'cod') {
        for (const item of body.items) {
          await tx.query(`SELECT commit_stock_fefo($1, $2, 'sale_online', 'online_order', $3, NULL, TRUE)`, [
            item.variantId,
            Number(item.quantity),
            orderNumber,
          ]);
        }
        await tx.query(`UPDATE orders SET status = 'confirmed', updated_at = NOW() WHERE id = $1`, [order.id]);
        await tx.query(
          `UPDATE customers SET lifetime_value = lifetime_value + $2, order_count = order_count + 1, last_order_at = NOW() WHERE id = $1`,
          [customerId, totalAmount],
        );
        this.realtime.emit('online_order', { orderNumber, totalAmount, source: 'website', status: 'confirmed' });
        return { order: { ...updated.rows[0], status: 'confirmed' }, paymentRequired: false };
      }

      // Razorpay order creation (reads Admin-configured keys from store_settings, falling back to env)
      const rzpKey = (settings?.razorpay_enabled && settings?.razorpay_key_id) || process.env.RAZORPAY_KEY_ID;
      const rzpSecret = (settings?.razorpay_enabled && settings?.razorpay_key_secret) || process.env.RAZORPAY_KEY_SECRET;
      let gatewayOrderId = `order_pending_${order.id.slice(0, 8)}`;

      if (rzpKey && rzpSecret) {
        const auth = Buffer.from(`${rzpKey}:${rzpSecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: Math.round(totalAmount * 100),
            currency: 'INR',
            receipt: orderNumber,
          }),
        });
        if (!rzpRes.ok) throw new BadRequestException('Unable to initialize Razorpay order');
        const rzpData = await rzpRes.json();
        gatewayOrderId = rzpData.id;
      }

      await tx.query(
        `INSERT INTO order_payments (order_id, method, amount, status, gateway_order_id, verified_server_side)
         VALUES ($1,'razorpay',$2,'pending',$3,FALSE)`,
        [order.id, totalAmount, gatewayOrderId],
      );

      this.realtime.emit('online_order', { orderNumber, totalAmount, source: 'website', status: 'pending_payment' });

      return {
        order: updated.rows[0],
        paymentRequired: true,
        razorpay: {
          keyId: rzpKey || null,
          mode: settings?.razorpay_mode || 'test',
          gatewayOrderId,
          amountPaise: Math.round(totalAmount * 100),
          currency: 'INR',
          configured: Boolean(rzpKey && rzpSecret),
        },
      };
    });
  }

  @Post('verify-payment')
  async verifyRazorpayPayment(
    @Body() body: { orderId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) {
    const settingsRes = await this.db.query(`SELECT razorpay_enabled, razorpay_key_secret FROM store_settings LIMIT 1`);
    const s = settingsRes.rows[0];
    const rzpSecret = (s?.razorpay_enabled && s?.razorpay_key_secret) || process.env.RAZORPAY_KEY_SECRET;
    if (!rzpSecret) {
      throw new BadRequestException('Razorpay server secret is not configured; cannot verify payment server-side.');
    }
    if (!body?.orderId || !body?.razorpayOrderId || !body?.razorpayPaymentId || !body?.razorpaySignature) {
      throw new BadRequestException('Missing required Razorpay verification fields');
    }
    const expectedSig = crypto
      .createHmac('sha256', rzpSecret)
      .update(`${body.razorpayOrderId}|${body.razorpayPaymentId}`)
      .digest('hex');

    const sigBuf = Buffer.from(body.razorpaySignature, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new BadRequestException('Invalid Razorpay payment signature');
    }

    return this.db.transaction(async (tx) => {
      const oRes = await tx.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [body.orderId]);
      if (!oRes.rows[0]) throw new NotFoundException('Order not found');
      const order = oRes.rows[0];
      if (order.payment_status === 'paid') {
        return { verified: true, orderNumber: order.order_number, alreadyVerified: true };
      }

      const payRes = await tx.query(
        `SELECT gateway_order_id FROM order_payments WHERE order_id = $1 AND method = 'razorpay' LIMIT 1`,
        [order.id],
      );
      if (!payRes.rows[0] || payRes.rows[0].gateway_order_id !== body.razorpayOrderId) {
        throw new BadRequestException('Razorpay order ID does not match this order');
      }

      const items = await tx.query(`SELECT variant_id, quantity FROM order_items WHERE order_id = $1`, [order.id]);
      for (const item of items.rows) {
        await tx.query(`SELECT commit_stock_fefo($1, $2, 'sale_online', 'online_order', $3, NULL, TRUE)`, [
          item.variant_id,
          item.quantity,
          order.order_number,
        ]);
      }

      await tx.query(
        `UPDATE order_payments SET status = 'captured', gateway_payment_id = $2, gateway_signature = $3, verified_server_side = TRUE
         WHERE order_id = $1`,
        [order.id, body.razorpayPaymentId, body.razorpaySignature],
      );
      await tx.query(
        `UPDATE orders SET status = 'confirmed', payment_status = 'paid', updated_at = NOW() WHERE id = $1`,
        [order.id],
      );
      if (order.customer_id) {
        await tx.query(
          `UPDATE customers SET lifetime_value = lifetime_value + $2, order_count = order_count + 1, last_order_at = NOW() WHERE id = $1`,
          [order.customer_id, order.total_amount],
        );
      }
      this.realtime.emit('payment_verified', { orderNumber: order.order_number, totalAmount: order.total_amount });
      return { verified: true, orderNumber: order.order_number };
    });
  }

  @Post('webhooks/razorpay')
  async razorpayWebhook(@Headers('x-razorpay-signature') sig: string, @Body() body: any) {
    const settingsRes = await this.db.query(`SELECT razorpay_webhook_secret FROM store_settings LIMIT 1`);
    const secret = settingsRes.rows[0]?.razorpay_webhook_secret || process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !sig) throw new BadRequestException('Missing webhook secret or signature');
    const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(body)).digest('hex');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const eventType = body?.event || 'webhook';
    const paymentEntity = body?.payload?.payment?.entity;
    const orderEntity = body?.payload?.order?.entity;
    const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const gatewayPaymentId = paymentEntity?.id || null;

    if (gatewayOrderId && (eventType === 'payment.captured' || eventType === 'order.paid')) {
      await this.db.transaction(async (tx) => {
        const payRes = await tx.query(
          `SELECT order_id FROM order_payments WHERE gateway_order_id = $1 LIMIT 1`,
          [gatewayOrderId],
        );
        const orderId = payRes.rows[0]?.order_id;
        if (!orderId) return;

        const oRes = await tx.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
        const order = oRes.rows[0];
        if (!order || order.payment_status === 'paid') return;

        const items = await tx.query(`SELECT variant_id, quantity FROM order_items WHERE order_id = $1`, [order.id]);
        for (const item of items.rows) {
          await tx.query(`SELECT commit_stock_fefo($1, $2, 'sale_online', 'online_order', $3, NULL, TRUE)`, [
            item.variant_id,
            item.quantity,
            order.order_number,
          ]);
        }

        await tx.query(
          `UPDATE order_payments SET status = 'captured', gateway_payment_id = COALESCE($2, gateway_payment_id), verified_server_side = TRUE
           WHERE order_id = $1`,
          [order.id, gatewayPaymentId],
        );
        await tx.query(
          `UPDATE orders SET status = 'confirmed', payment_status = 'paid', updated_at = NOW() WHERE id = $1`,
          [order.id],
        );
        if (order.customer_id) {
          await tx.query(
            `UPDATE customers SET lifetime_value = lifetime_value + $2, order_count = order_count + 1, last_order_at = NOW() WHERE id = $1`,
            [order.customer_id, order.total_amount],
          );
        }
        this.realtime.emit('payment_verified', {
          event: eventType,
          orderNumber: order.order_number,
          totalAmount: order.total_amount,
        });
      });
      return { received: true, event: eventType };
    }

    if (gatewayOrderId && eventType === 'payment.failed') {
      await this.db.transaction(async (tx) => {
        const payRes = await tx.query(
          `SELECT order_id FROM order_payments WHERE gateway_order_id = $1 LIMIT 1`,
          [gatewayOrderId],
        );
        const orderId = payRes.rows[0]?.order_id;
        if (!orderId) return;

        const oRes = await tx.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
        const order = oRes.rows[0];
        if (!order || order.payment_status === 'paid') return;

        await tx.query(`SELECT release_order_reservations($1)`, [order.id]);
        await tx.query(
          `UPDATE order_payments SET status = 'failed', gateway_payment_id = COALESCE($2, gateway_payment_id) WHERE order_id = $1`,
          [order.id, gatewayPaymentId],
        );
        await tx.query(
          `UPDATE orders SET payment_status = 'failed', updated_at = NOW() WHERE id = $1`,
          [order.id],
        );
      });
      this.realtime.emit('payment_failed', { event: eventType, gatewayOrderId });
      return { received: true, event: eventType };
    }

    this.realtime.emit('payment_verified', { event: eventType });
    return { received: true, event: eventType };
  }

  @Post(':id/cancel')
  async cancelOrder(@Param('id') id: string) {
    return this.db.transaction(async (tx) => {
      const existingRes = await tx.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [id]);
      const existing = existingRes.rows[0];
      if (!existing) throw new NotFoundException('Order not found');
      if (existing.status === 'cancelled') {
        return { order: existing, restocked: false };
      }

      await tx.query(`SELECT release_order_reservations($1)`, [id]);

      // Restock committed online deductions (e.g. COD / paid orders) idempotently
      const committedRes = await tx.query(
        `SELECT COUNT(*)::int AS cnt FROM stock_movements
         WHERE ((reference_type = 'online_order' AND reference_id = $2)
                OR (reference_type = 'order' AND reference_id = $1))
           AND movement_type = 'sale_online'`,
        [id, existing.order_number],
      );
      const alreadyRestockedRes = await tx.query(
        `SELECT COUNT(*)::int AS cnt FROM stock_movements
         WHERE ((reference_type = 'online_order' AND reference_id = $2)
                OR (reference_type = 'order' AND reference_id = $1))
           AND movement_type = 'return_restock'`,
        [id, existing.order_number],
      );

      let restocked = false;
      if ((committedRes.rows[0]?.cnt ?? 0) > 0 && (alreadyRestockedRes.rows[0]?.cnt ?? 0) === 0) {
        const itemsRes = await tx.query(`SELECT variant_id, quantity FROM order_items WHERE order_id = $1`, [id]);
        for (const it of itemsRes.rows) {
          const updVar = await tx.query(
            `UPDATE product_variants SET stock_on_hand = stock_on_hand + $2 WHERE id = $1 RETURNING stock_on_hand`,
            [it.variant_id, it.quantity],
          );
          const newBalance = updVar.rows[0]?.stock_on_hand ?? 0;
          await tx.query(
            `UPDATE inventory_batches
             SET available_qty = available_qty + $2, status = 'active'
             WHERE id = (
               SELECT id FROM inventory_batches
               WHERE variant_id = $1
               ORDER BY received_at DESC LIMIT 1
             )`,
            [it.variant_id, it.quantity],
          );
          await tx.query(
            `INSERT INTO stock_movements (variant_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, notes)
             VALUES ($1, 'return_restock', $2, $3, 'order', $4, 'Auto-restocked on order cancellation')`,
            [it.variant_id, it.quantity, newBalance, id],
          );
        }
        restocked = itemsRes.rows.length > 0;
      }

      const { rows } = await tx.query(
        `UPDATE orders SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
        [id],
      );
      return { order: rows[0], restocked };
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'order_manager', 'accountant')
  @Get()
  async listOrders(@Query('source') source?: string, @Query('status') status?: string) {
    const params: any[] = [];
    const conds: string[] = [];
    if (source) {
      params.push(source);
      conds.push(`o.source = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conds.push(`o.status = $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await this.db.query(
      `SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone
       FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
       ${where}
       ORDER BY o.created_at DESC LIMIT 100`,
      params,
    );
    return { orders: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'order_manager', 'accountant', 'cashier')
  @Get(':id/invoice')
  async getOrderInvoice(@Param('id') id: string) {
    const [oRes, iRes, pRes, sRes] = await Promise.all([
      this.db.query(
        `SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email
         FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = $1`,
        [id],
      ),
      this.db.query(`SELECT * FROM order_items WHERE order_id = $1`, [id]),
      this.db.query(`SELECT * FROM order_payments WHERE order_id = $1`, [id]),
      this.db.query(`SELECT * FROM store_settings LIMIT 1`),
    ]);
    if (!oRes.rows[0]) throw new NotFoundException('Order not found');
    return { order: oRes.rows[0], items: iRes.rows, payments: pRes.rows, store: sRes.rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'order_manager')
  @Patch(':id/status')
  async updateStatus(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { status: string; trackingNumber?: string; deliveryPartner?: string },
  ) {
    const { rows } = await this.db.query(
      `UPDATE orders SET
         status = COALESCE($2, status),
         tracking_number = COALESCE($3, tracking_number),
         delivery_partner = COALESCE($4, delivery_partner),
         updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id, body.status, body.trackingNumber || null, body.deliveryPartner || null],
    );
    if (!rows[0]) throw new NotFoundException('Order not found');
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
       VALUES ($1,$2,'update_order_status','order',$3,$4)`,
      [req.user.sub, req.user.roles[0], id, JSON.stringify(body)],
    );
    return { order: rows[0] };
  }
}
