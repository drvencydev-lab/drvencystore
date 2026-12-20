import { Body, Controller, Get, Header, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('CMS & Store Settings')
@Controller('api/v1/cms')
export class CmsController {
  constructor(private readonly db: DatabaseService) {}

  @Get('bootstrap')
  async bootstrap() {
    const [settings, banners, faqs, blogs, coupons] = await Promise.all([
      this.db.query(`
        SELECT id, store_code, store_name, phone, whatsapp_number, email, address_line1, city, state, pincode,
               tax_registration_enabled, tax_registration_number, free_shipping_threshold, flat_shipping_fee,
               razorpay_enabled, razorpay_mode, razorpay_key_id,
               instagram_handle, facebook_page_url, youtube_url, google_analytics_id, gtm_id, meta_pixel_id,
               hospital_portal_url, whatsapp_api_enabled, pos_pwa_enabled
        FROM store_settings LIMIT 1
      `),
      this.db.query(`SELECT * FROM cms_banners WHERE is_active = TRUE ORDER BY sort_order ASC`),
      this.db.query(`SELECT * FROM faqs WHERE is_active = TRUE ORDER BY sort_order ASC`),
      this.db.query(`SELECT * FROM blogs ORDER BY published_at DESC LIMIT 12`),
      this.db.query(`SELECT code, title, discount_type, discount_value, min_order_amount FROM coupons WHERE is_active = TRUE`),
    ]);
    return {
      settings: settings.rows[0] || null,
      banners: banners.rows,
      faqs: faqs.rows,
      blogs: blogs.rows,
      coupons: coupons.rows,
    };
  }

  @Get('blogs/:slug')
  async getBlog(@Param('slug') slug: string) {
    const { rows } = await this.db.query(`SELECT * FROM blogs WHERE slug = $1 LIMIT 1`, [slug]);
    return { blog: rows[0] || null };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'marketing_manager')
  @Post('banners')
  async createBanner(@Body() body: any) {
    const { rows } = await this.db.query(
      `INSERT INTO cms_banners (title, subtitle, cta_label, cta_href, image_url, placement, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [body.title, body.subtitle || '', body.ctaLabel || 'Shop Now', body.ctaHref || '/shop', body.imageUrl, body.placement || 'hero', body.sortOrder ?? 1, body.isActive ?? true],
    );
    return { banner: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'marketing_manager')
  @Post('blogs')
  async createBlog(@Body() body: any) {
    const slug = body.slug || body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { rows } = await this.db.query(
      `INSERT INTO blogs (slug, title, excerpt, content_markdown, author_name, is_vet_reviewed, pet_type, seo_title, seo_description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [slug, body.title, body.excerpt || '', body.contentMarkdown, body.authorName || "Dr. Venky's Veterinary Editorial Team", body.isVetReviewed ?? true, body.petType || 'all', body.seoTitle || body.title, body.seoDescription || body.excerpt || ''],
    );
    return { blog: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'accountant', 'store_manager')
  @Patch('settings')
  async updateSettings(@Req() req: any, @Body() body: any) {
    const { rows } = await this.db.query(
      `UPDATE store_settings SET
         store_name = COALESCE($1, store_name),
         phone = COALESCE($2, phone),
         whatsapp_number = COALESCE($3, whatsapp_number),
         email = COALESCE($4, email),
         address_line1 = COALESCE($5, address_line1),
         city = COALESCE($6, city),
         pincode = COALESCE($7, pincode),
         tax_registration_enabled = COALESCE($8, tax_registration_enabled),
         tax_registration_number = COALESCE($9, tax_registration_number),
         free_shipping_threshold = COALESCE($10, free_shipping_threshold),
         flat_shipping_fee = COALESCE($11, flat_shipping_fee),
         instagram_handle = COALESCE($12, instagram_handle),
         facebook_page_url = COALESCE($13, facebook_page_url),
         youtube_url = COALESCE($14, youtube_url),
         google_analytics_id = COALESCE($15, google_analytics_id),
         gtm_id = COALESCE($16, gtm_id),
         meta_pixel_id = COALESCE($17, meta_pixel_id),
         hospital_portal_url = COALESCE($18, hospital_portal_url),
         whatsapp_api_enabled = COALESCE($19, whatsapp_api_enabled),
         pos_pwa_enabled = COALESCE($20, pos_pwa_enabled),
         updated_at = NOW()
       RETURNING *`,
      [
        body.storeName ?? null,
        body.phone ?? null,
        body.whatsappNumber ?? null,
        body.email ?? null,
        body.addressLine1 ?? null,
        body.city ?? null,
        body.pincode ?? null,
        body.taxRegistrationEnabled ?? null,
        body.taxRegistrationNumber ?? null,
        body.freeShippingThreshold ?? null,
        body.flatShippingFee ?? null,
        body.instagramHandle ?? null,
        body.facebookPageUrl ?? null,
        body.youtubeUrl ?? null,
        body.googleAnalyticsId ?? null,
        body.gtmId ?? null,
        body.metaPixelId ?? null,
        body.hospitalPortalUrl ?? null,
        body.whatsappApiEnabled ?? null,
        body.posPwaEnabled ?? null,
      ],
    );
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
       VALUES ($1,$2,'update_store_settings','store_settings','main',$3)`,
      [req.user.sub, req.user.roles[0], JSON.stringify(body)],
    );
    return { settings: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'accountant')
  @Get('payment-config')
  async getPaymentConfig() {
    const { rows } = await this.db.query(
      `SELECT razorpay_enabled, razorpay_mode, razorpay_key_id,
              CASE WHEN razorpay_key_secret IS NOT NULL AND LENGTH(razorpay_key_secret) > 4
                   THEN CONCAT('••••', RIGHT(razorpay_key_secret, 4)) ELSE '' END AS razorpay_key_secret_masked,
              CASE WHEN razorpay_webhook_secret IS NOT NULL AND LENGTH(razorpay_webhook_secret) > 4
                   THEN CONCAT('••••', RIGHT(razorpay_webhook_secret, 4)) ELSE '' END AS razorpay_webhook_secret_masked,
              (razorpay_key_id IS NOT NULL AND razorpay_key_secret IS NOT NULL) AS is_configured
       FROM store_settings LIMIT 1`,
    );
    return { config: rows[0] || null };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'accountant')
  @Patch('payment-config')
  async updatePaymentConfig(
    @Req() req: any,
    @Body()
    body: {
      razorpayEnabled?: boolean;
      razorpayMode?: 'test' | 'live';
      razorpayKeyId?: string;
      razorpayKeySecret?: string;
      razorpayWebhookSecret?: string;
    },
  ) {
    const { rows } = await this.db.query(
      `UPDATE store_settings SET
         razorpay_enabled = COALESCE($1, razorpay_enabled),
         razorpay_mode = COALESCE($2, razorpay_mode),
         razorpay_key_id = COALESCE(NULLIF($3,''), razorpay_key_id),
         razorpay_key_secret = COALESCE(NULLIF($4,''), razorpay_key_secret),
         razorpay_webhook_secret = COALESCE(NULLIF($5,''), razorpay_webhook_secret),
         updated_at = NOW()
       RETURNING razorpay_enabled, razorpay_mode, razorpay_key_id`,
      [
        body.razorpayEnabled ?? null,
        body.razorpayMode ?? null,
        body.razorpayKeyId ?? '',
        body.razorpayKeySecret ?? '',
        body.razorpayWebhookSecret ?? '',
      ],
    );
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
       VALUES ($1,$2,'update_payment_gateway','store_settings','razorpay',$3)`,
      [req.user.sub, req.user.roles[0], JSON.stringify({ enabled: body.razorpayEnabled, mode: body.razorpayMode, keyId: body.razorpayKeyId })],
    );
    return { ok: true, config: rows[0] };
  }

  @Get('merchant-feed.xml')
  @Header('Content-Type', 'application/xml')
  async merchantCenterFeed() {
    const { rows } = await this.db.query(
      `SELECT p.id, p.sku, p.name, p.slug, p.short_description, p.selling_price, p.sale_price, p.images,
              b.name AS brand_name,
              COALESCE((SELECT SUM(v.stock_on_hand - v.stock_reserved) FROM product_variants v WHERE v.product_id = p.id), 0) AS avail
       FROM products p LEFT JOIN brands b ON b.id = p.brand_id WHERE p.status = 'active' LIMIT 500`,
    );
    const items = rows
      .map((r) => {
        const img = Array.isArray(r.images) && r.images[0] ? r.images[0] : '';
        const price = Number(r.sale_price ?? r.selling_price).toFixed(2);
        return `<item>
          <g:id>${r.sku}</g:id>
          <g:title><![CDATA[${r.name}]]></g:title>
          <g:description><![CDATA[${r.short_description || r.name}]]></g:description>
          <g:link>https://drvenkyspetstore.com/product/${r.slug}</g:link>
          <g:image_link>${img}</g:image_link>
          <g:availability>${Number(r.avail) > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
          <g:price>${price} INR</g:price>
          <g:brand><![CDATA[${r.brand_name || "Dr. Venky's"}]]></g:brand>
          <g:condition>new</g:condition>
        </item>`;
      })
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Dr. Venky's Pet Store Product Feed</title>
    <link>https://drvenkyspetstore.com</link>
    <description>Veterinary-curated pet food and supplies in India</description>
    ${items}
  </channel>
</rss>`;
  }
}
