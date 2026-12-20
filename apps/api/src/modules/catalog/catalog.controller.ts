import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Product Catalogue')
@Controller('api/v1/catalog')
export class CatalogController {
  constructor(private readonly db: DatabaseService) {}

  @Get('categories')
  async listCategories(@Query('petType') petType?: string, @Query('includeAll') includeAll?: string) {
    const params: any[] = [];
    const conds: string[] = [];
    if (includeAll !== 'true') conds.push('is_active = TRUE');
    if (petType && petType !== 'all') {
      params.push(petType);
      conds.push(`(pet_type = $1 OR pet_type = 'all')`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await this.db.query(
      `SELECT c.*, (SELECT COUNT(*)::int FROM products p WHERE p.category_id = c.id AND p.status = 'active') AS product_count
       FROM categories c ${where} ORDER BY sort_order ASC, name ASC`,
      params,
    );
    return { categories: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager')
  @Patch('categories/:id')
  async updateCategory(
    @Param('id') id: string,
    @Body() body: { isActive?: boolean; isFeatured?: boolean; name?: string; sortOrder?: number },
  ) {
    const { rows } = await this.db.query(
      `UPDATE categories SET
         is_active = COALESCE($2, is_active),
         is_featured = COALESCE($3, is_featured),
         name = COALESCE($4, name),
         sort_order = COALESCE($5, sort_order)
       WHERE id = $1 RETURNING *`,
      [id, body.isActive ?? null, body.isFeatured ?? null, body.name ?? null, body.sortOrder ?? null],
    );
    if (!rows[0]) throw new NotFoundException('Category not found');
    return { category: rows[0] };
  }

  @Get('brands')
  async listBrands() {
    const { rows } = await this.db.query(
      `SELECT b.*, (SELECT COUNT(*)::int FROM products p WHERE p.brand_id = b.id AND p.status = 'active') AS product_count
       FROM brands b WHERE b.is_active = TRUE ORDER BY b.is_vet_trusted DESC, b.name ASC`,
    );
    return { brands: rows };
  }

  @Get('autocomplete')
  async autocomplete(@Query('q') q = '') {
    const term = q.trim();
    if (!term) return { products: [], brands: [], categories: [] };
    const like = `%${term}%`;
    const [prods, brands, cats] = await Promise.all([
      this.db.query(
        `SELECT p.id, p.name, p.slug, p.selling_price, p.sale_price, p.images, p.pet_type, b.name AS brand_name
         FROM products p LEFT JOIN brands b ON b.id = p.brand_id LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.status = 'active' AND (c.id IS NULL OR c.is_active = TRUE) AND (p.name ILIKE $1 OR p.sku ILIKE $1 OR p.barcode ILIKE $1)
         ORDER BY p.is_best_seller DESC LIMIT 8`,
        [like],
      ),
      this.db.query(`SELECT id, name, slug, logo_url FROM brands WHERE is_active = TRUE AND name ILIKE $1 LIMIT 4`, [like]),
      this.db.query(`SELECT id, name, slug, pet_type FROM categories WHERE is_active = TRUE AND name ILIKE $1 LIMIT 4`, [like]),
    ]);
    return { products: prods.rows, brands: brands.rows, categories: cats.rows };
  }

  @Get('barcode/:code')
  async lookupBarcode(@Param('code') code: string) {
    const { rows } = await this.db.query(
      `SELECT v.*, p.name AS product_name, p.slug, p.images, p.is_expiry_tracked, p.is_vet_recommended,
              b.name AS brand_name, c.name AS category_name,
              (v.stock_on_hand - v.stock_reserved) AS available_stock
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE v.barcode = $1 OR v.sku = $1 OR p.barcode = $1 OR p.sku = $1
       LIMIT 1`,
      [code.trim()],
    );
    if (!rows[0]) throw new NotFoundException(`No product found for barcode/SKU: ${code}`);
    return { item: rows[0] };
  }

  @Get('products')
  async listProducts(
    @Query('petType') petType?: string,
    @Query('category') categorySlug?: string,
    @Query('brand') brandSlug?: string,
    @Query('search') search?: string,
    @Query('vetRecommended') vetRecommended?: string,
    @Query('bestSeller') bestSeller?: string,
    @Query('offersOnly') offersOnly?: string,
    @Query('sort') sort = 'featured',
    @Query('limit') limit = '40',
    @Query('offset') offset = '0',
    @Query('includeAll') includeAll?: string,
  ) {
    const params: any[] = [];
    const conds: string[] = [];
    if (includeAll !== 'true') {
      conds.push(`p.status = 'active'`);
      conds.push(`(c.id IS NULL OR c.is_active = TRUE)`);
    }

    if (petType && petType !== 'all') {
      params.push(petType);
      conds.push(`(p.pet_type = $${params.length} OR p.pet_type = 'all')`);
    }
    if (categorySlug) {
      params.push(categorySlug);
      conds.push(`c.slug = $${params.length}`);
    }
    if (brandSlug) {
      params.push(brandSlug);
      conds.push(`b.slug = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      conds.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length} OR p.barcode ILIKE $${params.length} OR COALESCE(p.short_description,'') ILIKE $${params.length})`);
    }
    if (vetRecommended === 'true') conds.push(`p.is_vet_recommended = TRUE`);
    if (bestSeller === 'true') conds.push(`p.is_best_seller = TRUE`);
    if (offersOnly === 'true') conds.push(`p.sale_price IS NOT NULL AND p.sale_price < p.selling_price`);

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    let orderBy = 'ORDER BY p.is_featured DESC, p.is_best_seller DESC, p.created_at DESC';
    if (sort === 'price_asc') orderBy = 'ORDER BY COALESCE(p.sale_price, p.selling_price) ASC';
    if (sort === 'price_desc') orderBy = 'ORDER BY COALESCE(p.sale_price, p.selling_price) DESC';
    if (sort === 'newest') orderBy = 'ORDER BY p.created_at DESC';

    const lim = Math.min(200, Math.max(1, Number(limit) || 40));
    const off = Math.max(0, Number(offset) || 0);

    const { rows } = await this.db.query(
      `SELECT p.*, b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug,
              COALESCE(
                (SELECT json_agg(json_build_object(
                  'id', v.id, 'sku', v.sku, 'barcode', v.barcode, 'variant_name', v.variant_name,
                  'size_label', v.size_label, 'flavour_label', v.flavour_label,
                  'selling_price', v.selling_price, 'sale_price', v.sale_price,
                  'purchase_price', v.purchase_price,
                  'stock_on_hand', v.stock_on_hand, 'stock_reserved', v.stock_reserved,
                  'reorder_level', v.reorder_level,
                  'available_stock', (v.stock_on_hand - v.stock_reserved),
                  'is_default', v.is_default
                ) ORDER BY v.is_default DESC, v.selling_price ASC)
                FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE),
                '[]'::json
              ) AS variants
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       ${where}
       ${orderBy}
       LIMIT ${lim} OFFSET ${off}`,
      params,
    );

    const countRes = await this.db.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       ${where}`,
      params,
    );

    return { products: rows, total: Number(countRes.rows[0]?.total || 0) };
  }

  @Get('products/:slugOrId')
  async getProduct(@Param('slugOrId') slugOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    const { rows } = await this.db.query(
      `SELECT p.*, b.name AS brand_name, b.slug AS brand_slug, b.logo_url AS brand_logo,
              c.name AS category_name, c.slug AS category_slug,
              COALESCE(
                (SELECT json_agg(v.* ORDER BY v.is_default DESC, v.selling_price ASC)
                 FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE),
                '[]'::json
              ) AS variants
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${isUuid ? 'p.id = $1::uuid' : 'p.slug = $1'}
       LIMIT 1`,
      [slugOrId],
    );
    if (!rows[0]) throw new NotFoundException('Product not found');

    const reviews = await this.db.query(
      `SELECT * FROM product_reviews WHERE product_id = $1 AND is_approved = TRUE ORDER BY created_at DESC LIMIT 20`,
      [rows[0].id],
    );
    const related = await this.db.query(
      `SELECT p.id, p.name, p.slug, p.selling_price, p.sale_price, p.images, p.pet_type, b.name AS brand_name
       FROM products p LEFT JOIN brands b ON b.id = p.brand_id
       WHERE p.status = 'active' AND p.id <> $1 AND (p.category_id = $2 OR p.pet_type = $3)
       ORDER BY p.is_best_seller DESC LIMIT 4`,
      [rows[0].id, rows[0].category_id, rows[0].pet_type],
    );

    return { product: rows[0], reviews: reviews.rows, related: related.rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('products')
  async createProduct(@Req() req: any, @Body() body: any) {
    if (!body?.name || !body?.sku) throw new BadRequestException('name and sku are required');
    const slug =
      body.slug ||
      `${body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-4)}`;

    return this.db.transaction(async (tx) => {
      const pRes = await tx.query(
        `INSERT INTO products (
          sku, barcode, name, slug, brand_id, category_id, pet_type, short_description,
          description, specifications, ingredients, nutritional_info, feeding_guide,
          weight_grams, pack_size, images, purchase_price, selling_price, sale_price,
          is_expiry_tracked, is_vet_recommended, is_best_seller, is_featured, status,
          seo_title, seo_description, canonical_url
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)
        RETURNING *`,
        [
          body.sku,
          body.barcode || null,
          body.name,
          slug,
          body.brandId || null,
          body.categoryId || null,
          body.petType || 'dog',
          body.shortDescription || body.name,
          body.description || body.name,
          JSON.stringify(body.specifications || {}),
          body.ingredients || '',
          JSON.stringify(body.nutritionalInfo || {}),
          body.feedingGuide || '',
          body.weightGrams || 500,
          body.packSize || 'Standard',
          JSON.stringify(body.images || []),
          Number(body.purchasePrice || 0),
          Number(body.sellingPrice || 0),
          body.salePrice ? Number(body.salePrice) : null,
          Boolean(body.isExpiryTracked),
          Boolean(body.isVetRecommended),
          Boolean(body.isBestSeller),
          Boolean(body.isFeatured),
          body.status || 'active',
          body.seoTitle || `${body.name} | Dr. Venky's Pet Store`,
          body.seoDescription || body.shortDescription || body.name,
          body.canonicalUrl || null,
        ],
      );
      const product = pRes.rows[0];

      const variants = Array.isArray(body.variants) && body.variants.length
        ? body.variants
        : [{
            sku: `${body.sku}-V1`,
            barcode: body.barcode || `${body.sku}-V1`,
            variantName: body.packSize || 'Standard',
            sizeLabel: body.packSize || 'Standard',
            purchasePrice: Number(body.purchasePrice || 0),
            sellingPrice: Number(body.sellingPrice || 0),
            salePrice: body.salePrice ? Number(body.salePrice) : null,
            stockOnHand: Number(body.stockOnHand || 0),
            isDefault: true,
          }];

      for (const v of variants) {
        await tx.query(
          `INSERT INTO product_variants (
            product_id, sku, barcode, variant_name, size_label, flavour_label,
            weight_grams, purchase_price, selling_price, sale_price, stock_on_hand, reorder_level, is_default
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            product.id,
            v.sku,
            v.barcode || null,
            v.variantName || 'Standard',
            v.sizeLabel || null,
            v.flavourLabel || null,
            v.weightGrams || 500,
            Number(v.purchasePrice || 0),
            Number(v.sellingPrice || 0),
            v.salePrice ? Number(v.salePrice) : null,
            Number(v.stockOnHand || 0),
            Number(v.reorderLevel || 5),
            Boolean(v.isDefault),
          ],
        );
      }

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'create_product','product',$3,$4)`,
        [req.user.sub, req.user.roles[0], product.id, JSON.stringify({ sku: body.sku, name: body.name })],
      );

      return { product };
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Patch('products/:id')
  async updateProduct(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const { rows } = await this.db.query(
      `UPDATE products SET
         name = COALESCE($2, name),
         short_description = COALESCE($3, short_description),
         description = COALESCE($4, description),
         selling_price = COALESCE($5, selling_price),
         sale_price = COALESCE($6, sale_price),
         status = COALESCE($7, status),
         is_vet_recommended = COALESCE($8, is_vet_recommended),
         is_best_seller = COALESCE($9, is_best_seller),
         is_featured = COALESCE($10, is_featured),
         seo_title = COALESCE($11, seo_title),
         seo_description = COALESCE($12, seo_description),
         updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [
        id,
        body.name ?? null,
        body.shortDescription ?? null,
        body.description ?? null,
        body.sellingPrice ?? null,
        body.salePrice ?? null,
        body.status ?? null,
        body.isVetRecommended ?? null,
        body.isBestSeller ?? null,
        body.isFeatured ?? null,
        body.seoTitle ?? null,
        body.seoDescription ?? null,
      ],
    );
    if (!rows[0]) throw new NotFoundException('Product not found');
    return { product: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Delete('products/:id')
  async archiveProduct(@Param('id') id: string) {
    await this.db.query(`UPDATE products SET status = 'archived', updated_at = NOW() WHERE id = $1`, [id]);
    return { ok: true };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('import/csv')
  async bulkImportCsv(@Req() req: any, @Body() body: { rows: Array<Record<string, any>> }) {
    if (!Array.isArray(body?.rows) || body.rows.length === 0) {
      throw new BadRequestException('rows array is required');
    }
    let imported = 0;
    await this.db.transaction(async (tx) => {
      for (const r of body.rows) {
        if (!r.sku || !r.name) continue;
        const slug = `${String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${String(r.sku).toLowerCase()}`;
        const pRes = await tx.query<{ id: string }>(
          `INSERT INTO products (sku, barcode, name, slug, pet_type, short_description, description, purchase_price, selling_price, sale_price, is_expiry_tracked, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active')
           ON CONFLICT (sku) DO UPDATE SET name = EXCLUDED.name, selling_price = EXCLUDED.selling_price, sale_price = EXCLUDED.sale_price
           RETURNING id`,
          [
            String(r.sku),
            r.barcode ? String(r.barcode) : null,
            String(r.name),
            slug,
            r.petType || 'dog',
            r.shortDescription || String(r.name),
            r.description || String(r.name),
            Number(r.purchasePrice || 0),
            Number(r.sellingPrice || 0),
            r.salePrice ? Number(r.salePrice) : null,
            Boolean(r.isExpiryTracked),
          ],
        );
        await tx.query(
          `INSERT INTO product_variants (product_id, sku, barcode, variant_name, purchase_price, selling_price, sale_price, stock_on_hand, is_default)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE)
           ON CONFLICT (sku) DO UPDATE SET selling_price = EXCLUDED.selling_price, stock_on_hand = EXCLUDED.stock_on_hand`,
          [
            pRes.rows[0].id,
            `${String(r.sku)}-V1`,
            r.barcode ? String(r.barcode) : null,
            r.packSize || 'Standard',
            Number(r.purchasePrice || 0),
            Number(r.sellingPrice || 0),
            r.salePrice ? Number(r.salePrice) : null,
            Number(r.stockOnHand || 0),
          ],
        );
        imported++;
      }
      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'bulk_csv_import','catalog','csv',$3)`,
        [req.user.sub, req.user.roles[0], JSON.stringify({ imported })],
      );
    });
    return { imported };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'accountant')
  @Get('export/csv')
  @Header('Content-Type', 'text/csv')
  async exportCsv() {
    const { rows } = await this.db.query(
      `SELECT p.sku, p.barcode, p.name, p.pet_type, c.name AS category, b.name AS brand,
              v.sku AS variant_sku, v.variant_name, v.purchase_price, v.selling_price, v.sale_price, v.stock_on_hand
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN product_variants v ON v.product_id = p.id
       ORDER BY p.name ASC`,
    );
    const header = 'sku,barcode,name,pet_type,category,brand,variant_sku,variant_name,purchase_price,selling_price,sale_price,stock_on_hand';
    const lines = rows.map((r) =>
      [r.sku, r.barcode || '', `"${String(r.name).replace(/"/g, '""')}"`, r.pet_type, r.category || '', r.brand || '', r.variant_sku || '', r.variant_name || '', r.purchase_price, r.selling_price, r.sale_price || '', r.stock_on_hand ?? 0].join(','),
    );
    return [header, ...lines].join('\n');
  }
}
