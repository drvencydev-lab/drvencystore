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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { DatabaseService } from '../../database/database.service';

const execFileAsync = promisify(execFile);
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
  @Get('printers')
  async detectSystemPrinters() {
    if (process.env.VERCEL) {
      return { supported: false, defaultPrinter: null, printers: [] };
    }
    try {
      if (process.platform === 'win32') {
        const { stdout } = await execFileAsync(
          'powershell',
          ['-NoProfile', '-Command', 'Get-Printer | Select-Object Name,Default,PrinterStatus | ConvertTo-Json'],
          { timeout: 4000 },
        );
        const parsed = stdout.trim() ? JSON.parse(stdout) : [];
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const printers = list
          .filter((p: any) => p?.Name)
          .map((p: any) => ({
            id: `system:${p.Name}`,
            name: String(p.Name),
            transport: 'system',
            isDefault: Boolean(p.Default),
            status: String(p.PrinterStatus || 'Ready'),
          }));
        const def = printers.find((p: any) => p.isDefault)?.name || printers[0]?.name || null;
        return { supported: true, defaultPrinter: def, printers };
      }

      const { stdout } = await execFileAsync('lpstat', ['-p', '-d'], { timeout: 4000 });
      const lines = stdout.split(/\r?\n/);
      let defaultPrinter: string | null = null;
      const printers: Array<{ id: string; name: string; transport: 'system'; isDefault: boolean; status: string }> = [];
      for (const line of lines) {
        const defMatch = line.match(/system default destination:\s*(.+)$/i);
        if (defMatch) {
          defaultPrinter = defMatch[1].trim();
          continue;
        }
        const pMatch = line.match(/^printer\s+(\S+)\s+(.+)$/i);
        if (pMatch) {
          printers.push({
            id: `system:${pMatch[1]}`,
            name: pMatch[1],
            transport: 'system',
            isDefault: false,
            status: pMatch[2].replace(/\.$/, '').trim(),
          });
        }
      }
      for (const p of printers) {
        if (defaultPrinter && p.name === defaultPrinter) p.isDefault = true;
      }
      return { supported: true, defaultPrinter, printers };
    } catch {
      return { supported: false, defaultPrinter: null, printers: [] };
    }
  }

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
      this.db.query(
        `SELECT store_name, address_line1, phone, tax_registration_enabled, tax_registration_number
         FROM store_settings LIMIT 1`,
      ),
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
      storeSettings: settingsRes.rows[0] || null,
    };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Get('coupons/validate')
  async validateCoupon(@Query('code') code: string, @Query('subtotal') subtotalStr?: string) {
    if (!code?.trim()) throw new BadRequestException('Coupon code is required');
    const subtotal = Number(subtotalStr || 0);
    const { rows } = await this.db.query(
      `SELECT * FROM coupons
       WHERE UPPER(code) = UPPER($1) AND is_active = TRUE
         AND (starts_at IS NULL OR starts_at <= NOW())
         AND (ends_at IS NULL OR ends_at > NOW())`,
      [code.trim()],
    );
    const c = rows[0];
    if (!c) throw new BadRequestException('Invalid or expired coupon code');
    if (c.usage_limit && Number(c.used_count) >= Number(c.usage_limit)) {
      throw new BadRequestException('Coupon usage limit reached');
    }
    if (subtotal < Number(c.min_order_amount || 0)) {
      throw new BadRequestException(`Minimum order of ₹${c.min_order_amount} required for ${c.code}`);
    }
    let discountAmount =
      c.discount_type === 'percent' ? (subtotal * Number(c.discount_value)) / 100 : Number(c.discount_value);
    if (c.max_discount_amount) {
      discountAmount = Math.min(discountAmount, Number(c.max_discount_amount));
    }
    discountAmount = Math.min(subtotal, Number(discountAmount.toFixed(2)));
    return {
      valid: true,
      coupon: {
        id: c.id,
        code: c.code,
        title: c.title,
        discountType: c.discount_type,
        discountValue: Number(c.discount_value),
      },
      discountAmount,
    };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier', 'accountant')
  @Get('shifts/:id/report')
  async getShiftReport(@Param('id') shiftId: string) {
    const [shiftRes, ordersRes, payRes, movesRes, retRes, storeRes] = await Promise.all([
      this.db.query(
        `SELECT s.*, u.full_name AS cashier_name
         FROM pos_shifts s JOIN users u ON u.id = s.cashier_id
         WHERE s.id = $1`,
        [shiftId],
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS total_bills,
                COALESCE(SUM(subtotal),0)::numeric(12,2) AS gross_sales,
                COALESCE(SUM(discount_amount),0)::numeric(12,2) AS total_discounts,
                COALESCE(SUM(tax_amount),0)::numeric(12,2) AS total_tax,
                COALESCE(SUM(total_amount),0)::numeric(12,2) AS net_sales
         FROM orders WHERE shift_id = $1 AND source = 'pos'`,
        [shiftId],
      ),
      this.db.query(
        `SELECT op.method, COALESCE(SUM(op.amount),0)::numeric(12,2) AS total
         FROM order_payments op
         JOIN orders o ON o.id = op.order_id
         WHERE o.shift_id = $1 AND op.status = 'captured'
         GROUP BY op.method`,
        [shiftId],
      ),
      this.db.query(
        `SELECT movement_type, amount, reason, created_at
         FROM pos_cash_movements WHERE shift_id = $1 ORDER BY created_at ASC`,
        [shiftId],
      ),
      this.db.query(
        `SELECT COUNT(*)::int AS return_count, COALESCE(SUM(r.refund_amount),0)::numeric(12,2) AS total_refunds
         FROM order_returns r JOIN orders o ON o.id = r.order_id
         WHERE o.shift_id = $1`,
        [shiftId],
      ),
      this.db.query(`SELECT store_name, address_line1, phone, tax_registration_number FROM store_settings LIMIT 1`),
    ]);
    if (!shiftRes.rows[0]) throw new NotFoundException('Shift not found');

    const paymentsByMethod: Record<string, number> = {
      cash: 0,
      upi: 0,
      debit_card: 0,
      credit_card: 0,
      store_credit: 0,
    };
    for (const r of payRes.rows) {
      paymentsByMethod[r.method] = (paymentsByMethod[r.method] || 0) + Number(r.total);
    }

    return {
      reportType: shiftRes.rows[0].status === 'closed' ? 'Z-REPORT' : 'X-REPORT',
      generatedAt: new Date().toISOString(),
      store: storeRes.rows[0] || null,
      shift: shiftRes.rows[0],
      sales: ordersRes.rows[0],
      paymentsByMethod,
      cashMovements: movesRes.rows,
      returns: retRes.rows[0],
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
      const shiftCheck = await tx.query<{ id: string }>(`SELECT id FROM pos_shifts WHERE id::text = $1 LIMIT 1`, [shiftId]);
      if (!shiftCheck.rows[0]) throw new NotFoundException('Shift not found');
      const resolvedShiftId = shiftCheck.rows[0].id;
      await tx.query(
        `INSERT INTO pos_cash_movements (shift_id, movement_type, amount, reason, actor_id) VALUES ($1,$2,$3,$4,$5)`,
        [resolvedShiftId, body.movementType, amt, body.reason || 'Counter cash movement', req.user.sub],
      );
      if (body.movementType === 'expense') {
        await tx.query(
          `UPDATE pos_shifts SET cash_expenses = cash_expenses + $2, expected_cash = expected_cash - $2 WHERE id = $1`,
          [resolvedShiftId, amt],
        );
      } else if (body.movementType === 'withdrawal') {
        await tx.query(
          `UPDATE pos_shifts SET cash_withdrawals = cash_withdrawals + $2, expected_cash = expected_cash - $2 WHERE id = $1`,
          [resolvedShiftId, amt],
        );
      } else {
        await tx.query(`UPDATE pos_shifts SET expected_cash = expected_cash + $2 WHERE id = $1`, [resolvedShiftId, amt]);
      }
      const { rows } = await tx.query(`SELECT * FROM pos_shifts WHERE id = $1`, [resolvedShiftId]);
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
    let shiftId: string | null = body.shiftId || null;
    if (shiftId) {
      const s = await this.db.query<{ id: string }>(`SELECT id FROM pos_shifts WHERE id::text = $1 LIMIT 1`, [shiftId]);
      shiftId = s.rows[0]?.id || null;
    }
    let customerId: string | null = body.customerId || null;
    if (customerId) {
      const c = await this.db.query<{ id: string }>(`SELECT id FROM customers WHERE id::text = $1 LIMIT 1`, [customerId]);
      customerId = c.rows[0]?.id || null;
    }
    const { rows } = await this.db.query(
      `INSERT INTO pos_held_bills (shift_id, cashier_id, customer_id, label, payload)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [shiftId, req.user.sub, customerId, body.label || `Hold-${Date.now()}`, JSON.stringify(body.payload)],
    );
    this.realtime.emit('pos_sale', { action: 'hold_bill', heldBillId: rows[0]?.id });
    return { heldBill: rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Delete('held-bills/:id')
  async deleteHeldBill(@Param('id') id: string) {
    await this.db.query(`DELETE FROM pos_held_bills WHERE id = $1`, [id]);
    this.realtime.emit('pos_sale', { action: 'delete_held_bill', heldBillId: id });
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
      items: Array<{ variantId: string; sku?: string; quantity: number; discountPercent?: number }>;
      discountAmount?: number;
      couponCode?: string;
      deliveryCharge?: number;
      payments: Array<{ method: 'cash' | 'upi' | 'debit_card' | 'credit_card' | 'store_credit'; amount: number; reference?: string }>;
      notes?: string;
      prescriptionVerified?: boolean;
      prescriptionRef?: string;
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

      // Resolve actor user ID safely (handles stale JWTs if guard was bypassed in tests)
      let actorId: string | null = req.user?.sub || null;
      if (actorId || req.user?.email) {
        const uRes = await tx.query<{ id: string }>(
          `SELECT id FROM users WHERE id::text = $1 OR ($2 <> '' AND LOWER(email) = LOWER($2))
           ORDER BY CASE WHEN id::text = $1 THEN 0 ELSE 1 END LIMIT 1`,
          [actorId || '', req.user?.email || ''],
        );
        actorId = uRes.rows[0]?.id || null;
      }

      // Resolve shiftId safely so stale shift UUIDs never break checkout
      let resolvedShiftId: string | null = body.shiftId || null;
      if (resolvedShiftId) {
        const shRes = await tx.query<{ id: string }>(
          `SELECT id FROM pos_shifts WHERE id::text = $1 AND status = 'open' LIMIT 1`,
          [resolvedShiftId],
        );
        resolvedShiftId = shRes.rows[0]?.id || null;
      }

      // Resolve or create customer if phone provided (also validate stale customerId)
      let customerId: string | null = body.customerId || null;
      if (customerId) {
        const existingCust = await tx.query<{ id: string }>(
          `SELECT id FROM customers WHERE id::text = $1 LIMIT 1`,
          [customerId],
        );
        customerId = existingCust.rows[0]?.id || null;
      }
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
      let requiresRx = false;
      const lineItems: any[] = [];

      for (const item of body.items) {
        const qty = Number(item.quantity);
        if (qty <= 0) throw new BadRequestException('Quantity must be > 0');

        const vRes = await tx.query(
          `SELECT v.*, p.id AS p_id, p.name AS product_name, p.is_expiry_tracked,
                  p.active_status AS p_active_status, p.pos_visible AS p_pos_visible,
                  COALESCE(NULLIF(v.prescription_check,''), NULLIF(p.prescription_check,''), 'Not Required') AS rx_check,
                  COALESCE(v.gst_rate, p.gst_rate, tr.rate_percent, 0) AS tax_rate,
                  COALESCE(tr.is_inclusive, TRUE) AS tax_inclusive
           FROM product_variants v
           JOIN products p ON p.id = v.product_id
           LEFT JOIN tax_rules tr ON tr.id = p.tax_rule_id
           WHERE v.id::text = $1 OR ($2 <> '' AND v.sku = $2)
           ORDER BY CASE WHEN v.id::text = $1 THEN 0 ELSE 1 END
           LIMIT 1
           FOR UPDATE OF v`,
          [item.variantId, item.sku || ''],
        );
        const v = vRes.rows[0];
        if (!v) throw new BadRequestException(`Variant ${item.variantId} not found`);
        if (v.rx_check && !/^(no|none|not required|false)$/i.test(String(v.rx_check).trim())) {
          requiresRx = true;
        }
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
          [v.id, qty, orderNumber, actorId],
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

      let couponDiscount = 0;
      let appliedCouponCode: string | null = null;
      if (body.couponCode?.trim()) {
        const cRes = await tx.query(
          `SELECT * FROM coupons
           WHERE UPPER(code) = UPPER($1) AND is_active = TRUE
             AND (starts_at IS NULL OR starts_at <= NOW())
             AND (ends_at IS NULL OR ends_at > NOW())
           FOR UPDATE`,
          [body.couponCode.trim()],
        );
        const c = cRes.rows[0];
        if (!c) throw new BadRequestException('Invalid or expired coupon code');
        if (c.usage_limit && Number(c.used_count) >= Number(c.usage_limit)) {
          throw new BadRequestException('Coupon usage limit reached');
        }
        if (subtotal < Number(c.min_order_amount || 0)) {
          throw new BadRequestException(`Minimum order of ₹${c.min_order_amount} required for ${c.code}`);
        }
        couponDiscount =
          c.discount_type === 'percent' ? (subtotal * Number(c.discount_value)) / 100 : Number(c.discount_value);
        if (c.max_discount_amount) {
          couponDiscount = Math.min(couponDiscount, Number(c.max_discount_amount));
        }
        couponDiscount = Math.min(subtotal, Number(couponDiscount.toFixed(2)));
        appliedCouponCode = c.code;
        await tx.query(`UPDATE coupons SET used_count = used_count + 1 WHERE id = $1`, [c.id]);
      }

      const manualBillDiscount = Number(body.discountAmount || 0);
      if (manualBillDiscount < 0) {
        throw new BadRequestException('Bill discount cannot be negative');
      }
      if (manualBillDiscount + couponDiscount > subtotal) {
        throw new BadRequestException('Total bill discount cannot exceed subtotal');
      }
      const isPrivileged = req.user.roles.includes('super_admin') || req.user.roles.includes('business_owner');
      const maxDiscountPct = Number(req.user.maxDiscountPercent || 0);
      if (!isPrivileged && grossSubtotal > 0) {
        const effectiveDiscountPct = ((totalLineDiscount + manualBillDiscount) / grossSubtotal) * 100;
        if (effectiveDiscountPct > maxDiscountPct + 0.01) {
          throw new ForbiddenException(`Total discount (${effectiveDiscountPct.toFixed(1)}%) exceeds cashier limit (${maxDiscountPct}%)`);
        }
      }

      const billDiscount = Number((manualBillDiscount + couponDiscount).toFixed(2));
      const deliveryCharge = Number(body.deliveryCharge || 0);
      const totalAmount = Math.max(0, Number((subtotal + exclusiveTax - billDiscount + deliveryCharge).toFixed(2)));
      const allowedMethods = new Set(['cash', 'upi', 'debit_card', 'credit_card', 'store_credit']);
      for (const p of body.payments) {
        if (!allowedMethods.has(p.method)) {
          throw new BadRequestException(`Unsupported payment method: ${p.method}`);
        }
        const amt = Number(p.amount);
        if (!Number.isFinite(amt) || amt < 0) {
          throw new BadRequestException('Payment amount must be a valid non-negative number');
        }
      }
      const paidTotal = body.payments.reduce((acc, p) => acc + Number(p.amount), 0);
      if (paidTotal + 0.01 < totalAmount) {
        throw new BadRequestException(`Paid amount (${paidTotal}) is less than total (${totalAmount})`);
      }

      const storeCreditPayment = body.payments
        .filter((p) => p.method === 'store_credit')
        .reduce((acc, p) => acc + Number(p.amount), 0);
      if (storeCreditPayment > 0) {
        if (!customerId) {
          throw new BadRequestException('Select a CRM customer to redeem store credit');
        }
        const custCreditRes = await tx.query<{ store_credit: string }>(
          `SELECT store_credit::text FROM customers WHERE id = $1 FOR UPDATE`,
          [customerId],
        );
        const availCredit = Number(custCreditRes.rows[0]?.store_credit || 0);
        if (availCredit + 0.01 < storeCreditPayment) {
          throw new BadRequestException(`Insufficient store credit. Available: ₹${availCredit.toFixed(2)}`);
        }
        await tx.query(`UPDATE customers SET store_credit = GREATEST(0, store_credit - $2) WHERE id = $1`, [
          customerId,
          storeCreditPayment,
        ]);
      }

      if (requiresRx && body.prescriptionVerified === false) {
        throw new BadRequestException('Vet prescription verification is required before billing Rx items');
      }
      const rxNote = requiresRx
        ? `Rx Verified${body.prescriptionRef?.trim() ? ` (Ref: ${body.prescriptionRef.trim()})` : ''}`
        : null;
      const combinedNotes = [body.notes?.trim(), rxNote].filter(Boolean).join(' | ') || null;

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
          actorId,
          resolvedShiftId,
          subtotal,
          billDiscount,
          appliedCouponCode,
          totalTax,
          deliveryCharge,
          totalAmount,
          combinedNotes,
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
        const refVal = pay.reference ? String(pay.reference).trim().slice(0, 120) : null;
        await tx.query(
          `INSERT INTO order_payments (order_id, method, amount, status, gateway_payment_id, verified_server_side)
           VALUES ($1,$2,$3,'captured',$4,TRUE)`,
          [order.id, pay.method, Number(pay.amount), refVal],
        );
        if (pay.method === 'cash') cashAmt += Number(pay.amount);
        else if (pay.method === 'upi') upiAmt += Number(pay.amount);
        else if (pay.method === 'debit_card' || pay.method === 'credit_card') cardAmt += Number(pay.amount);
      }

      if (resolvedShiftId) {
        await tx.query(
          `UPDATE pos_shifts SET
             cash_sales = cash_sales + $2,
             upi_sales = upi_sales + $3,
             card_sales = card_sales + $4,
             expected_cash = expected_cash + $2
           WHERE id = $1`,
          [resolvedShiftId, cashAmt, upiAmt, cardAmt],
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
        [actorId, req.user.roles?.[0] || 'staff', order.id, JSON.stringify({ invoiceNumber, totalAmount })],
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
  @Get('bills')
  async listBills(
    @Query('search') search?: string,
    @Query('range') range?: string,
    @Query('status') status?: string,
    @Query('limit') limitStr?: string,
  ) {
    const params: any[] = [];
    const conds: string[] = [`o.source = 'pos'`];

    if (range === 'today') {
      conds.push(`o.created_at::date = CURRENT_DATE`);
    } else if (range === 'yesterday') {
      conds.push(`o.created_at::date = CURRENT_DATE - INTERVAL '1 day'`);
    } else if (range === '7d') {
      conds.push(`o.created_at >= NOW() - INTERVAL '7 days'`);
    } else if (range === '30d') {
      conds.push(`o.created_at >= NOW() - INTERVAL '30 days'`);
    }

    if (status && status !== 'all') {
      params.push(status);
      conds.push(`o.status = $${params.length}`);
    }

    if (search?.trim()) {
      params.push(`%${search.trim()}%`);
      const idx = params.length;
      conds.push(
        `(o.invoice_number ILIKE $${idx} OR o.order_number ILIKE $${idx} OR COALESCE(c.full_name,'') ILIKE $${idx} OR COALESCE(c.phone,'') ILIKE $${idx} OR EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id AND (oi.product_name ILIKE $${idx} OR oi.sku ILIKE $${idx})))`,
      );
    }

    const limit = Math.min(100, Math.max(10, Number(limitStr || 50)));
    params.push(limit);

    const { rows } = await this.db.query(
      `SELECT o.id, o.order_number, o.invoice_number, o.status, o.payment_status,
              o.subtotal, o.discount_amount, o.tax_amount, o.shipping_charge, o.total_amount,
              o.notes, o.created_at, o.updated_at,
              c.full_name AS customer_name, c.phone AS customer_phone,
              u.full_name AS cashier_name,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'variantId', oi.variant_id,
                  'sku', oi.sku,
                  'productName', oi.product_name,
                  'variantName', oi.variant_name,
                  'quantity', oi.quantity,
                  'unitPrice', oi.unit_price,
                  'discountAmount', oi.discount_amount,
                  'lineTotal', oi.line_total
                ))
                FROM order_items oi WHERE oi.order_id = o.id
              ), '[]'::json) AS items,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'method', op.method,
                  'amount', op.amount,
                  'reference', op.gateway_payment_id
                ))
                FROM order_payments op WHERE op.order_id = o.id AND op.status = 'captured'
              ), '[]'::json) AS payments,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', a.id,
                  'editedBy', au.full_name,
                  'editedAt', a.created_at,
                  'oldValues', a.old_values,
                  'newValues', a.new_values
                ) ORDER BY a.created_at DESC)
                FROM audit_logs a
                LEFT JOIN users au ON au.id = a.actor_id
                WHERE a.action = 'edit_pos_bill' AND a.entity_id = o.id::text
              ), '[]'::json) AS revisions
       FROM orders o
       LEFT JOIN customers c ON c.id = o.customer_id
       LEFT JOIN users u ON u.id = o.cashier_id
       WHERE ${conds.join(' AND ')}
       ORDER BY o.created_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return { bills: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier')
  @Post('bills/:id/edit')
  async editBill(
    @Req() req: any,
    @Param('id') id: string,
    @Body()
    body: {
      items: Array<{ variantId: string; sku?: string; quantity: number }>;
      discountAmount?: number;
      reason?: string;
      adjustmentMethod?: 'cash' | 'upi' | 'debit_card' | 'credit_card' | 'store_credit';
      adjustmentReference?: string;
      shiftId?: string;
    },
  ) {
    if (!Array.isArray(body?.items) || body.items.length === 0) {
      throw new BadRequestException('Edited bill must have at least one item. Use Return for full refunds.');
    }

    return this.db.transaction(async (tx) => {
      const oRes = await tx.query(`SELECT * FROM orders WHERE id::text = $1 AND source = 'pos' FOR UPDATE`, [id]);
      const origOrder = oRes.rows[0];
      if (!origOrder) throw new NotFoundException('POS bill not found');
      if (origOrder.status === 'returned' || origOrder.status === 'cancelled') {
        throw new BadRequestException(`Cannot edit a ${origOrder.status} bill`);
      }

      const settings = (await tx.query(`SELECT * FROM store_settings LIMIT 1`)).rows[0];
      const taxEnabled = Boolean(settings?.tax_registration_enabled);

      let actorId: string | null = req.user?.sub || null;
      if (actorId || req.user?.email) {
        const uRes = await tx.query<{ id: string }>(
          `SELECT id FROM users WHERE id::text = $1 OR ($2 <> '' AND LOWER(email) = LOWER($2))
           ORDER BY CASE WHEN id::text = $1 THEN 0 ELSE 1 END LIMIT 1`,
          [actorId || '', req.user?.email || ''],
        );
        actorId = uRes.rows[0]?.id || null;
      }

      // 1. Load original items (full snapshot for Old vs New bill comparison)
      const oldItemsRes = await tx.query<{
        variant_id: string;
        sku: string;
        product_name: string;
        variant_name: string;
        quantity: number;
        unit_price: number;
        line_total: number;
      }>(
        `SELECT variant_id, sku, product_name, variant_name, quantity, unit_price, line_total FROM order_items WHERE order_id = $1`,
        [origOrder.id],
      );
      const oldQtyByVariant = new Map<string, number>();
      for (const oi of oldItemsRes.rows) {
        oldQtyByVariant.set(oi.variant_id, (oldQtyByVariant.get(oi.variant_id) || 0) + Number(oi.quantity));
      }

      // 2. Resolve all requested new items and merge duplicate variantIds
      const newQtyByVariant = new Map<string, { qty: number; v: any }>();
      for (const reqItem of body.items) {
        const qty = Number(reqItem.quantity);
        if (!Number.isFinite(qty) || qty <= 0) throw new BadRequestException('Item quantity must be > 0');
        const vRes = await tx.query(
          `SELECT v.*, p.id AS p_id, p.name AS product_name, p.is_expiry_tracked,
                  COALESCE(v.gst_rate, p.gst_rate, tr.rate_percent, 0) AS tax_rate,
                  COALESCE(tr.is_inclusive, TRUE) AS tax_inclusive
           FROM product_variants v
           JOIN products p ON p.id = v.product_id
           LEFT JOIN tax_rules tr ON tr.id = p.tax_rule_id
           WHERE v.id::text = $1 OR ($2 <> '' AND v.sku = $2)
           ORDER BY CASE WHEN v.id::text = $1 THEN 0 ELSE 1 END
           LIMIT 1
           FOR UPDATE OF v`,
          [reqItem.variantId, reqItem.sku || ''],
        );
        const v = vRes.rows[0];
        if (!v) throw new BadRequestException(`Variant ${reqItem.variantId} not found`);
        const existing = newQtyByVariant.get(v.id);
        if (existing) existing.qty += qty;
        else newQtyByVariant.set(v.id, { qty, v });
      }

      // 3. Restock removed or reduced quantities first
      const editRef = `EDIT-${origOrder.invoice_number || origOrder.order_number}`;
      for (const [varId, oldQty] of oldQtyByVariant.entries()) {
        const newQty = newQtyByVariant.get(varId)?.qty || 0;
        const restockQty = oldQty - newQty;
        if (restockQty > 0) {
          const vUpd = await tx.query<{ stock_on_hand: number }>(
            `UPDATE product_variants SET stock_on_hand = stock_on_hand + $2 WHERE id = $1 RETURNING stock_on_hand`,
            [varId, restockQty],
          );
          await tx.query(
            `UPDATE inventory_batches
             SET available_qty = available_qty + $2, status = 'active'
             WHERE id = (
               SELECT id FROM inventory_batches WHERE variant_id = $1 ORDER BY received_at DESC LIMIT 1
             )`,
            [varId, restockQty],
          );
          await tx.query(
            `INSERT INTO stock_movements (variant_id, movement_type, quantity_delta, balance_after, reference_type, reference_id, notes, actor_id)
             VALUES ($1,'return_restock',$2,$3,'pos_bill_edit',$4,$5,$6)`,
            [varId, restockQty, vUpd.rows[0].stock_on_hand, editRef, body.reason || 'POS bill edited', actorId],
          );
        }
      }

      // 4. Deduct added or increased quantities via FEFO
      let newSubtotal = 0;
      let newTotalTax = 0;
      let newExclusiveTax = 0;
      const newLineItems: any[] = [];

      for (const [varId, { qty, v }] of newQtyByVariant.entries()) {
        const oldQty = oldQtyByVariant.get(varId) || 0;
        const extraQty = qty - oldQty;
        if (extraQty > 0) {
          const avail = Number(v.stock_on_hand) - Number(v.stock_reserved || 0);
          if (avail < extraQty) {
            throw new BadRequestException(`Insufficient stock for ${v.product_name} (${v.variant_name}). Available: ${Math.max(0, avail)}`);
          }
          const okRes = await tx.query<{ ok: boolean }>(
            `SELECT commit_stock_fefo($1, $2, 'sale_pos', 'pos_bill_edit', $3, $4, FALSE) AS ok`,
            [v.id, extraQty, editRef, actorId],
          );
          if (!okRes.rows[0]?.ok) {
            throw new BadRequestException(`Insufficient stock for ${v.product_name}`);
          }
        }

        const unitPrice = Number(v.pos_price ?? v.sale_price ?? v.selling_price);
        const netLine = Number((unitPrice * qty).toFixed(2));
        const rate = taxEnabled ? Number(v.tax_rate || 0) : 0;
        const lineTax = rate > 0
          ? (v.tax_inclusive ? Number((netLine - netLine / (1 + rate / 100)).toFixed(2)) : Number(((netLine * rate) / 100).toFixed(2)))
          : 0;
        newSubtotal += netLine;
        newTotalTax += lineTax;
        if (!v.tax_inclusive) newExclusiveTax += lineTax;
        newLineItems.push({
          productId: v.p_id,
          variantId: v.id,
          sku: v.sku,
          productName: v.product_name,
          variantName: v.variant_name,
          quantity: qty,
          unitPrice,
          discountAmount: 0,
          taxAmount: lineTax,
          lineTotal: v.tax_inclusive ? netLine : Number((netLine + lineTax).toFixed(2)),
        });
      }

      // 5. Replace order_items and recalculate totals
      await tx.query(`DELETE FROM order_items WHERE order_id = $1`, [origOrder.id]);
      for (const li of newLineItems) {
        await tx.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, sku, product_name, variant_name, quantity, unit_price, discount_amount, tax_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [origOrder.id, li.productId, li.variantId, li.sku, li.productName, li.variantName, li.quantity, li.unitPrice, li.discountAmount, li.taxAmount, li.lineTotal],
        );
      }

      const origDiscount = Number(origOrder.discount_amount || 0);
      const requestedDiscount = body.discountAmount !== undefined ? Math.max(0, Number(body.discountAmount) || 0) : origDiscount;
      const effectiveDiscount = Math.min(requestedDiscount, newSubtotal);
      const deliveryCharge = Number(origOrder.shipping_charge || 0);
      const newTotal = Math.max(0, Number((newSubtotal + newExclusiveTax - effectiveDiscount + deliveryCharge).toFixed(2)));
      const oldTotal = Number(origOrder.total_amount || 0);
      const diff = Number((newTotal - oldTotal).toFixed(2));
      const adjMethod = body.adjustmentMethod || 'cash';
      const adjRef = body.adjustmentReference?.trim() || null;

      let resolvedShiftId: string | null = body.shiftId || null;
      if (resolvedShiftId) {
        const s = await tx.query<{ id: string }>(`SELECT id FROM pos_shifts WHERE id::text = $1 AND status = 'open' LIMIT 1`, [resolvedShiftId]);
        resolvedShiftId = s.rows[0]?.id || null;
      }

      // 6. Settle balance difference (collect extra or refund difference)
      if (diff > 0.009) {
        await tx.query(
          `INSERT INTO order_payments (order_id, method, amount, status, gateway_payment_id, verified_server_side)
           VALUES ($1,$2,$3,'captured',$4,TRUE)`,
          [origOrder.id, adjMethod, diff, adjRef],
        );
        if (resolvedShiftId) {
          const cAdd = adjMethod === 'cash' ? diff : 0;
          const uAdd = adjMethod === 'upi' ? diff : 0;
          const cardAdd = adjMethod === 'debit_card' || adjMethod === 'credit_card' ? diff : 0;
          await tx.query(
            `UPDATE pos_shifts SET cash_sales = cash_sales + $2, upi_sales = upi_sales + $3, card_sales = card_sales + $4, expected_cash = expected_cash + $2 WHERE id = $1`,
            [resolvedShiftId, cAdd, uAdd, cardAdd],
          );
        }
      } else if (diff < -0.009) {
        const refundAmt = Math.abs(diff);
        if (adjMethod === 'store_credit' && origOrder.customer_id) {
          await tx.query(`UPDATE customers SET store_credit = store_credit + $2 WHERE id = $1`, [origOrder.customer_id, refundAmt]);
        } else if (adjMethod === 'cash' && resolvedShiftId) {
          await tx.query(
            `UPDATE pos_shifts SET expected_cash = expected_cash - $2, cash_expenses = cash_expenses + $2 WHERE id = $1`,
            [resolvedShiftId, refundAmt],
          );
          await tx.query(
            `INSERT INTO pos_cash_movements (shift_id, movement_type, amount, reason, actor_id)
             VALUES ($1,'expense',$2,$3,$4)`,
            [resolvedShiftId, refundAmt, `Bill edit refund (${origOrder.invoice_number})`, actorId],
          );
        }
      }

      if (origOrder.customer_id && Math.abs(diff) > 0.009) {
        await tx.query(`UPDATE customers SET lifetime_value = GREATEST(0, lifetime_value + $2) WHERE id = $1`, [origOrder.customer_id, diff]);
      }

      const editStamp = `Edited ${new Date().toLocaleDateString('en-IN')}${body.reason?.trim() ? `: ${body.reason.trim()}` : ''} (${diff > 0 ? `+₹${diff}` : diff < 0 ? `-₹${Math.abs(diff)}` : 'Even Exchange'})`;
      const updatedNotes = [origOrder.notes, editStamp].filter(Boolean).join(' | ');

      const updatedOrderRes = await tx.query(
        `UPDATE orders
         SET subtotal = $2, discount_amount = $3, tax_amount = $4, total_amount = $5, notes = $6, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [origOrder.id, newSubtotal, effectiveDiscount, newTotalTax, newTotal, updatedNotes],
      );

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, old_values, new_values)
         VALUES ($1,$2,'edit_pos_bill','order',$3,$4,$5)`,
        [
          actorId,
          req.user.roles?.[0] || 'staff',
          origOrder.id,
          JSON.stringify({
            invoiceNumber: origOrder.invoice_number,
            subtotal: Number(origOrder.subtotal || 0),
            discountAmount: origDiscount,
            totalAmount: oldTotal,
            items: oldItemsRes.rows.map((oi) => ({
              variantId: oi.variant_id,
              sku: oi.sku,
              productName: oi.product_name,
              variantName: oi.variant_name,
              quantity: Number(oi.quantity),
              unitPrice: Number(oi.unit_price),
              lineTotal: Number(oi.line_total),
            })),
          }),
          JSON.stringify({
            invoiceNumber: origOrder.invoice_number,
            subtotal: newSubtotal,
            discountAmount: effectiveDiscount,
            totalAmount: newTotal,
            diff,
            adjustmentMethod: adjMethod,
            adjustmentReference: adjRef,
            reason: body.reason || null,
            items: newLineItems,
          }),
        ],
      );

      const paymentsRes = await tx.query(
        `SELECT method, amount, status, gateway_payment_id AS reference FROM order_payments WHERE order_id = $1`,
        [origOrder.id],
      );
      const custInfo = origOrder.customer_id
        ? (await tx.query(`SELECT full_name, phone FROM customers WHERE id = $1`, [origOrder.customer_id])).rows[0] || null
        : null;

      this.realtime.emit('pos_sale', { action: 'edit_bill', invoiceNumber: origOrder.invoice_number, totalAmount: newTotal });

      return {
        order: {
          ...updatedOrderRes.rows[0],
          customer_name: custInfo?.full_name || null,
          customer_phone: custInfo?.phone || null,
        },
        items: newLineItems,
        payments: paymentsRes.rows,
        store: settings,
        diff,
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
        `SELECT variant_id AS "variantId", sku, product_name AS "productName", variant_name AS "variantName",
                quantity, unit_price AS "unitPrice",
                discount_amount AS "discountAmount", tax_amount AS "taxAmount", line_total AS "lineTotal"
         FROM order_items WHERE order_id = $1`,
        [id],
      ),
      this.db.query(`SELECT method, amount, status, gateway_payment_id AS reference FROM order_payments WHERE order_id = $1`, [id]),
      this.db.query(`SELECT store_name, address_line1, phone, tax_registration_number FROM store_settings LIMIT 1`),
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
      items?: Array<{ variantId: string; quantity: number }>;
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

      const prevRefRes = await tx.query<{ sum: string }>(
        `SELECT COALESCE(SUM(refund_amount),0)::text AS sum FROM order_returns WHERE order_id = $1`,
        [origOrder.id],
      );
      const alreadyRefunded = Number(prevRefRes.rows[0]?.sum || 0);
      const refundAmt = Number(body.refundAmount ?? 0);
      const maxRemainingRefund = Number((Number(origOrder.total_amount) - alreadyRefunded).toFixed(2));
      if (refundAmt < 0 || refundAmt > maxRemainingRefund + 0.01) {
        throw new BadRequestException(`Refund amount must be between ₹0 and ₹${maxRemainingRefund}`);
      }

      const orderItemsRes = await tx.query<{ variant_id: string; quantity: number }>(
        `SELECT variant_id, quantity FROM order_items WHERE order_id = $1`,
        [origOrder.id],
      );
      const isPartial = Array.isArray(body.items) && body.items.length > 0;
      const itemsToRestock: Array<{ variant_id: string; quantity: number }> = [];
      let allItemsReturned = !isPartial;

      if (isPartial) {
        const orderedByVariant = new Map<string, number>();
        for (const oi of orderItemsRes.rows) {
          orderedByVariant.set(oi.variant_id, (orderedByVariant.get(oi.variant_id) || 0) + Number(oi.quantity));
        }
        let returnedQtyTotal = 0;
        const orderedQtyTotal = orderItemsRes.rows.reduce((s, r) => s + Number(r.quantity), 0);
        for (const reqItem of body.items!) {
          const qty = Number(reqItem.quantity);
          if (qty <= 0) continue;
          const orderedQty = orderedByVariant.get(reqItem.variantId) || 0;
          if (qty > orderedQty) {
            throw new BadRequestException(`Return quantity (${qty}) exceeds ordered quantity (${orderedQty})`);
          }
          returnedQtyTotal += qty;
          itemsToRestock.push({ variant_id: reqItem.variantId, quantity: qty });
        }
        if (itemsToRestock.length === 0) {
          throw new BadRequestException('Select at least one item quantity to return');
        }
        allItemsReturned = returnedQtyTotal >= orderedQtyTotal;
      } else {
        itemsToRestock.push(...orderItemsRes.rows);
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
        for (const item of itemsToRestock) {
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
      } else if (body.refundMethod === 'store_credit' && refundAmt > 0 && origOrder.customer_id) {
        await tx.query(`UPDATE customers SET store_credit = store_credit + $2 WHERE id = $1`, [
          origOrder.customer_id,
          refundAmt,
        ]);
      }

      if (allItemsReturned || alreadyRefunded + refundAmt >= Number(origOrder.total_amount) - 0.01) {
        await tx.query(`UPDATE orders SET status = 'returned', payment_status = 'refunded', updated_at = NOW() WHERE id = $1`, [origOrder.id]);
      } else {
        await tx.query(`UPDATE orders SET updated_at = NOW() WHERE id = $1`, [origOrder.id]);
      }
      this.realtime.emit('pos_sale', { action: 'return', returnNumber: retNumber, refundAmount: refundAmt });
      return { returnRecord: rRes.rows[0], partial: !allItemsReturned };
    });
  }
}
