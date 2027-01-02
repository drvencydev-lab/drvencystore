import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { RealtimeService } from '../../common/realtime.module';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('CRM, Pet Profiles & Marketing')
@Controller('api/v1/crm')
export class CrmController {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  async myProfile(@Req() req: any) {
    const email = req.user?.email || '';
    const userId = req.user?.sub || null;
    const custRes = await this.db.query(
      `SELECT c.*,
              COALESCE((SELECT json_agg(pp.* ORDER BY pp.created_at DESC) FROM pet_profiles pp WHERE pp.customer_id = c.id), '[]'::json) AS pets
       FROM customers c
       WHERE c.user_id = $1 OR (LOWER(COALESCE(c.email,'')) = LOWER($2) AND $2 <> '')
       ORDER BY c.order_count DESC, c.created_at DESC
       LIMIT 1`,
      [userId, email],
    );
    const customer = custRes.rows[0] || null;
    const orders = customer
      ? (
          await this.db.query(
            `SELECT o.id, o.order_number, o.invoice_number, o.source, o.status, o.payment_status,
                    o.delivery_type, o.tracking_number, o.delivery_partner, o.shipping_address,
                    o.subtotal, o.discount_amount, o.tax_amount, o.shipping_charge, o.total_amount, o.created_at,
                    COALESCE((
                      SELECT json_agg(json_build_object(
                        'productId', oi.product_id,
                        'variantId', oi.variant_id,
                        'sku', oi.sku,
                        'productName', oi.product_name,
                        'variantName', oi.variant_name,
                        'quantity', oi.quantity,
                        'unitPrice', oi.unit_price,
                        'lineTotal', oi.line_total,
                        'slug', p.slug,
                        'image', COALESCE(p.images->>0, '/brand/favicon-mark.png')
                      ))
                      FROM order_items oi
                      LEFT JOIN products p ON p.id = oi.product_id
                      WHERE oi.order_id = o.id
                    ), '[]'::json) AS items
             FROM orders o
             WHERE o.customer_id = $1
             ORDER BY o.created_at DESC LIMIT 20`,
            [customer.id],
          )
        ).rows
      : [];
    return { customer, pets: customer?.pets || [], orders };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('me/pets')
  async addMyPet(
    @Req() req: any,
    @Body() body: { petName: string; species?: 'dog' | 'cat' | 'bird' | 'small_pet'; breed?: string; ageMonths?: number; weightKg?: number },
  ) {
    if (!body?.petName?.trim()) throw new BadRequestException('Pet name is required');
    const email = req.user?.email || '';
    const userId = req.user?.sub || null;
    let custRes = await this.db.query<{ id: string }>(
      `SELECT id FROM customers WHERE user_id = $1 OR (LOWER(COALESCE(email,'')) = LOWER($2) AND $2 <> '') LIMIT 1`,
      [userId, email],
    );
    let customerId = custRes.rows[0]?.id;
    if (!customerId) {
      const created = await this.db.query<{ id: string }>(
        `INSERT INTO customers (user_id, full_name, phone, email)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [userId, req.user?.fullName || 'Customer', `web-${Date.now()}`, email || null],
      );
      customerId = created.rows[0].id;
    }
    const { rows } = await this.db.query(
      `INSERT INTO pet_profiles (customer_id, pet_name, species, breed, age_months, weight_kg, personalisation_consent)
       VALUES ($1,$2,$3,$4,$5,$6,TRUE) RETURNING *`,
      [
        customerId,
        body.petName.trim(),
        body.species || 'dog',
        body.breed?.trim() || null,
        body.ageMonths ? Number(body.ageMonths) : null,
        body.weightKg ? Number(body.weightKg) : null,
      ],
    );
    return { pet: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier', 'marketing_manager')
  @Get('customers')
  async listCustomers(@Query('search') search?: string, @Query('segment') segment?: string) {
    const params: any[] = [];
    const conds: string[] = [];
    if (search) {
      params.push(`%${search.trim()}%`);
      conds.push(`(c.full_name ILIKE $${params.length} OR c.phone ILIKE $${params.length} OR COALESCE(c.email,'') ILIKE $${params.length})`);
    }
    if (segment && segment !== 'all') {
      params.push(segment);
      conds.push(`c.segment = $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await this.db.query(
      `SELECT c.*,
              COALESCE((SELECT json_agg(pp.*) FROM pet_profiles pp WHERE pp.customer_id = c.id), '[]'::json) AS pets
       FROM customers c ${where}
       ORDER BY c.lifetime_value DESC, c.created_at DESC LIMIT 100`,
      params,
    );
    return { customers: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'cashier', 'marketing_manager')
  @Post('customers')
  async upsertCustomer(
    @Body()
    body: {
      fullName: string;
      phone: string;
      email?: string;
      whatsappOptIn?: boolean;
      petName?: string;
      species?: 'dog' | 'cat' | 'bird' | 'small_pet';
      breed?: string;
    },
  ) {
    const cleanName = body?.fullName?.trim();
    const cleanPhone = body?.phone?.trim();
    if (!cleanName || !cleanPhone) {
      throw new BadRequestException('Customer fullName and phone are required');
    }
    const { rows } = await this.db.query(
      `INSERT INTO customers (full_name, phone, email, whatsapp_opt_in)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (phone) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         email = COALESCE(EXCLUDED.email, customers.email),
         whatsapp_opt_in = EXCLUDED.whatsapp_opt_in
       RETURNING *`,
      [cleanName, cleanPhone, body.email?.trim() || null, body.whatsappOptIn ?? true],
    );
    const customer = rows[0];
    let pet = null;
    if (body.petName?.trim()) {
      const pRes = await this.db.query(
        `INSERT INTO pet_profiles (customer_id, pet_name, species, breed, personalisation_consent)
         VALUES ($1,$2,$3,$4,TRUE) RETURNING *`,
        [customer.id, body.petName.trim(), body.species || 'dog', body.breed?.trim() || null],
      );
      pet = pRes.rows[0];
    }
    this.realtime.emit('stock_update', { action: 'upsert_customer', customerId: customer.id });
    return { customer, pet };
  }

  @Post('customers/:id/pets')
  async addPetProfile(@Param('id') customerId: string, @Body() body: any) {
    const { rows } = await this.db.query(
      `INSERT INTO pet_profiles (customer_id, pet_name, species, breed, age_months, birthday, gender, weight_kg, food_preferences, dietary_notes, personalisation_consent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        customerId,
        body.petName,
        body.species || 'dog',
        body.breed || null,
        body.ageMonths ? Number(body.ageMonths) : null,
        body.birthday || null,
        body.gender || 'unknown',
        body.weightKg ? Number(body.weightKg) : null,
        body.foodPreferences || null,
        body.dietaryNotes || null,
        body.personalisationConsent ?? true,
      ],
    );
    return { pet: rows[0] };
  }

  @Get('coupons/active')
  async listActiveCoupons() {
    const { rows } = await this.db.query(
      `SELECT code, title, discount_type, discount_value, min_order_amount, max_discount_amount
       FROM coupons WHERE is_active = TRUE AND (ends_at IS NULL OR ends_at > NOW())`,
    );
    return { coupons: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'marketing_manager')
  @Post('coupons')
  async createCoupon(@Body() body: any) {
    const { rows } = await this.db.query(
      `INSERT INTO coupons (code, title, discount_type, discount_value, min_order_amount, max_discount_amount)
       VALUES (UPPER($1),$2,$3,$4,$5,$6) RETURNING *`,
      [body.code, body.title, body.discountType || 'percent', Number(body.discountValue), Number(body.minOrderAmount || 0), body.maxDiscountAmount ? Number(body.maxDiscountAmount) : null],
    );
    return { coupon: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'marketing_manager')
  @Get('campaigns')
  async listCampaigns() {
    const { rows } = await this.db.query(`SELECT * FROM marketing_campaigns ORDER BY created_at DESC`);
    return { campaigns: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'marketing_manager')
  @Post('campaigns')
  async createCampaign(@Body() body: any) {
    const { rows } = await this.db.query(
      `INSERT INTO marketing_campaigns (name, channel, trigger_type, target_segment, template_body, status)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [body.name, body.channel || 'whatsapp', body.triggerType || 'manual', body.targetSegment || 'all', body.templateBody, body.status || 'active'],
    );
    return { campaign: rows[0] };
  }
}
