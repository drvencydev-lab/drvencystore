import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('CRM, Pet Profiles & Marketing')
@Controller('api/v1/crm')
export class CrmController {
  constructor(private readonly db: DatabaseService) {}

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
            `SELECT id, order_number, invoice_number, source, status, payment_status, total_amount, created_at
             FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 20`,
            [customer.id],
          )
        ).rows
      : [];
    return { customer, pets: customer?.pets || [], orders };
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
