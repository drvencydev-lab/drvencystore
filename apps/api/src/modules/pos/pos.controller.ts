import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { RealtimeService } from '../../common/realtime.module';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Retail POS')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/pos')
export class PosController {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier', 'accountant')
  @Get('dashboard')
  async dashboard(@Req() req: any) {
    const [kpiRes, payRes, shiftRes, recentRes, settingsRes] = await Promise.all([
      this.db.query(`
        SELECT COUNT(*)::int AS total_transactions,
               COALESCE(SUM(total_amount),0)::numeric(12,2) AS todays_sales,
               COALESCE(AVG(total_amount),0)::numeric(12,2) AS avg_bill_value,
               COUNT(*) FILTER (WHERE payment_status = 'pending')::int AS pending_payments,
               COALESCE(SUM(total_amount) FILTER (WHERE status = 'refunded'),0)::numeric(12,2) AS refunds
        FROM orders
        WHERE source = 'pos' AND created_at::date = CURRENT_DATE
      `),
      this.db.query(`
        SELECT op.method, COALESCE(SUM(op.amount),0)::numeric(12,2) AS total
        FROM order_payments op
        JOIN orders o ON o.id = op.order_id
        WHERE o.source = 'pos' AND o.created_at::date = CURRENT_DATE AND op.status = 'captured'
        GROUP BY op.method
      `),
      this.db.query(
        `SELECT s.*, u.full_name AS cashier_name
         FROM pos_shifts s JOIN users u ON u.id = s.cashier_id
         WHERE s.status = 'open'
         ORDER BY s.opened_at DESC LIMIT 1`,
      ),
      this.db.query(`
        SELECT o.id, o.order_number, o.invoice_number, o.total_amount, o.payment_status, o.status, o.created_at,
               c.full_name AS customer_name
        FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
        WHERE o.source = 'pos'
        ORDER BY o.created_at DESC LIMIT 15
      `),
      this.db.query(`SELECT tax_registration_enabled FROM store_settings LIMIT 1`),
    ]);

    const byMethod: Record<string, number> = { cash: 0, upi: 0, card: 0 };
    for (const r of payRes.rows) {
      if (r.method === 'cash') byMethod.cash += Number(r.total);
      else if (r.method === 'upi') byMethod.upi += Number(r.total);
      else byMethod.card += Number(r.total);
    }

    return {
      kpis: kpiRes.rows[0],
      collections: byMethod,
      activeShift: shiftRes.rows[0] || null,
      recentBills: recentRes.rows,
      currentCashier: req.user.fullName,
      taxEnabled: Boolean(settingsRes.rows[0]?.tax_registration_enabled),
    };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('shifts/open')
  async openShift(@Req() req: any, @Body() body: { registerName?: string; openingCash: number }) {
    const existing = await this.db.query(`SELECT id FROM pos_shifts WHERE status = 'open' AND cashier_id = $1`, [
      req.user.sub,
    ]);
    if (existing.rows[0]) return { shift: existing.rows[0], alreadyOpen: true };

    const opening = Number(body.openingCash || 0);
    const { rows } = await this.db.query(
      `INSERT INTO pos_shifts (register_name, cashier_id, opening_cash, expected_cash)
       VALUES ($1,$2,$3,$3) RETURNING *`,
      [body.registerName || 'Counter 1', req.user.sub, opening],
    );
    return { shift: rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('shifts/:id/cash-movement')
  async cashMovement(
    @Req() req: any,
    @Param('id') shiftId: string,
    @Body() body: { movementType: 'expense' | 'withdrawal' | 'deposit'; amount: number; reason: string },
  ) {
    const amt = Number(body.amount);
    if (!amt || amt <= 0) throw new BadRequestException('Positive amount required');

    return this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO pos_cash_movements (shift_id, movement_type, amount, reason, actor_id) VALUES ($1,$2,$3,$4,$5)`,
        [shiftId, body.movementType, amt, body.reason || 'Counter cash movement', req.user.sub],
      );
      if (body.movementType === 'expense') {
        await tx.query(
          `UPDATE pos_shifts SET cash_expenses = cash_expenses + $2, expected_cash = expected_cash - $2 WHERE id = $1`,
          [shiftId, amt],
        );
      } else if (body.movementType === 'withdrawal') {
        await tx.query(
          `UPDATE pos_shifts SET cash_withdrawals = cash_withdrawals + $2, expected_cash = expected_cash - $2 WHERE id = $1`,
          [shiftId, amt],
        );
      } else {
        await tx.query(`UPDATE pos_shifts SET expected_cash = expected_cash + $2 WHERE id = $1`, [shiftId, amt]);
      }
      const { rows } = await tx.query(`SELECT * FROM pos_shifts WHERE id = $1`, [shiftId]);
      return { shift: rows[0] };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('shifts/:id/close')
  async closeShift(@Req() req: any, @Param('id') shiftId: string, @Body() body: { actualCash: number; notes?: string }) {
    return this.db.transaction(async (tx) => {
      const sRes = await tx.query(`SELECT * FROM pos_shifts WHERE id = $1 FOR UPDATE`, [shiftId]);
      if (!sRes.rows[0]) throw new NotFoundException('Shift not found');
      const expected = Number(sRes.rows[0].expected_cash);
      const actual = Number(body.actualCash ?? expected);
      const variance = Number((actual - expected).toFixed(2));

      const { rows } = await tx.query(
        `UPDATE pos_shifts
         SET status = 'closed', actual_cash = $2, cash_variance = $3, notes = $4, closed_at = NOW()
         WHERE id = $1 RETURNING *`,
        [shiftId, actual, variance, body.notes || null],
      );
      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'close_shift','pos_shift',$3,$4)`,
        [req.user.sub, req.user.roles[0], shiftId, JSON.stringify({ expected, actual, variance })],
      );
      return { shift: rows[0] };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Get('held-bills')
  async listHeldBills() {
    const { rows } = await this.db.query(`SELECT * FROM pos_held_bills ORDER BY created_at DESC`);
    return { heldBills: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('held-bills')
  async holdBill(@Req() req: any, @Body() body: { label: string; shiftId?: string; customerId?: string; payload: any }) {
    const { rows } = await this.db.query(
      `INSERT INTO pos_held_bills (shift_id, cashier_id, customer_id, label, payload)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [body.shiftId || null, req.user.sub, body.customerId || null, body.label || `Hold-${Date.now()}`, JSON.stringify(body.payload)],
    );
    return { heldBill: rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Delete('held-bills/:id')
  async deleteHeldBill(@Param('id') id: string) {
    await this.db.query(`DELETE FROM pos_held_bills WHERE id = $1`, [id]);
    return { ok: true };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('checkout')
  async checkout(
    @Req() req: any,
    @Body()
    body: {
      idempotencyKey?: string;
      shiftId?: string;
      customerId?: string;
      customerPhone?: string;
      customerName?: string;
      items: Array<{ variantId: string; quantity: number; discountPercent?: number }>;
      discountAmount?: number;
      couponCode?: string;
      deliveryCharge?: number;
      payments: Array<{ method: 'cash' | 'upi' | 'debit_card' | 'credit_card' | 'store_credit'; amount: number }>;
      notes?: string;
    },
  ) {
    if (!body?.items?.length) throw new BadRequestException('Cart items are required');
    if (!body?.payments?.length) throw new BadRequestException('At least one payment method is required');

    // Idempotency check
    if (body.idempotencyKey) {
      const dup = await this.db.query(`SELECT * FROM orders WHERE idempotency_key = $1`, [body.idempotencyKey]);
      if (dup.rows[0]) return { order: dup.rows[0], idempotentReplay: true };
    }

    return this.db.transaction(async (tx) => {
      // Check store tax config (never hardcoded!)
      const settingsRes = await tx.query(`SELECT * FROM store_settings LIMIT 1`);
      const settings = settingsRes.rows[0];
      const taxEnabled = Boolean(settings?.tax_registration_enabled);

      // Resolve or create customer if phone provided
      let customerId = body.customerId || null;
      if (!customerId && body.customerPhone) {
        const cRes = await tx.query<{ id: string }>(
          `INSERT INTO customers (full_name, phone) VALUES ($1,$2)
           ON CONFLICT (phone) DO UPDATE SET full_name = COALESCE(NULLIF($1,''), customers.full_name)
           RETURNING id`,
          [body.customerName || 'Walk-in Customer', body.customerPhone],
        );
        customerId = cRes.rows[0].id;
      }

      // Generate sequential invoice & order numbers
      const seqRes = await tx.query<{ current_number: number }>(
        `UPDATE invoice_sequences SET current_number = current_number + 1, updated_at = NOW()
         WHERE prefix = $1 RETURNING current_number`,
        [settings?.pos_invoice_prefix || 'POS'],
      );
      const seqNum = seqRes.rows[0]?.current_number || Date.now();
      const invoiceNumber = `${settings?.pos_invoice_prefix || 'POS'}-${seqNum}`;
      const orderNumber = `ORD-${invoiceNumber}`;

      let grossSubtotal = 0;
      let totalLineDiscount = 0;
      let subtotal = 0;
      let totalTax = 0;
      let exclusiveTax = 0;
      const lineItems: any[] = [];

      for (const item of body.items) {
        const qty = Number(item.quantity);
        if (qty <= 0) throw new BadRequestException('Quantity must be > 0');

        const vRes = await tx.query(
          `SELECT v.*, p.id AS p_id, p.name AS product_name, p.is_expiry_tracked,
                  p.active_status AS p_active_status, p.pos_visible AS p_pos_visible,
                  COALESCE(v.gst_rate, p.gst_rate, tr.rate_percent, 0) AS tax_rate,
                  COALESCE(tr.is_inclusive, TRUE) AS tax_inclusive
           FROM product_variants v
           JOIN products p ON p.id = v.product_id
           LEFT JOIN tax_rules tr ON tr.id = p.tax_rule_id
           WHERE v.id = $1 FOR UPDATE OF v`,
          [item.variantId],
        );
        const v = vRes.rows[0];
        if (!v) throw new BadRequestException(`Variant ${item.variantId} not found`);
        if (!v.p_active_status || !v.p_pos_visible || !v.pos_visible || !v.is_active) {
          throw new BadRequestException(`${v.product_name} (${v.variant_name}) is not enabled for POS billing`);
        }

        const discPct = Number(item.discountPercent || 0);
        if (discPct < 0 || discPct > 100) {
          throw new BadRequestException('Item discount percent must be between 0 and 100');
        }
        if (discPct > Number(req.user.maxDiscountPercent || 0) && !req.user.roles.includes('super_admin') && !req.user.roles.includes('business_owner')) {
          throw new ForbiddenException(`Cashier discount limit (${req.user.maxDiscountPercent}%) exceeded`);
        }

        // Prevent selling stock reserved for online orders
        const availableStock = Number(v.stock_on_hand) - Number(v.stock_reserved || 0);
        if (availableStock < qty) {
          throw new BadRequestException(`Insufficient available stock for ${v.product_name} (${v.variant_name}). Available: ${Math.max(0, availableStock)}`);
        }

        // Prevent selling expired products if expiry tracked
        if (v.is_expiry_tracked) {
          const validBatch = await tx.query<{ qty: string }>(
            `SELECT COALESCE(SUM(available_qty),0)::text AS qty FROM inventory_batches
             WHERE variant_id = $1 AND status = 'active' AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)`,
            [v.id],
          );
          if (Number(validBatch.rows[0]?.qty || 0) < qty) {
            throw new BadRequestException(`Insufficient non-expired stock for ${v.product_name} (${v.variant_name})`);
          }
        }

        // Atomic FEFO stock deduction
        const okRes = await tx.query<{ ok: boolean }>(
          `SELECT commit_stock_fefo($1, $2, 'sale_pos', 'pos_order', $3, $4, FALSE) AS ok`,
          [v.id, qty, orderNumber, req.user.sub],
        );
        if (!okRes.rows[0]?.ok) {
          throw new BadRequestException(`Insufficient stock for ${v.product_name}`);
        }

        const unitPrice = Number(v.pos_price ?? v.sale_price ?? v.selling_price);
        const lineGross = unitPrice * qty;
        const lineDiscount = Number(((lineGross * discPct) / 100).toFixed(2));
        const netLine = lineGross - lineDiscount;
        const rate = taxEnabled ? Number(v.tax_rate || 0) : 0;
        const lineTax = rate > 0
          ? (v.tax_inclusive ? Number((netLine - netLine / (1 + rate / 100)).toFixed(2)) : Number(((netLine * rate) / 100).toFixed(2)))
          : 0;

        grossSubtotal += lineGross;
        totalLineDiscount += lineDiscount;
        subtotal += netLine;
        totalTax += lineTax;
        if (!v.tax_inclusive) exclusiveTax += lineTax;
        lineItems.push({
          productId: v.p_id,
          variantId: v.id,
          sku: v.sku,
          productName: v.product_name,
          variantName: v.variant_name,
          quantity: qty,
          unitPrice,
          discountAmount: lineDiscount,
          taxAmount: lineTax,
          lineTotal: v.tax_inclusive ? netLine : netLine + lineTax,
        });
      }

      const billDiscount = Number(body.discountAmount || 0);
      if (billDiscount < 0) {
        throw new BadRequestException('Bill discount cannot be negative');
      }
      if (billDiscount > subtotal) {
        throw new BadRequestException('Bill discount cannot exceed subtotal');
      }
      const isPrivileged = req.user.roles.includes('super_admin') || req.user.roles.includes('business_owner');
      const maxDiscountPct = Number(req.user.maxDiscountPercent || 0);
      if (!isPrivileged && grossSubtotal > 0) {
        const effectiveDiscountPct = ((totalLineDiscount + billDiscount) / grossSubtotal) * 100;
        if (effectiveDiscountPct > maxDiscountPct + 0.01) {
          throw new ForbiddenException(`Total discount (${effectiveDiscountPct.toFixed(1)}%) exceeds cashier limit (${maxDiscountPct}%)`);
        }
      }

      const deliveryCharge = Number(body.deliveryCharge || 0);
      const totalAmount = Math.max(0, Number((subtotal + exclusiveTax - billDiscount + deliveryCharge).toFixed(2)));
      const paidTotal = body.payments.reduce((acc, p) => acc + Number(p.amount), 0);
      if (paidTotal + 0.01 < totalAmount) {
        throw new BadRequestException(`Paid amount (${paidTotal}) is less than total (${totalAmount})`);
      }

      const oRes = await tx.query(
        `INSERT INTO orders (
          order_number, invoice_number, idempotency_key, source, status, customer_id, cashier_id,
          shift_id, delivery_type, subtotal, discount_amount, coupon_code, tax_amount,
          shipping_charge, total_amount, payment_status, notes
        ) VALUES ($1,$2,$3,'pos','delivered',$4,$5,$6,'pos_counter',$7,$8,$9,$10,$11,$12,'paid',$13)
        RETURNING *`,
        [
          orderNumber,
          invoiceNumber,
          body.idempotencyKey || null,
          customerId,
          req.user.sub,
          body.shiftId || null,
          subtotal,
          billDiscount,
          body.couponCode || null,
          totalTax,
          deliveryCharge,
          totalAmount,
          body.notes || null,
        ],
      );
      const order = oRes.rows[0];

      for (const li of lineItems) {
        await tx.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, sku, product_name, variant_name, quantity, unit_price, discount_amount, tax_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [order.id, li.productId, li.variantId, li.sku, li.productName, li.variantName, li.quantity, li.unitPrice, li.discountAmount, li.taxAmount, li.lineTotal],
        );
      }

      let cashAmt = 0, upiAmt = 0, cardAmt = 0;
      for (const pay of body.payments) {
        await tx.query(
          `INSERT INTO order_payments (order_id, method, amount, status, verified_server_side)
           VALUES ($1,$2,$3,'captured',TRUE)`,
          [order.id, pay.method, Number(pay.amount)],
        );
        if (pay.method === 'cash') cashAmt += Number(pay.amount);
        else if (pay.method === 'upi') upiAmt += Number(pay.amount);
        else if (pay.method === 'debit_card' || pay.method === 'credit_card') cardAmt += Number(pay.amount);
      }

      if (body.shiftId) {
        await tx.query(
          `UPDATE pos_shifts SET
             cash_sales = cash_sales + $2,
             upi_sales = upi_sales + $3,
             card_sales = card_sales + $4,
             expected_cash = expected_cash + $2
           WHERE id = $1`,
          [body.shiftId, cashAmt, upiAmt, cardAmt],
        );
      }

      if (customerId) {
        await tx.query(
          `UPDATE customers SET lifetime_value = lifetime_value + $2, order_count = order_count + 1, last_order_at = NOW() WHERE id = $1`,
          [customerId, totalAmount],
        );
      }

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'pos_checkout','order',$3,$4)`,
        [req.user.sub, req.user.roles[0], order.id, JSON.stringify({ invoiceNumber, totalAmount })],
      );

      this.realtime.emit('pos_sale', { invoiceNumber, totalAmount, cashier: req.user.fullName });
      const custInfo = customerId
        ? (await tx.query(`SELECT full_name, phone FROM customers WHERE id = $1`, [customerId])).rows[0] || null
        : null;
      return {
        order: { ...order, customer_name: custInfo?.full_name || body.customerName || null, customer_phone: custInfo?.phone || body.customerPhone || null },
        items: lineItems,
        payments: body.payments,
        store: settings,
      };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier', 'accountant')
  @Get('bills/:id')
  async getBillForReprint(@Param('id') id: string) {
    const [oRes, iRes, pRes, sRes] = await Promise.all([
      this.db.query(
        `SELECT o.*, c.full_name AS customer_name, c.phone AS customer_phone
         FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
         WHERE o.id = $1`,
        [id],
      ),
      this.db.query(
        `SELECT sku, product_name AS "productName", variant_name AS "variantName", quantity, unit_price AS "unitPrice",
                discount_amount AS "discountAmount", tax_amount AS "taxAmount", line_total AS "lineTotal"
         FROM order_items WHERE order_id = $1`,
        [id],
      ),
      this.db.query(`SELECT method, amount, status FROM order_payments WHERE order_id = $1`, [id]),
      this.db.query(`SELECT store_name, address_line1, phone FROM store_settings LIMIT 1`),
    ]);
    if (!oRes.rows[0]) throw new NotFoundException('Bill not found');
    return { order: oRes.rows[0], items: iRes.rows, payments: pRes.rows, store: sRes.rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('returns')
  async createReturn(
    @Req() req: any,
    @Body()
    body: {
      orderId: string;
      returnType: 'return' | 'exchange';
      reason: string;
      refundAmount: number;
      refundMethod: string;
      restockInventory?: boolean;
      shiftId?: string;
    },
  ) {
    if (!body.orderId || !body.reason) throw new BadRequestException('orderId and reason required');
    return this.db.transaction(async (tx) => {
      const oRes = await tx.query(
        `SELECT * FROM orders WHERE id::text = $1 OR order_number = $1 OR invoice_number = $1 LIMIT 1 FOR UPDATE`,
        [body.orderId.trim()],
      );
      const origOrder = oRes.rows[0];
      if (!origOrder) throw new NotFoundException('Original order not found');
      if (origOrder.status === 'returned') {
        throw new BadRequestException(`Order ${origOrder.invoice_number || origOrder.order_number} has already been returned`);
      }

      const refundAmt = Number(body.refundAmount ?? 0);
      if (refundAmt < 0 || refundAmt > Number(origOrder.total_amount) + 0.01) {
        throw new BadRequestException(`Refund amount must be between ₹0 and ₹${origOrder.total_amount}`);
      }

      const retNumber = `RET-${Date.now().toString().slice(-6)}`;
      const rRes = await tx.query(
        `INSERT INTO order_returns (return_number, order_id, return_type, reason, refund_amount, refund_method, restock_inventory, status, approved_by, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'completed',$8,$8) RETURNING *`,
        [
          retNumber,
          origOrder.id,
          body.returnType || 'return',
          body.reason,
          refundAmt,
          body.refundMethod || 'cash',
          body.restockInventory ?? true,
          req.user.sub,
        ],
      );

      if (body.restockInventory !== false) {
        const itemsRes = await tx.query(`SELECT variant_id, quantity FROM order_items WHERE order_id = $1`, [origOrder.id]);
        for (const item of itemsRes.rows) {
          const vRes = await tx.query<{ stock_on_hand: number }>(
            `UPDATE product_variants SET stock_on_hand = stock_on_hand + $2 WHERE id = $1 RETURNING stock_on_hand`,
            [item.variant_id, item.quantity],
          );
          await tx.query(
            `UPDATE inventory_batches
             SET available_qty = available_qty + $2, status = 'active'
             WHERE id = (
               SELECT id FROM inventory_batches
               WHERE variant_id = $1
               ORDER BY received_at DESC LIMIT 1
             )`,
            [item.variant_id, item.quantity],
          );
          await tx.query(
            `INSERT INTO stock_movements (variant_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, actor_id)
             VALUES ($1,'return_restock',$2,$3,'order_return',$4,$5)`,
            [item.variant_id, item.quantity, vRes.rows[0].stock_on_hand, retNumber, req.user.sub],
          );
        }
      }

      if ((body.refundMethod || 'cash') === 'cash' && refundAmt > 0) {
        const targetShiftId = body.shiftId || origOrder.shift_id;
        if (targetShiftId) {
          await tx.query(
            `UPDATE pos_shifts SET expected_cash = expected_cash - $2, cash_expenses = cash_expenses + $2 WHERE id = $1 AND status = 'open'`,
            [targetShiftId, refundAmt],
          );
          await tx.query(
            `INSERT INTO pos_cash_movements (shift_id, movement_type, amount, reason, actor_id)
             SELECT id, 'expense', $2, $3, $4 FROM pos_shifts WHERE id = $1 AND status = 'open'`,
            [targetShiftId, refundAmt, `Cash refund ${retNumber} (${origOrder.invoice_number})`, req.user.sub],
          );
        }
      }

      await tx.query(`UPDATE orders SET status = 'returned', payment_status = 'refunded', updated_at = NOW() WHERE id = $1`, [origOrder.id]);
      return { returnRecord: rRes.rows[0] };
    });
  }
}
