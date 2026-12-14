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
    const [sales, bySource, byCat, topProds, cashiers, audit] = await Promise.all([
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
    ]);

    return {
      summary: sales.rows[0],
      channelBreakdown: bySource.rows,
      categoryPerformance: byCat.rows,
      bestSellers: topProds.rows,
      cashierPerformance: cashiers.rows,
      recentAuditLogs: audit.rows,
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
