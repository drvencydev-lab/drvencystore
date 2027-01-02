import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Analytics & Hospital Gateway')
@Controller('api/v1')
export class AnalyticsController {
  constructor(private readonly db: DatabaseService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'accountant', 'marketing_manager')
  @Get('analytics/overview')
  async overview() {
    const [sales, bySource, byCat, topProds, cashiers, audit, byPayment, heldRes, todayRes] = await Promise.all([
      this.db.query(`
        SELECT COUNT(*)::int AS total_orders,
               COALESCE(SUM(total_amount),0)::numeric(14,2) AS gross_sales,
               COALESCE(SUM(total_amount - tax_amount),0)::numeric(14,2) AS net_sales,
               COALESCE(SUM(discount_amount),0)::numeric(14,2) AS total_discounts,
               COALESCE(AVG(total_amount),0)::numeric(12,2) AS avg_order_value,
               COALESCE(SUM(total_amount) FILTER (WHERE status IN ('returned','refunded')),0)::numeric(14,2) AS refunds
        FROM orders WHERE status <> 'cancelled'
      `),
      this.db.query(`
        SELECT source, COUNT(*)::int AS orders, COALESCE(SUM(total_amount),0)::numeric(14,2) AS revenue
        FROM orders WHERE status <> 'cancelled'
        GROUP BY source
      `),
      this.db.query(`
        SELECT COALESCE(c.name, 'Uncategorised') AS category,
               COALESCE(SUM(oi.line_total),0)::numeric(14,2) AS revenue,
               COALESCE(SUM(oi.quantity),0)::int AS units_sold
        FROM order_items oi
        JOIN products p ON p.id = oi.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        GROUP BY c.name ORDER BY revenue DESC LIMIT 8
      `),
      this.db.query(`
        SELECT oi.product_name, oi.sku, SUM(oi.quantity)::int AS units_sold, SUM(oi.line_total)::numeric(14,2) AS revenue
        FROM order_items oi GROUP BY oi.product_name, oi.sku ORDER BY units_sold DESC LIMIT 8
      `),
      this.db.query(`
        SELECT u.full_name AS cashier_name, COUNT(o.id)::int AS bills, COALESCE(SUM(o.total_amount),0)::numeric(14,2) AS revenue
        FROM orders o JOIN users u ON u.id = o.cashier_id
        WHERE o.source = 'pos' GROUP BY u.full_name ORDER BY revenue DESC
      `),
      this.db.query(`
        SELECT a.*, u.full_name AS actor_name
        FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
        ORDER BY a.created_at DESC LIMIT 25
      `),
      this.db.query(`
        SELECT op.method,
               COUNT(*)::int AS transactions,
               COALESCE(SUM(op.amount),0)::numeric(14,2) AS total
        FROM order_payments op
        JOIN orders o ON o.id = op.order_id
        WHERE o.status <> 'cancelled' AND op.status = 'captured'
        GROUP BY op.method
        ORDER BY total DESC
      `),
      this.db.query(`SELECT id, payload FROM pos_held_bills`),
      this.db.query(`
        SELECT COUNT(*)::int AS today_orders,
               COALESCE(SUM(total_amount),0)::numeric(14,2) AS today_sales,
               COUNT(*) FILTER (WHERE source = 'pos')::int AS today_pos_orders,
               COALESCE(SUM(total_amount) FILTER (WHERE source = 'pos'),0)::numeric(14,2) AS today_pos_sales
        FROM orders
        WHERE status <> 'cancelled' AND created_at::date = CURRENT_DATE
      `),
    ]);

    let heldValue = 0;
    for (const h of heldRes.rows) {
      try {
        const p = typeof h.payload === 'string' ? JSON.parse(h.payload) : h.payload;
        heldValue += Number(p?.grandTotal || 0);
      } catch {}
    }

    return {
      summary: sales.rows[0],
      todaySummary: todayRes.rows[0],
      heldSummary: { held_count: heldRes.rows.length, held_value: Number(heldValue.toFixed(2)) },
      paymentBreakdown: byPayment.rows,
      channelBreakdown: bySource.rows,
      categoryPerformance: byCat.rows,
      bestSellers: topProds.rows,
      cashierPerformance: cashiers.rows,
      recentAuditLogs: audit.rows,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier', 'accountant', 'marketing_manager')
  @Get('analytics/sales-report')
  async salesReport(@Query('range') range = 'today', @Query('source') source = 'all') {
    const conds: string[] = [`o.status <> 'cancelled'`];
    const params: any[] = [];

    if (range === 'today') conds.push(`o.created_at::date = CURRENT_DATE`);
    else if (range === 'yesterday') conds.push(`o.created_at::date = CURRENT_DATE - INTERVAL '1 day'`);
    else if (range === '7d') conds.push(`o.created_at >= NOW() - INTERVAL '7 days'`);
    else if (range === '30d') conds.push(`o.created_at >= NOW() - INTERVAL '30 days'`);

    if (source && source !== 'all') {
      params.push(source);
      conds.push(`o.source = $${params.length}`);
    }

    const where = conds.join(' AND ');
    const [sumRes, payRes, heldRes, ordersRes] = await Promise.all([
      this.db.query(
        `SELECT COUNT(*)::int AS total_orders,
                COUNT(*) FILTER (WHERE o.source = 'pos')::int AS pos_orders,
                COUNT(*) FILTER (WHERE o.source <> 'pos')::int AS online_orders,
                COALESCE(SUM(o.total_amount),0)::numeric(14,2) AS gross_sales,
                COALESCE(SUM(o.discount_amount),0)::numeric(14,2) AS total_discounts,
                COALESCE(SUM(o.tax_amount),0)::numeric(14,2) AS total_tax,
                COALESCE(SUM(o.total_amount) FILTER (WHERE o.status IN ('returned','refunded')),0)::numeric(14,2) AS refunds
         FROM orders o WHERE ${where}`,
        params,
      ),
      this.db.query(
        `SELECT op.method,
                COUNT(*)::int AS transactions,
                COALESCE(SUM(op.amount),0)::numeric(14,2) AS total
         FROM order_payments op
         JOIN orders o ON o.id = op.order_id
         WHERE ${where} AND op.status = 'captured'
         GROUP BY op.method
         ORDER BY total DESC`,
        params,
      ),
      this.db.query(`SELECT id, label, payload, created_at FROM pos_held_bills ORDER BY created_at DESC`),
      this.db.query(
        `SELECT o.id, o.invoice_number, o.order_number, o.source, o.status, o.total_amount,
                o.discount_amount, o.tax_amount, o.created_at,
                c.full_name AS customer_name, c.phone AS customer_phone,
                u.full_name AS cashier_name,
                COALESCE((
                  SELECT string_agg(DISTINCT op.method, ', ')
                  FROM order_payments op WHERE op.order_id = o.id AND op.status = 'captured'
                ), 'cod') AS payment_methods
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
         LEFT JOIN users u ON u.id = o.cashier_id
         WHERE ${where}
         ORDER BY o.created_at DESC
         LIMIT 200`,
        params,
      ),
    ]);

    let heldValue = 0;
    for (const h of heldRes.rows) {
      try {
        const p = typeof h.payload === 'string' ? JSON.parse(h.payload) : h.payload;
        heldValue += Number(p?.grandTotal || 0);
      } catch {}
    }

    return {
      range,
      source,
      generatedAt: new Date().toISOString(),
      summary: {
        ...sumRes.rows[0],
        held_count: heldRes.rows.length,
        held_value: Number(heldValue.toFixed(2)),
      },
      paymentBreakdown: payRes.rows,
      orders: ordersRes.rows,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'accountant')
  @Get('analytics/gst-report')
  async gstReport(@Query('month') month?: string, @Query('from') fromDate?: string, @Query('to') toDate?: string) {
    const conds: string[] = [`o.status <> 'cancelled'`];
    const params: any[] = [];

    if (fromDate && toDate) {
      params.push(fromDate, toDate);
      conds.push(`o.created_at::date BETWEEN $1::date AND $2::date`);
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      params.push(`${month}-01`);
      conds.push(`DATE_TRUNC('month', o.created_at) = DATE_TRUNC('month', $1::date)`);
    } else {
      conds.push(`DATE_TRUNC('month', o.created_at) = DATE_TRUNC('month', CURRENT_DATE)`);
    }

    const where = conds.join(' AND ');

    const [storeRes, invRes, hsnRes, slabRes, retRes] = await Promise.all([
      this.db.query(`SELECT store_name, legal_name, state, tax_registration_enabled, tax_registration_number FROM store_settings LIMIT 1`),
      this.db.query(
        `SELECT o.id, o.invoice_number, o.order_number, o.source, o.status,
                o.subtotal, o.discount_amount, o.tax_amount, o.shipping_charge, o.total_amount,
                o.created_at,
                COALESCE(c.full_name, 'Walk-in Customer') AS customer_name,
                COALESCE(c.phone, '') AS customer_phone,
                COALESCE(o.shipping_address->>'state', 'Telangana') AS place_of_supply
         FROM orders o
         LEFT JOIN customers c ON c.id = o.customer_id
         WHERE ${where}
         ORDER BY o.created_at ASC`,
        params,
      ),
      this.db.query(
        `SELECT COALESCE(NULLIF(v.hsn_code,''), NULLIF(p.hsn_code,''), '2309') AS hsn_code,
                COALESCE(v.gst_rate, p.gst_rate, tr.rate_percent, 0)::numeric(5,2) AS gst_rate,
                SUM(oi.quantity)::int AS total_qty,
                COALESCE(SUM(oi.line_total),0)::numeric(14,2) AS total_value,
                COALESCE(SUM(oi.line_total - oi.tax_amount),0)::numeric(14,2) AS taxable_value,
                COALESCE(SUM(oi.tax_amount),0)::numeric(14,2) AS total_tax
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN product_variants v ON v.id = oi.variant_id
         LEFT JOIN products p ON p.id = oi.product_id
         LEFT JOIN tax_rules tr ON tr.id = p.tax_rule_id
         WHERE ${where} AND o.status <> 'returned'
         GROUP BY 1, 2
         ORDER BY total_value DESC`,
        params,
      ),
      this.db.query(
        `SELECT COALESCE(v.gst_rate, p.gst_rate, tr.rate_percent, 0)::numeric(5,2) AS gst_rate,
                COUNT(DISTINCT o.id)::int AS invoice_count,
                COALESCE(SUM(oi.line_total),0)::numeric(14,2) AS total_value,
                COALESCE(SUM(oi.line_total - oi.tax_amount),0)::numeric(14,2) AS taxable_value,
                COALESCE(SUM(oi.tax_amount),0)::numeric(14,2) AS total_tax
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         LEFT JOIN product_variants v ON v.id = oi.variant_id
         LEFT JOIN products p ON p.id = oi.product_id
         LEFT JOIN tax_rules tr ON tr.id = p.tax_rule_id
         WHERE ${where} AND o.status <> 'returned'
         GROUP BY 1
         ORDER BY gst_rate ASC`,
        params,
      ),
      this.db.query(
        `SELECT r.return_number, r.refund_amount, r.refund_method, r.reason, r.created_at,
                o.invoice_number, o.order_number,
                COALESCE(c.full_name, 'Walk-in Customer') AS customer_name
         FROM order_returns r
         JOIN orders o ON o.id = r.order_id
         LEFT JOIN customers c ON c.id = o.customer_id
         WHERE ${where.replace(/o\.created_at/g, 'r.created_at')}
         ORDER BY r.created_at ASC`,
        params,
      ),
    ]);

    const store = storeRes.rows[0] || {};
    const storeState = String(store.state || 'Telangana').toLowerCase();

    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let totalInvoiceValue = 0;

    const invoices = invRes.rows.map((inv: any) => {
      const total = Number(inv.total_amount || 0);
      const tax = Number(inv.tax_amount || 0);
      const taxable = Number((total - tax).toFixed(2));
      const isInterState = String(inv.place_of_supply || '').toLowerCase() !== storeState && inv.source !== 'pos';
      const cgst = isInterState ? 0 : Number((tax / 2).toFixed(2));
      const sgst = isInterState ? 0 : Number((tax - cgst).toFixed(2));
      const igst = isInterState ? tax : 0;
      if (inv.status !== 'returned') {
        totalTaxable += taxable;
        totalCgst += cgst;
        totalSgst += sgst;
        totalIgst += igst;
        totalInvoiceValue += total;
      }
      return { ...inv, taxable_value: taxable, cgst, sgst, igst };
    });

    const totalRefunds = retRes.rows.reduce((s: number, r: any) => s + Number(r.refund_amount || 0), 0);
    const hsnSummary = hsnRes.rows.map((r: any) => {
      const tax = Number(r.total_tax || 0);
      const cgst = Number((tax / 2).toFixed(2));
      const sgst = Number((tax - cgst).toFixed(2));
      return { ...r, cgst, sgst, igst: 0 };
    });
    const rateSlabs = slabRes.rows.map((r: any) => {
      const tax = Number(r.total_tax || 0);
      const cgst = Number((tax / 2).toFixed(2));
      const sgst = Number((tax - cgst).toFixed(2));
      return { ...r, cgst, sgst, igst: 0 };
    });

    return {
      period: fromDate && toDate ? `${fromDate} to ${toDate}` : month || new Date().toISOString().slice(0, 7),
      generatedAt: new Date().toISOString(),
      store: {
        storeName: store.store_name || "Dr. Venky's Pet Store",
        legalName: store.legal_name || store.store_name || "Dr. Venky's Pet Store",
        gstin: store.tax_registration_number || 'UNREGISTERED',
        taxEnabled: Boolean(store.tax_registration_enabled),
        state: store.state || 'Telangana',
      },
      summary: {
        invoiceCount: invoices.filter((i: any) => i.status !== 'returned').length,
        firstInvoice: invoices[0]?.invoice_number || null,
        lastInvoice: invoices[invoices.length - 1]?.invoice_number || null,
        taxableValue: Number(totalTaxable.toFixed(2)),
        cgst: Number(totalCgst.toFixed(2)),
        sgst: Number(totalSgst.toFixed(2)),
        igst: Number(totalIgst.toFixed(2)),
        totalGst: Number((totalCgst + totalSgst + totalIgst).toFixed(2)),
        grossInvoiceValue: Number(totalInvoiceValue.toFixed(2)),
        creditNotesCount: retRes.rows.length,
        creditNotesValue: Number(totalRefunds.toFixed(2)),
      },
      rateSlabs,
      hsnSummary,
      invoices,
      creditNotes: retRes.rows,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'accountant')
  @Get('analytics/accounts-ledger')
  async accountsLedger(@Query('range') range = '30d') {
    const orderConds: string[] = [`o.status <> 'cancelled'`];
    const moveConds: string[] = ['TRUE'];
    const editConds: string[] = [`a.action = 'edit_pos_bill'`];

    if (range === 'today') {
      orderConds.push(`o.created_at::date = CURRENT_DATE`);
      moveConds.push(`m.created_at::date = CURRENT_DATE`);
      editConds.push(`a.created_at::date = CURRENT_DATE`);
    } else if (range === '7d') {
      orderConds.push(`o.created_at >= NOW() - INTERVAL '7 days'`);
      moveConds.push(`m.created_at >= NOW() - INTERVAL '7 days'`);
      editConds.push(`a.created_at >= NOW() - INTERVAL '7 days'`);
    } else if (range === '30d') {
      orderConds.push(`o.created_at >= NOW() - INTERVAL '30 days'`);
      moveConds.push(`m.created_at >= NOW() - INTERVAL '30 days'`);
      editConds.push(`a.created_at >= NOW() - INTERVAL '30 days'`);
    }

    const orderWhere = orderConds.join(' AND ');
    const moveWhere = moveConds.join(' AND ');
    const editWhere = editConds.join(' AND ');

    const [revRes, payRes, moveSumRes, movesRes, shiftsRes, editsRes, supRes, heldRes] = await Promise.all([
      this.db.query(
        `SELECT COUNT(*)::int AS total_bills,
                COALESCE(SUM(o.total_amount),0)::numeric(14,2) AS total_revenue,
                COALESCE(SUM(o.total_amount) FILTER (WHERE o.source = 'pos'),0)::numeric(14,2) AS pos_revenue,
                COALESCE(SUM(o.total_amount) FILTER (WHERE o.source <> 'pos'),0)::numeric(14,2) AS online_revenue,
                COALESCE(SUM(o.discount_amount),0)::numeric(14,2) AS total_discounts,
                COALESCE(SUM(o.tax_amount),0)::numeric(14,2) AS total_tax,
                COALESCE(SUM(o.total_amount) FILTER (WHERE o.status IN ('returned','refunded')),0)::numeric(14,2) AS total_refunds
         FROM orders o WHERE ${orderWhere}`,
      ),
      this.db.query(
        `SELECT op.method, COUNT(*)::int AS transactions, COALESCE(SUM(op.amount),0)::numeric(14,2) AS total
         FROM order_payments op
         JOIN orders o ON o.id = op.order_id
         WHERE ${orderWhere} AND op.status = 'captured'
         GROUP BY op.method ORDER BY total DESC`,
      ),
      this.db.query(
        `SELECT COALESCE(SUM(m.amount) FILTER (WHERE m.movement_type = 'expense'),0)::numeric(14,2) AS cash_expenses,
                COALESCE(SUM(m.amount) FILTER (WHERE m.movement_type = 'withdrawal'),0)::numeric(14,2) AS cash_withdrawals,
                COALESCE(SUM(m.amount) FILTER (WHERE m.movement_type = 'deposit'),0)::numeric(14,2) AS cash_deposits
         FROM pos_cash_movements m WHERE ${moveWhere}`,
      ),
      this.db.query(
        `SELECT m.id, m.movement_type, m.amount, m.reason, m.created_at, u.full_name AS actor_name
         FROM pos_cash_movements m
         LEFT JOIN users u ON u.id = m.actor_id
         WHERE ${moveWhere}
         ORDER BY m.created_at DESC LIMIT 40`,
      ),
      this.db.query(
        `SELECT s.*, u.full_name AS cashier_name
         FROM pos_shifts s
         LEFT JOIN users u ON u.id = s.cashier_id
         ORDER BY s.opened_at DESC LIMIT 20`,
      ),
      this.db.query(
        `SELECT a.id, a.entity_id AS order_id, a.old_values, a.new_values, a.created_at,
                u.full_name AS edited_by,
                o.invoice_number, o.order_number,
                c.full_name AS customer_name
         FROM audit_logs a
         LEFT JOIN users u ON u.id = a.actor_id
         LEFT JOIN orders o ON o.id::text = a.entity_id
         LEFT JOIN customers c ON c.id = o.customer_id
         WHERE ${editWhere}
         ORDER BY a.created_at DESC LIMIT 50`,
      ),
      this.db.query(
        `SELECT id, name, company_name, phone, payment_terms, outstanding_balance
         FROM suppliers ORDER BY outstanding_balance DESC LIMIT 30`,
      ),
      this.db.query(`SELECT id, payload FROM pos_held_bills`),
    ]);

    let heldValue = 0;
    for (const h of heldRes.rows) {
      try {
        const p = typeof h.payload === 'string' ? JSON.parse(h.payload) : h.payload;
        heldValue += Number(p?.grandTotal || 0);
      } catch {}
    }

    const rev = revRes.rows[0] || {};
    const mv = moveSumRes.rows[0] || {};
    const supplierPayables = supRes.rows.reduce((s: number, r: any) => s + Number(r.outstanding_balance || 0), 0);
    const totalRevenue = Number(rev.total_revenue || 0);
    const totalRefunds = Number(rev.total_refunds || 0);
    const cashExpenses = Number(mv.cash_expenses || 0);
    const cashWithdrawals = Number(mv.cash_withdrawals || 0);
    const cashDeposits = Number(mv.cash_deposits || 0);
    const netCashFlow = Number((totalRevenue + cashDeposits - totalRefunds - cashExpenses - cashWithdrawals).toFixed(2));

    return {
      range,
      generatedAt: new Date().toISOString(),
      summary: {
        totalBills: Number(rev.total_bills || 0),
        totalRevenue,
        posRevenue: Number(rev.pos_revenue || 0),
        onlineRevenue: Number(rev.online_revenue || 0),
        totalDiscounts: Number(rev.total_discounts || 0),
        totalTax: Number(rev.total_tax || 0),
        totalRefunds,
        cashExpenses,
        cashWithdrawals,
        cashDeposits,
        supplierPayables: Number(supplierPayables.toFixed(2)),
        netCashFlow,
        editedBillsCount: editsRes.rows.length,
        heldCount: heldRes.rows.length,
        heldValue: Number(heldValue.toFixed(2)),
      },
      paymentBreakdown: payRes.rows,
      editedBills: editsRes.rows,
      shifts: shiftsRes.rows,
      cashMovements: movesRes.rows,
      suppliers: supRes.rows,
    };
  }

  // ============================================================================
  // DR. VENKY'S ANIMAL HOSPITAL INTEGRATION GATEWAY (NON-CLINICAL BOUNDARY)
  // ============================================================================
  @Get('hospital-gateway/approved-products')
  async hospitalApprovedProducts(@Query('petType') petType?: string) {
    const params: any[] = [];
    let where = `WHERE p.status = 'active' AND p.is_vet_recommended = TRUE`;
    if (petType) {
      params.push(petType);
      where += ` AND (p.pet_type = $1 OR p.pet_type = 'all')`;
    }
    const { rows } = await this.db.query(
      `SELECT p.id, p.sku, p.name, p.slug, p.pet_type, p.selling_price, p.sale_price, p.images
       FROM products p ${where} ORDER BY p.is_best_seller DESC LIMIT 20`,
      params,
    );
    return {
      hospitalAppointmentUrl: 'https://drvenkysanimalhospital.com/',
      note: 'Retail gateway only. No clinical records, prescriptions, or diagnostic data are stored or exposed.',
      products: rows,
    };
  }

  @Post('hospital-gateway/referrals')
  async createHospitalReferral(@Body() body: { productIds?: string[]; consentVerified?: boolean }) {
    const code = `HOSP-${Date.now().toString().slice(-6)}`;
    const { rows } = await this.db.query(
      `INSERT INTO hospital_referrals (referral_code, recommended_product_ids, consent_verified)
       VALUES ($1,$2,$3) RETURNING *`,
      [code, body.productIds || [], body.consentVerified ?? true],
    );
    return { referral: rows[0], storeUrl: `https://drvenkyspetstore.com/shop?ref=${code}` };
  }
}
