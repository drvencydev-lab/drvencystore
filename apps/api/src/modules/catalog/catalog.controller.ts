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
import { RealtimeService } from '../../common/realtime.module';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

function toTextArray(val: any): string[] {
  if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(/[;,]/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeSpecies(tags: string[], fallbackPetType?: string): string[] {
  const out = new Set<string>();
  for (const t of tags) {
    const low = t.toLowerCase();
    if (low === 'dog' || low === 'dogs') out.add('Dogs');
    else if (low === 'cat' || low === 'cats') out.add('Cats');
    else if (t) out.add(t);
  }
  if (out.size === 0) {
    if (fallbackPetType === 'cat') out.add('Cats');
    else if (fallbackPetType === 'all') {
      out.add('Dogs');
      out.add('Cats');
    } else {
      out.add('Dogs');
    }
  }
  return Array.from(out);
}

@ApiTags('Product Catalogue')
@Controller('api/v1/catalog')
export class CatalogController {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  @Get('taxonomy')
  async getTaxonomy() {
    const [catsRes, collectionsRes, locsRes] = await Promise.all([
      this.db.query(
        `SELECT id, parent_id, code, name, slug, pet_type, level, species_scope, sort_order, is_featured, is_active
         FROM categories
         WHERE code IS NOT NULL AND is_active = TRUE
         ORDER BY level ASC, sort_order ASC, name ASC`,
      ),
      this.db.query(
        `SELECT * FROM menu_collections WHERE is_active = TRUE ORDER BY menu_type ASC, sort_order ASC`,
      ),
      this.db.query(`SELECT * FROM locations WHERE is_active = TRUE ORDER BY is_default DESC, code ASC`),
    ]);

    const rows = catsRes.rows;
    const roots = rows.filter((r) => r.level === 1);
    const subs = rows.filter((r) => r.level === 2);
    const leaves = rows.filter((r) => r.level === 3);

    const tree = roots.map((root) => ({
      ...root,
      subcategories: subs
        .filter((s) => s.parent_id === root.id)
        .map((sub) => ({
          ...sub,
          leaves: leaves.filter((l) => l.parent_id === sub.id),
        })),
    }));

    return {
      tree,
      veterinaryDiets: collectionsRes.rows.filter((c) => c.menu_type === 'veterinary_diets'),
      pharmacy: collectionsRes.rows.filter((c) => c.menu_type === 'pharmacy'),
      locations: locsRes.rows,
    };
  }

  @Get('categories')
  async listCategories(
    @Query('petType') petType?: string,
    @Query('includeAll') includeAll?: string,
    @Query('level') level?: string,
  ) {
    const params: any[] = [];
    const conds: string[] = [];
    if (includeAll !== 'true') conds.push('is_active = TRUE');
    if (petType && petType !== 'all') {
      params.push(petType);
      conds.push(`(pet_type = $${params.length} OR pet_type = 'all')`);
    }
    if (level) {
      params.push(Number(level));
      conds.push(`level = $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await this.db.query(
      `SELECT c.*, (SELECT COUNT(*)::int FROM products p WHERE (p.category_id = c.id OR p.primary_leaf_id = c.code OR p.subcategory_code = c.code) AND p.active_status = TRUE) AS product_count
       FROM categories c ${where} ORDER BY level ASC, sort_order ASC, name ASC`,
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
      `SELECT b.*, (SELECT COUNT(*)::int FROM products p WHERE p.brand_id = b.id AND p.active_status = TRUE AND p.website_visible = TRUE) AS product_count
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
        `SELECT p.id, p.name, p.slug, COALESCE(p.website_price, p.sale_price, p.selling_price) AS selling_price,
                p.mrp, p.sale_price, p.images, p.pet_type, p.primary_leaf_id, b.name AS brand_name
         FROM products p LEFT JOIN brands b ON b.id = p.brand_id LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.active_status = TRUE AND p.website_visible = TRUE AND p.status = 'active'
           AND (c.id IS NULL OR c.is_active = TRUE)
           AND (p.name ILIKE $1 OR p.sku ILIKE $1 OR p.barcode ILIKE $1)
         ORDER BY p.is_best_seller DESC LIMIT 8`,
        [like],
      ),
      this.db.query(`SELECT id, name, slug, logo_url FROM brands WHERE is_active = TRUE AND name ILIKE $1 LIMIT 4`, [like]),
      this.db.query(`SELECT id, code, name, slug, pet_type, level FROM categories WHERE is_active = TRUE AND name ILIKE $1 ORDER BY level ASC LIMIT 6`, [like]),
    ]);
    return { products: prods.rows, brands: brands.rows, categories: cats.rows };
  }

  @Get('barcode/:code')
  async lookupBarcode(@Param('code') code: string, @Query('channel') channel = 'pos') {
    const channelFilter =
      channel === 'pos'
        ? 'AND p.active_status = TRUE AND p.pos_visible = TRUE AND v.pos_visible = TRUE'
        : channel === 'website'
          ? 'AND p.active_status = TRUE AND p.website_visible = TRUE AND v.website_visible = TRUE'
          : '';
    const { rows } = await this.db.query(
      `SELECT v.*, p.name AS product_name, p.slug, p.images, p.is_expiry_tracked, p.is_vet_recommended,
              p.prescription_check, p.primary_leaf_id, p.hsn_code, p.gst_rate,
              COALESCE(v.pos_price, v.sale_price, v.selling_price) AS effective_pos_price,
              COALESCE(v.website_price, v.sale_price, v.selling_price) AS effective_website_price,
              b.name AS brand_name, c.name AS category_name,
              (v.stock_on_hand - v.stock_reserved) AS available_stock
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE (v.barcode = $1 OR v.sku = $1 OR p.barcode = $1 OR p.sku = $1) ${channelFilter}
       LIMIT 1`,
      [code.trim()],
    );
    if (!rows[0]) throw new NotFoundException(`No eligible product found for barcode/SKU: ${code}`);
    return { item: rows[0] };
  }

  @Get('products')
  async listProducts(
    @Query('petType') petType?: string,
    @Query('species') species?: string,
    @Query('category') categorySlug?: string,
    @Query('categoryCode') categoryCode?: string,
    @Query('subcategoryCode') subcategoryCode?: string,
    @Query('leafId') leafId?: string,
    @Query('menuType') menuType?: string,
    @Query('collectionSlug') collectionSlug?: string,
    @Query('healthCondition') healthCondition?: string,
    @Query('lifeStage') lifeStage?: string,
    @Query('breedSize') breedSize?: string,
    @Query('foodFormat') foodFormat?: string,
    @Query('brand') brandSlug?: string,
    @Query('search') search?: string,
    @Query('vetRecommended') vetRecommended?: string,
    @Query('bestSeller') bestSeller?: string,
    @Query('offersOnly') offersOnly?: string,
    @Query('channel') channel?: string,
    @Query('sort') sort = 'featured',
    @Query('limit') limit = '40',
    @Query('offset') offset = '0',
    @Query('includeAll') includeAll?: string,
    @Query('includeArchived') includeArchived?: string,
  ) {
    const params: any[] = [];
    const conds: string[] = [];

    if (includeAll === 'true' || channel === 'all') {
      // Admin / ERP view sees all non-archived records unless includeArchived=true
      if (includeArchived !== 'true') {
        conds.push(`p.status <> 'archived'`);
      }
    } else if (channel === 'pos') {
      conds.push(`p.status <> 'archived' AND p.active_status = TRUE AND p.pos_visible = TRUE`);
    } else {
      // Website storefront view enforces verified website visibility
      conds.push(`p.status = 'active' AND p.active_status = TRUE AND p.website_visible = TRUE`);
      conds.push(`(c.id IS NULL OR c.is_active = TRUE)`);
    }

    // Species / petType filter (checks verified applicable_species_tags OR legacy pet_type)
    const normalizedSpecies = species || (petType === 'dog' ? 'Dogs' : petType === 'cat' ? 'Cats' : '');
    if (normalizedSpecies && normalizedSpecies !== 'all') {
      params.push(normalizedSpecies);
      const spIdx = params.length;
      const legacyPt = normalizedSpecies === 'Dogs' ? 'dog' : normalizedSpecies === 'Cats' ? 'cat' : normalizedSpecies.toLowerCase();
      params.push(legacyPt);
      const ptIdx = params.length;
      conds.push(`($${spIdx} = ANY(p.applicable_species_tags) OR p.pet_type = $${ptIdx} OR p.pet_type = 'all')`);
    } else if (petType && petType !== 'all') {
      params.push(petType);
      conds.push(`(p.pet_type = $${params.length} OR p.pet_type = 'all')`);
    }

    if (categoryCode) {
      params.push(categoryCode.toUpperCase());
      const idx = params.length;
      conds.push(`(p.primary_category_code = $${idx} OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND l.leaf_id LIKE $${idx} || '-%'))`);
    }

    if (subcategoryCode) {
      params.push(subcategoryCode.toUpperCase());
      const idx = params.length;
      conds.push(`(p.subcategory_code = $${idx} OR p.primary_leaf_id LIKE $${idx} || '-%' OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND l.leaf_id LIKE $${idx} || '-%'))`);
    }

    if (leafId) {
      params.push(leafId.toUpperCase());
      const idx = params.length;
      conds.push(`(p.primary_leaf_id = $${idx} OR p.sub_subcategory_code = $${idx} OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND l.leaf_id = $${idx}))`);
    }

    // Combined main-menu collections: Veterinary Diets (14) and Pharmacy (15)
    if (collectionSlug) {
      const colRes = await this.db.query(`SELECT * FROM menu_collections WHERE slug = $1 AND is_active = TRUE LIMIT 1`, [collectionSlug]);
      const col = colRes.rows[0];
      if (col) {
        const leafCodes = [col.dog_leaf_code, col.cat_leaf_code].filter(Boolean);
        params.push(leafCodes);
        const leafArrIdx = params.length;
        params.push(col.condition_tag);
        const tagIdx = params.length;
        params.push(col.species_available);
        const spArrIdx = params.length;
        if (col.menu_type === 'veterinary_diets') {
          // Exact leaf match OR secondary link OR skipped-leaf exact verified condition tag + suitable species
          conds.push(`(
            p.primary_leaf_id = ANY($${leafArrIdx}::text[])
            OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND l.leaf_id = ANY($${leafArrIdx}::text[]))
            OR (
              p.subcategory_code IN ('DOG-VD','CAT-VD')
              AND $${tagIdx} = ANY(p.health_condition_tags)
              AND p.applicable_species_tags && $${spArrIdx}::text[]
            )
          )`);
        } else {
          conds.push(`(
            p.primary_leaf_id = ANY($${leafArrIdx}::text[])
            OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND l.leaf_id = ANY($${leafArrIdx}::text[]))
          )`);
        }
      }
    } else if (menuType === 'veterinary_diets') {
      conds.push(`(
        p.subcategory_code IN ('DOG-VD','CAT-VD')
        OR p.primary_leaf_id LIKE 'DOG-VD%'
        OR p.primary_leaf_id LIKE 'CAT-VD%'
        OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND (l.leaf_id LIKE 'DOG-VD%' OR l.leaf_id LIKE 'CAT-VD%'))
      )`);
    } else if (menuType === 'pharmacy') {
      conds.push(`(
        p.subcategory_code IN ('DOG-PH','CAT-PH')
        OR p.primary_leaf_id LIKE 'DOG-PH%'
        OR p.primary_leaf_id LIKE 'CAT-PH%'
        OR EXISTS (SELECT 1 FROM sku_category_links l WHERE l.product_id = p.id AND (l.leaf_id LIKE 'DOG-PH%' OR l.leaf_id LIKE 'CAT-PH%'))
      )`);
    }

    if (categorySlug) {
      params.push(categorySlug);
      const idx = params.length;
      conds.push(`(c.slug = $${idx} OR p.primary_leaf_id = UPPER($${idx}) OR p.subcategory_code = UPPER($${idx}))`);
    }

    if (healthCondition) {
      params.push(healthCondition);
      conds.push(`$${params.length} = ANY(p.health_condition_tags)`);
    }
    if (lifeStage) {
      params.push(lifeStage);
      conds.push(`LOWER(COALESCE(p.life_stage,'')) = LOWER($${params.length})`);
    }
    if (breedSize) {
      params.push(breedSize);
      conds.push(`LOWER(COALESCE(p.breed_size,'')) = LOWER($${params.length})`);
    }
    if (foodFormat) {
      params.push(foodFormat);
      conds.push(`LOWER(COALESCE(p.food_format,'')) = LOWER($${params.length})`);
    }
    if (brandSlug) {
      params.push(brandSlug);
      conds.push(`b.slug = $${params.length}`);
    }
    if (search) {
      params.push(`%${search.trim()}%`);
      conds.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length} OR p.barcode ILIKE $${params.length} OR COALESCE(p.parent_product_id,'') ILIKE $${params.length} OR COALESCE(p.short_description,'') ILIKE $${params.length})`);
    }
    if (vetRecommended === 'true') conds.push(`p.is_vet_recommended = TRUE`);
    if (bestSeller === 'true') conds.push(`p.is_best_seller = TRUE`);
    if (offersOnly === 'true') conds.push(`COALESCE(p.website_price, p.sale_price, p.selling_price) < COALESCE(p.mrp, p.selling_price)`);

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    let orderBy = 'ORDER BY p.is_featured DESC, p.is_best_seller DESC, p.created_at DESC';
    if (sort === 'price_asc') orderBy = 'ORDER BY COALESCE(p.website_price, p.sale_price, p.selling_price) ASC';
    if (sort === 'price_desc') orderBy = 'ORDER BY COALESCE(p.website_price, p.sale_price, p.selling_price) DESC';
    if (sort === 'newest') orderBy = 'ORDER BY p.created_at DESC';

    const lim = Math.min(200, Math.max(1, Number(limit) || 40));
    const off = Math.max(0, Number(offset) || 0);

    const { rows } = await this.db.query(
      `SELECT p.*, b.name AS brand_name, b.slug AS brand_slug, c.name AS category_name, c.slug AS category_slug,
              COALESCE(
                (SELECT json_agg(json_build_object(
                  'id', v.id, 'sku', v.sku, 'parent_product_id', v.parent_product_id, 'barcode', v.barcode,
                  'variant_name', v.variant_name, 'size_label', v.size_label, 'flavour_label', v.flavour_label,
                  'pack_size_value', v.pack_size_value, 'pack_unit', v.pack_unit,
                  'mrp', COALESCE(v.mrp, v.selling_price),
                  'pos_price', COALESCE(v.pos_price, v.sale_price, v.selling_price),
                  'website_price', COALESCE(v.website_price, v.sale_price, v.selling_price),
                  'selling_price', COALESCE(v.mrp, v.selling_price),
                  'sale_price', COALESCE(v.website_price, v.sale_price, v.selling_price),
                  'purchase_price', v.purchase_price,
                  'hsn_code', v.hsn_code, 'gst_rate', v.gst_rate, 'prescription_check', v.prescription_check,
                  'product_verified', v.product_verified, 'website_visible', v.website_visible, 'pos_visible', v.pos_visible,
                  'stock_on_hand', v.stock_on_hand, 'stock_reserved', v.stock_reserved,
                  'reorder_level', v.reorder_level,
                  'available_stock', (v.stock_on_hand - v.stock_reserved),
                  'is_default', v.is_default
                ) ORDER BY v.is_default DESC, COALESCE(v.website_price, v.selling_price) ASC)
                FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE),
                '[]'::json
              ) AS variants,
              COALESCE(
                (SELECT json_agg(json_build_object('id', l.id, 'leaf_id', l.leaf_id, 'species', l.species, 'link_purpose', l.link_purpose))
                 FROM sku_category_links l WHERE l.product_id = p.id),
                '[]'::json
              ) AS category_links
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
                (SELECT json_agg(v.* ORDER BY v.is_default DESC, COALESCE(v.website_price, v.selling_price) ASC)
                 FROM product_variants v WHERE v.product_id = p.id AND v.is_active = TRUE),
                '[]'::json
              ) AS variants,
              COALESCE(
                (SELECT json_agg(l.*) FROM sku_category_links l WHERE l.product_id = p.id),
                '[]'::json
              ) AS category_links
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
      `SELECT p.id, p.name, p.slug, COALESCE(p.mrp, p.selling_price) AS selling_price,
              COALESCE(p.website_price, p.sale_price) AS sale_price, p.images, p.pet_type, b.name AS brand_name
       FROM products p LEFT JOIN brands b ON b.id = p.brand_id
       WHERE p.active_status = TRUE AND p.website_visible = TRUE AND p.id <> $1
         AND (p.subcategory_code = $2 OR p.category_id = $3 OR p.pet_type = $4)
       ORDER BY p.is_best_seller DESC LIMIT 4`,
      [rows[0].id, rows[0].subcategory_code, rows[0].category_id, rows[0].pet_type],
    );

    return { product: rows[0], reviews: reviews.rows, related: related.rows };
  }

  private validatePublicationGate(data: {
    activeStatus: boolean;
    websiteVisible: boolean;
    productVerified: boolean;
    websitePrice: number | null;
    images: any[];
    primaryLeafId: string | null;
    prescriptionCheck: string;
  }) {
    if (!data.websiteVisible) return;
    if (!data.activeStatus) {
      throw new BadRequestException('Cannot enable Website Visible while Active Status is false');
    }
    if (!data.productVerified) {
      throw new BadRequestException('Product must be marked Product Verified before enabling Website Visible');
    }
    if (!data.websitePrice || data.websitePrice <= 0) {
      throw new BadRequestException('A valid Website Price (INR) is required before publishing to website');
    }
    if (!data.primaryLeafId) {
      throw new BadRequestException('Primary Category and Subcategory are required before publishing to website');
    }
    if (!Array.isArray(data.images) || data.images.length === 0) {
      throw new BadRequestException('At least one verified pack image URL is required before enabling Website Visible');
    }
    if (data.prescriptionCheck === 'Blocked') {
      throw new BadRequestException('Products flagged Blocked under Prescription Check cannot be published to website');
    }
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('products')
  async createProduct(@Req() req: any, @Body() body: any) {
    if (!body?.name || !body?.sku) throw new BadRequestException('name and sku are required');
    const sku = String(body.sku).trim();
    const barcode = body.barcode ? String(body.barcode).trim() : null;
    const parentProductId = body.parentProductId ? String(body.parentProductId).trim() : sku;
    const primaryCategoryCode = body.primaryCategoryCode ? String(body.primaryCategoryCode).trim().toUpperCase() : null;
    const subcategoryCode = body.subcategoryCode ? String(body.subcategoryCode).trim().toUpperCase() : null;
    const subSubcategoryCode = body.subSubcategoryCode ? String(body.subSubcategoryCode).trim().toUpperCase() : null;
    // Auto-derive Primary Leaf ID: deepest selected stable code
    const primaryLeafId = subSubcategoryCode || subcategoryCode || primaryCategoryCode || null;

    const petType =
      body.petType ||
      (primaryCategoryCode === 'CAT' ? 'cat' : primaryCategoryCode === 'DOG' ? 'dog' : 'dog');
    const speciesTags = normalizeSpecies(toTextArray(body.applicableSpeciesTags), petType);
    const healthConditionTags = toTextArray(body.healthConditionTags);
    const breedFormulaTags = toTextArray(body.breedFormulaTags);

    const mrp = body.mrp !== undefined && body.mrp !== '' ? Number(body.mrp) : Number(body.sellingPrice || 0);
    const websitePrice =
      body.websitePrice !== undefined && body.websitePrice !== ''
        ? Number(body.websitePrice)
        : body.salePrice !== undefined && body.salePrice !== ''
          ? Number(body.salePrice)
          : mrp;
    const posPrice =
      body.posPrice !== undefined && body.posPrice !== ''
        ? Number(body.posPrice)
        : websitePrice;

    const activeStatus = body.activeStatus !== undefined ? Boolean(body.activeStatus) : body.status !== 'archived';
    const productVerified = Boolean(body.productVerified ?? false);
    const websiteVisible = Boolean(body.websiteVisible ?? false);
    const posVisible = body.posVisible !== undefined ? Boolean(body.posVisible) : true;
    const prescriptionCheck = body.prescriptionCheck || 'Not Required';
    const images = Array.isArray(body.images)
      ? body.images.filter(Boolean)
      : body.imageUrl
        ? [String(body.imageUrl).trim()]
        : [];

    this.validatePublicationGate({
      activeStatus,
      websiteVisible,
      productVerified,
      websitePrice,
      images,
      primaryLeafId,
      prescriptionCheck,
    });

    const slug =
      body.slug ||
      `${String(body.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-4)}`;

    const packSizeLabel =
      body.packSize ||
      (body.packSizeValue && body.packUnit ? `${body.packSizeValue} ${body.packUnit}` : 'Standard');

    return this.db.transaction(async (tx) => {
      // Resolve brandId by brandName if needed
      let brandId = body.brandId || null;
      if (!brandId && body.brandName) {
        const bSlug = String(body.brandName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const bRes = await tx.query<{ id: string }>(
          `INSERT INTO brands (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
          [String(body.brandName).trim(), bSlug],
        );
        brandId = bRes.rows[0]?.id || null;
      }

      // Resolve category_id from primaryLeafId or subcategoryCode
      let categoryId = body.categoryId || null;
      if (!categoryId && primaryLeafId) {
        const cRes = await tx.query<{ id: string }>(`SELECT id FROM categories WHERE code = $1 LIMIT 1`, [primaryLeafId]);
        categoryId = cRes.rows[0]?.id || null;
      }

      const pRes = await tx.query(
        `INSERT INTO products (
          sku, parent_product_id, barcode, name, slug, brand_id, category_id, pet_type,
          primary_category_code, subcategory_code, sub_subcategory_code, primary_leaf_id,
          applicable_species_tags, life_stage, breed_size, breed_formula_tags, food_format, health_condition_tags,
          short_description, description, specifications, ingredients, nutritional_info, feeding_guide,
          warnings_storage, weight_grams, pack_size, pack_size_value, pack_unit, multipack_count, pack_item_form,
          images, additional_image_refs, purchase_price, selling_price, sale_price, mrp, pos_price, website_price,
          hsn_code, gst_rate, prescription_check, product_verified, website_visible, pos_visible, active_status,
          manufacturer_importer, country_of_origin, manufacturer_item_code,
          shipping_weight_kg, shipping_dimensions_cm, shelf_storage_notes, reorder_level,
          is_expiry_tracked, is_vet_recommended, is_best_seller, is_featured, status,
          seo_title, seo_description, canonical_url
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,
          $9,$10,$11,$12,
          $13,$14,$15,$16,$17,$18,
          $19,$20,$21,$22,$23,$24,
          $25,$26,$27,$28,$29,$30,$31,
          $32,$33,$34,$35,$36,$37,$38,$39,
          $40,$41,$42,$43,$44,$45,$46,
          $47,$48,$49,
          $50,$51,$52,$53,
          $54,$55,$56,$57,$58,
          $59,$60,$61
        ) RETURNING *`,
        [
          sku,
          parentProductId,
          barcode,
          String(body.name).trim(),
          slug,
          brandId,
          categoryId,
          petType,
          primaryCategoryCode,
          subcategoryCode,
          subSubcategoryCode,
          primaryLeafId,
          speciesTags,
          body.lifeStage || null,
          body.breedSize || null,
          breedFormulaTags,
          body.foodFormat || null,
          healthConditionTags,
          body.shortDescription || body.name,
          body.description || body.name,
          JSON.stringify(body.specifications || {}),
          body.ingredients || '',
          JSON.stringify(body.nutritionalInfo || {}),
          body.feedingGuide || '',
          body.warningsStorage || null,
          body.weightGrams || (body.shippingWeightKg ? Math.round(Number(body.shippingWeightKg) * 1000) : 500),
          packSizeLabel,
          body.packSizeValue !== undefined && body.packSizeValue !== '' ? Number(body.packSizeValue) : null,
          body.packUnit || null,
          Number(body.multipackCount || 1),
          body.packItemForm || null,
          JSON.stringify(images),
          JSON.stringify(Array.isArray(body.additionalImageRefs) ? body.additionalImageRefs : toTextArray(body.additionalImageRefs)),
          Number(body.purchasePrice || 0),
          mrp,
          websitePrice < mrp ? websitePrice : null,
          mrp,
          posPrice,
          websitePrice,
          body.hsnCode || null,
          body.gstRate !== undefined && body.gstRate !== '' ? Number(body.gstRate) : null,
          prescriptionCheck,
          productVerified,
          websiteVisible,
          posVisible,
          activeStatus,
          body.manufacturerImporter || null,
          body.countryOfOrigin || null,
          body.manufacturerItemCode || null,
          body.shippingWeightKg !== undefined && body.shippingWeightKg !== '' ? Number(body.shippingWeightKg) : null,
          body.shippingDimensionsCm || null,
          body.shelfStorageNotes || null,
          Number(body.reorderLevel ?? body.reorderPoint ?? 5),
          body.isExpiryTracked !== undefined ? Boolean(body.isExpiryTracked) : true,
          Boolean(body.isVetRecommended || subcategoryCode === 'DOG-VD' || subcategoryCode === 'CAT-VD'),
          Boolean(body.isBestSeller),
          Boolean(body.isFeatured),
          activeStatus ? (websiteVisible ? 'active' : 'draft') : 'archived',
          body.seoTitle || `${body.name} | Dr. Venky's Pet Store`,
          body.seoDescription || body.shortDescription || body.name,
          body.canonicalUrl || null,
        ],
      );
      const product = pRes.rows[0];

      const variants =
        Array.isArray(body.variants) && body.variants.length
          ? body.variants
          : [
              {
                sku,
                barcode,
                variantName: body.variantFlavour || packSizeLabel,
                sizeLabel: packSizeLabel,
                flavourLabel: body.variantFlavour || null,
                packSizeValue: body.packSizeValue,
                packUnit: body.packUnit,
                purchasePrice: Number(body.purchasePrice || 0),
                mrp,
                posPrice,
                websitePrice,
                hsnCode: body.hsnCode,
                gstRate: body.gstRate,
                prescriptionCheck,
                productVerified,
                websiteVisible,
                posVisible,
                stockOnHand: Number(body.stockOnHand || 0),
                reorderLevel: Number(body.reorderLevel ?? body.reorderPoint ?? 5),
                isDefault: true,
              },
            ];

      for (const v of variants) {
        const vMrp = Number(v.mrp ?? v.sellingPrice ?? mrp);
        const vWeb = Number(v.websitePrice ?? v.salePrice ?? vMrp);
        const vPos = Number(v.posPrice ?? vWeb);
        const varRes = await tx.query<{ id: string }>(
          `INSERT INTO product_variants (
            product_id, parent_product_id, sku, barcode, variant_name, size_label, flavour_label,
            pack_size_value, pack_unit, weight_grams, purchase_price, selling_price, sale_price,
            mrp, pos_price, website_price, hsn_code, gst_rate, prescription_check,
            product_verified, website_visible, pos_visible,
            manufacturer_item_code, multipack_count, pack_item_form,
            shipping_weight_kg, shipping_dimensions_cm, shelf_storage_notes,
            stock_on_hand, reorder_level, is_default, is_active
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,
            $8,$9,$10,$11,$12,$13,
            $14,$15,$16,$17,$18,$19,
            $20,$21,$22,
            $23,$24,$25,
            $26,$27,$28,
            $29,$30,$31,$32
          ) RETURNING id`,
          [
            product.id,
            parentProductId,
            String(v.sku).trim(),
            v.barcode ? String(v.barcode).trim() : null,
            v.variantName || 'Standard',
            v.sizeLabel || packSizeLabel,
            v.flavourLabel || null,
            v.packSizeValue !== undefined && v.packSizeValue !== '' ? Number(v.packSizeValue) : null,
            v.packUnit || body.packUnit || null,
            v.weightGrams || 500,
            Number(v.purchasePrice || 0),
            vMrp,
            vWeb < vMrp ? vWeb : null,
            vMrp,
            vPos,
            vWeb,
            v.hsnCode || body.hsnCode || null,
            v.gstRate !== undefined && v.gstRate !== '' ? Number(v.gstRate) : null,
            v.prescriptionCheck || prescriptionCheck,
            Boolean(v.productVerified ?? productVerified),
            Boolean(v.websiteVisible ?? websiteVisible),
            v.posVisible !== undefined ? Boolean(v.posVisible) : posVisible,
            v.manufacturerItemCode || body.manufacturerItemCode || null,
            Number(v.multipackCount || body.multipackCount || 1),
            v.packItemForm || body.packItemForm || null,
            v.shippingWeightKg !== undefined ? Number(v.shippingWeightKg) : null,
            v.shippingDimensionsCm || body.shippingDimensionsCm || null,
            v.shelfStorageNotes || body.shelfStorageNotes || null,
            Number(v.stockOnHand || 0),
            Number(v.reorderLevel ?? 5),
            Boolean(v.isDefault),
            activeStatus,
          ],
        );

        const openingQty = Number(v.stockOnHand || 0);
        if (openingQty > 0 && varRes.rows[0]?.id) {
          await tx.query(
            `INSERT INTO inventory_batches (variant_id, batch_number, expiry_date, initial_qty, available_qty, purchase_price, status)
             VALUES ($1, $2, NULL, $3, $3, $4, 'active')
             ON CONFLICT (variant_id, batch_number) DO NOTHING`,
            [varRes.rows[0].id, `OPEN-${String(v.sku).trim()}`, openingQty, Number(v.purchasePrice || 0)],
          );
        }
      }

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'create_product','product',$3,$4)`,
        [req.user.sub, req.user.roles[0], product.id, JSON.stringify({ sku, name: body.name, primaryLeafId, websiteVisible, posVisible })],
      );

      this.realtime.emit('stock_update', { action: 'create_product', productId: product.id, sku });
      return { product };
    });
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Patch('products/:id')
  async updateProduct(@Req() req: any, @Param('id') id: string, @Body() body: any) {
    const existingRes = await this.db.query(`SELECT * FROM products WHERE id = $1`, [id]);
    const ex = existingRes.rows[0];
    if (!ex) throw new NotFoundException('Product not found');

    const primaryCategoryCode = body.primaryCategoryCode !== undefined ? (body.primaryCategoryCode || null) : ex.primary_category_code;
    const subcategoryCode = body.subcategoryCode !== undefined ? (body.subcategoryCode || null) : ex.subcategory_code;
    const subSubcategoryCode = body.subSubcategoryCode !== undefined ? (body.subSubcategoryCode || null) : ex.sub_subcategory_code;
    const primaryLeafId = subSubcategoryCode || subcategoryCode || primaryCategoryCode || ex.primary_leaf_id;

    const activeStatus = body.activeStatus !== undefined ? Boolean(body.activeStatus) : ex.active_status;
    const productVerified = body.productVerified !== undefined ? Boolean(body.productVerified) : ex.product_verified;
    const websiteVisible = body.websiteVisible !== undefined ? Boolean(body.websiteVisible) : ex.website_visible;
    const posVisible = body.posVisible !== undefined ? Boolean(body.posVisible) : ex.pos_visible;
    const mrp = body.mrp !== undefined ? Number(body.mrp) : (body.sellingPrice !== undefined ? Number(body.sellingPrice) : Number(ex.mrp ?? ex.selling_price));
    const websitePrice = body.websitePrice !== undefined ? Number(body.websitePrice) : (body.salePrice !== undefined ? Number(body.salePrice) : Number(ex.website_price ?? ex.sale_price ?? mrp));
    const posPrice = body.posPrice !== undefined ? Number(body.posPrice) : Number(ex.pos_price ?? websitePrice);
    const images = body.images !== undefined ? body.images : ex.images;
    const prescriptionCheck = body.prescriptionCheck !== undefined ? body.prescriptionCheck : ex.prescription_check;

    this.validatePublicationGate({
      activeStatus,
      websiteVisible,
      productVerified,
      websitePrice,
      images: Array.isArray(images) ? images : [],
      primaryLeafId,
      prescriptionCheck,
    });

    const speciesTags =
      body.applicableSpeciesTags !== undefined
        ? normalizeSpecies(toTextArray(body.applicableSpeciesTags), ex.pet_type)
        : ex.applicable_species_tags;
    const healthConditionTags =
      body.healthConditionTags !== undefined ? toTextArray(body.healthConditionTags) : ex.health_condition_tags;
    const breedFormulaTags =
      body.breedFormulaTags !== undefined ? toTextArray(body.breedFormulaTags) : ex.breed_formula_tags;

    const nextStatus = !activeStatus ? 'archived' : body.status ?? (websiteVisible ? 'active' : 'draft');

    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query(
        `UPDATE products SET
           name = COALESCE($2, name),
           short_description = COALESCE($3, short_description),
           description = COALESCE($4, description),
           selling_price = $5,
           sale_price = $6,
           mrp = $5,
           pos_price = $7,
           website_price = $8,
           primary_category_code = $9,
           subcategory_code = $10,
           sub_subcategory_code = $11,
           primary_leaf_id = $12,
           applicable_species_tags = $13,
           life_stage = COALESCE($14, life_stage),
           breed_size = COALESCE($15, breed_size),
           breed_formula_tags = $16,
           food_format = COALESCE($17, food_format),
           health_condition_tags = $18,
           hsn_code = COALESCE($19, hsn_code),
           gst_rate = COALESCE($20, gst_rate),
           prescription_check = $21,
           product_verified = $22,
           website_visible = $23,
           pos_visible = $24,
           active_status = $25,
           status = $26,
           is_vet_recommended = COALESCE($27, is_vet_recommended),
           is_best_seller = COALESCE($28, is_best_seller),
           is_featured = COALESCE($29, is_featured),
           images = $30,
           seo_title = COALESCE($31, seo_title),
           seo_description = COALESCE($32, seo_description),
           updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [
          id,
          body.name ?? null,
          body.shortDescription ?? null,
          body.description ?? null,
          mrp,
          websitePrice < mrp ? websitePrice : null,
          posPrice,
          websitePrice,
          primaryCategoryCode,
          subcategoryCode,
          subSubcategoryCode,
          primaryLeafId,
          speciesTags,
          body.lifeStage ?? null,
          body.breedSize ?? null,
          breedFormulaTags,
          body.foodFormat ?? null,
          healthConditionTags,
          body.hsnCode ?? null,
          body.gstRate !== undefined && body.gstRate !== '' ? Number(body.gstRate) : null,
          prescriptionCheck,
          productVerified,
          websiteVisible,
          posVisible,
          activeStatus,
          nextStatus,
          body.isVetRecommended ?? null,
          body.isBestSeller ?? null,
          body.isFeatured ?? null,
          JSON.stringify(images),
          body.seoTitle ?? null,
          body.seoDescription ?? null,
        ],
      );

      // Sync channel visibility & active status down to default/product variants when changed
      await tx.query(
        `UPDATE product_variants
         SET product_verified = $2, website_visible = $3, pos_visible = $4, is_active = $5,
             mrp = COALESCE($6, mrp), pos_price = COALESCE($7, pos_price), website_price = COALESCE($8, website_price)
         WHERE product_id = $1`,
        [
          id,
          productVerified,
          websiteVisible,
          posVisible,
          activeStatus,
          body.mrp !== undefined ? mrp : null,
          body.posPrice !== undefined ? posPrice : null,
          body.websitePrice !== undefined ? websitePrice : null,
        ],
      );

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, old_values, new_values)
         VALUES ($1,$2,'update_product','product',$3,$4,$5)`,
        [
          req.user.sub,
          req.user.roles[0],
          id,
          JSON.stringify({ website_visible: ex.website_visible, pos_visible: ex.pos_visible, active_status: ex.active_status, mrp: ex.mrp }),
          JSON.stringify({ website_visible: websiteVisible, pos_visible: posVisible, active_status: activeStatus, mrp, posPrice, websitePrice }),
        ],
      );

      this.realtime.emit('stock_update', { action: 'update_product', productId: id });
      return { product: rows[0] };
    });
  }

  private async removeProductInternal(id: string): Promise<'deleted' | 'archived'> {
    const refRes = await this.db.query<{ cnt: number }>(
      `SELECT (
         (SELECT COUNT(*) FROM order_items WHERE product_id = $1) +
         (SELECT COUNT(*) FROM purchase_order_items poi JOIN product_variants pv ON pv.id = poi.variant_id WHERE pv.product_id = $1) +
         (SELECT COUNT(*) FROM grn_items gi JOIN product_variants pv ON pv.id = gi.variant_id WHERE pv.product_id = $1) +
         (SELECT COUNT(*) FROM opening_stock_entries ose JOIN product_variants pv ON pv.id = ose.variant_id WHERE pv.product_id = $1)
       )::int AS cnt`,
      [id],
    );
    if (Number(refRes.rows[0]?.cnt || 0) === 0) {
      await this.db.query(`DELETE FROM products WHERE id = $1`, [id]);
      return 'deleted';
    }
    await this.db.query(
      `UPDATE products SET status = 'archived', active_status = FALSE, website_visible = FALSE, pos_visible = FALSE, updated_at = NOW() WHERE id = $1`,
      [id],
    );
    await this.db.query(
      `UPDATE product_variants SET is_active = FALSE, website_visible = FALSE, pos_visible = FALSE WHERE product_id = $1`,
      [id],
    );
    return 'archived';
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('products/clear-samples')
  async clearSampleProducts(@Req() req: any) {
    const { rows } = await this.db.query<{ id: string; sku: string }>(
      `SELECT id, sku FROM products WHERE sku ~ '^DV-10(0[1-9]|1[0-5])$' AND status <> 'archived'`,
    );
    let deleted = 0;
    let archived = 0;
    for (const p of rows) {
      const mode = await this.removeProductInternal(p.id);
      if (mode === 'deleted') deleted += 1;
      else archived += 1;
    }
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, new_values)
       VALUES ($1,$2,'clear_sample_products','product',$3)`,
      [req.user.sub, req.user.roles?.[0] || 'staff', JSON.stringify({ deleted, archived, total: rows.length })],
    );
    this.realtime.emit('stock_update', { action: 'clear_sample_products', deleted, archived });
    return { ok: true, deleted, archived, total: rows.length };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Delete('products/:id')
  async archiveProduct(@Req() req: any, @Param('id') id: string) {
    const mode = await this.removeProductInternal(id);
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
       VALUES ($1,$2,'remove_product','product',$3,$4)`,
      [req.user.sub, req.user.roles?.[0] || 'staff', id, JSON.stringify({ mode })],
    );
    this.realtime.emit('stock_update', { action: 'remove_product', productId: id, mode });
    return { ok: true, mode };
  }

  // Secondary SKU category links (Sheet 12: SKU category links)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Get('sku-links')
  async listSkuLinks(@Query('sku') sku?: string) {
    const { rows } = sku
      ? await this.db.query(`SELECT * FROM sku_category_links WHERE sku = $1 ORDER BY created_at DESC`, [sku.trim()])
      : await this.db.query(`SELECT * FROM sku_category_links ORDER BY created_at DESC LIMIT 200`);
    return { links: rows };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('sku-links')
  async addSkuLink(
    @Body() body: { sku: string; leafId: string; species: string; linkPurpose?: string },
  ) {
    if (!body?.sku || !body?.leafId || !body?.species) {
      throw new BadRequestException('sku, leafId, and species are required');
    }
    const leafCode = body.leafId.trim().toUpperCase();
    const catCheck = await this.db.query(`SELECT id FROM categories WHERE code = $1`, [leafCode]);
    if (!catCheck.rows[0]) throw new BadRequestException(`Invalid Leaf ID: ${leafCode}`);

    const prodRes = await this.db.query<{ id: string; product_id: string }>(
      `SELECT v.id, v.product_id FROM product_variants v WHERE v.sku = $1
       UNION ALL
       SELECT NULL::uuid AS id, p.id AS product_id FROM products p WHERE p.sku = $1
       LIMIT 1`,
      [body.sku.trim()],
    );
    if (!prodRes.rows[0]) throw new NotFoundException(`SKU not found: ${body.sku}`);

    const { rows } = await this.db.query(
      `INSERT INTO sku_category_links (product_id, variant_id, sku, leaf_id, species, link_purpose)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (sku, leaf_id) DO UPDATE SET species = EXCLUDED.species, link_purpose = EXCLUDED.link_purpose
       RETURNING *`,
      [
        prodRes.rows[0].product_id,
        prodRes.rows[0].id || null,
        body.sku.trim(),
        leafCode,
        body.species.trim(),
        body.linkPurpose || 'Additional placement',
      ],
    );
    return { link: rows[0] };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Delete('sku-links/:id')
  async deleteSkuLink(@Param('id') id: string) {
    await this.db.query(`DELETE FROM sku_category_links WHERE id = $1`, [id]);
    return { ok: true };
  }

  // Governed Import Preview & Rejects Report (Developer workflow Step 11)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('import/preview')
  async previewImport(@Body() body: { rows: Array<Record<string, any>> }) {
    if (!Array.isArray(body?.rows) || body.rows.length === 0) {
      throw new BadRequestException('rows array is required');
    }
    const validCats = await this.db.query<{ code: string }>(`SELECT code FROM categories WHERE code IS NOT NULL`);
    const catSet = new Set(validCats.rows.map((r) => r.code.toUpperCase()));
    const seenSkus = new Set<string>();
    const seenBarcodes = new Set<string>();

    const valid: any[] = [];
    const rejects: Array<{ rowNumber: number; sku?: string; errors: string[] }> = [];

    body.rows.forEach((raw, idx) => {
      const errors: string[] = [];
      const sku = String(raw.sku || raw['SKU'] || '').trim();
      const name = String(raw.name || raw['Product Name'] || '').trim();
      const barcode = String(raw.barcode || raw['Barcode / GTIN'] || '').trim();
      const primaryCategoryCode = String(raw.primaryCategoryCode || raw['Primary Category'] || '').trim().toUpperCase();
      const subcategoryCode = String(raw.subcategoryCode || raw['Subcategory'] || '').trim().toUpperCase();
      const subSubcategoryCode = String(raw.subSubcategoryCode || raw['Sub-subcategory'] || '').trim().toUpperCase();
      const leafId = String(raw.primaryLeafId || raw['Primary Leaf ID'] || subSubcategoryCode || subcategoryCode || '').trim().toUpperCase();

      if (!sku) errors.push('Missing required SKU');
      else if (seenSkus.has(sku)) errors.push(`Duplicate SKU in batch: ${sku}`);
      else seenSkus.add(sku);

      if (!name) errors.push('Missing required Product Name');
      if (barcode) {
        if (seenBarcodes.has(barcode)) errors.push(`Duplicate Barcode in batch: ${barcode}`);
        else seenBarcodes.add(barcode);
      }
      if (leafId && !catSet.has(leafId) && !['DOGS', 'CATS'].includes(primaryCategoryCode)) {
        errors.push(`Unrecognized taxonomy code: ${leafId}`);
      }

      const isTruthy = (v: any) => v === true || ['yes', 'true', '1'].includes(String(v ?? '').trim().toLowerCase());
      const isFalsy = (v: any) => v === false || ['no', 'false', '0'].includes(String(v ?? '').trim().toLowerCase());
      const websiteVisible = isTruthy(raw.websiteVisible ?? raw['Website Visible']);
      const productVerified = isTruthy(raw.productVerified ?? raw['Product Verified']);
      if (websiteVisible && !productVerified) {
        errors.push('Website Visible = Yes requires Product Verified = Yes');
      }

      if (errors.length) {
        rejects.push({ rowNumber: idx + 1, sku: sku || undefined, errors });
      } else {
        const mrpNum = Number(raw.mrp ?? raw['MRP (INR)'] ?? raw.sellingPrice ?? 0);
        const posNum = Number(raw.posPrice ?? raw['POS Price (INR)'] ?? (mrpNum || raw.sellingPrice || 0));
        const webNum = Number(raw.websitePrice ?? raw['Website Price (INR)'] ?? raw.salePrice ?? (mrpNum || raw.sellingPrice || 0));
        valid.push({
          sku,
          parentProductId: String(raw.parentProductId || raw['Parent Product ID'] || sku).trim(),
          barcode: barcode || null,
          name,
          brandName: String(raw.brandName || raw['Brand'] || '').trim() || undefined,
          primaryCategoryCode: primaryCategoryCode === 'DOGS' ? 'DOG' : primaryCategoryCode === 'CATS' ? 'CAT' : primaryCategoryCode || undefined,
          subcategoryCode: subcategoryCode || undefined,
          subSubcategoryCode: subSubcategoryCode || undefined,
          primaryLeafId: leafId || undefined,
          applicableSpeciesTags: raw.applicableSpeciesTags || raw['Applicable Species Tags'],
          lifeStage: raw.lifeStage || raw['Life Stage'],
          breedSize: raw.breedSize || raw['Breed Size'],
          foodFormat: raw.foodFormat || raw['Food Format'],
          healthConditionTags: raw.healthConditionTags || raw['Health Condition Tags'],
          packSizeValue: raw.packSizeValue ?? raw['Pack Size'],
          packUnit: raw.packUnit || raw['Pack Unit'],
          purchasePrice: Number(raw.purchasePrice ?? raw['Purchase Price (INR)'] ?? 0),
          mrp: mrpNum,
          posPrice: posNum,
          websitePrice: webNum,
          openingStock: Math.max(0, Number(raw.openingStock ?? raw.stockOnHand ?? raw['Opening Stock'] ?? raw['Stock On Hand'] ?? 0) || 0),
          hsnCode: raw.hsnCode || raw['HSN Code'],
          gstRate: raw.gstRate ?? raw['GST Rate'],
          prescriptionCheck: raw.prescriptionCheck || raw['Prescription Check'] || 'Not Required',
          description: raw.description || raw['Description'],
          imageUrl: raw.imageUrl || raw['Image URL / File Ref'],
          productVerified,
          websiteVisible,
          posVisible: !isFalsy(raw.posVisible ?? raw['POS Visible']),
          activeStatus: !isFalsy(raw.activeStatus ?? raw['Active Status']),
          isExpiryTracked: !isFalsy(raw.isExpiryTracked ?? raw['Expiry Tracking']),
          reorderPoint: Number(raw.reorderPoint ?? raw['Reorder Point'] ?? 5),
        });
      }
    });

    return {
      totalRows: body.rows.length,
      validCount: valid.length,
      rejectCount: rejects.length,
      valid,
      rejects,
    };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('import/csv')
  async bulkImportCsv(@Req() req: any, @Body() body: { rows: Array<Record<string, any>> }) {
    const preview = await this.previewImport(body);
    let imported = 0;

    await this.db.transaction(async (tx) => {
      for (const r of preview.valid) {
        const slug = `${String(r.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${String(r.sku).toLowerCase()}`;
        const speciesTags = normalizeSpecies(toTextArray(r.applicableSpeciesTags), r.primaryCategoryCode === 'CAT' ? 'cat' : 'dog');
        const healthTags = toTextArray(r.healthConditionTags);
        const images = r.imageUrl ? [String(r.imageUrl).trim()] : [];
        const canPublishWeb = r.activeStatus && r.websiteVisible && r.productVerified && r.websitePrice > 0 && images.length > 0;

        let brandId: string | null = null;
        if (r.brandName) {
          const bSlug = String(r.brandName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
          const bRes = await tx.query<{ id: string }>(
            `INSERT INTO brands (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
            [String(r.brandName).trim(), bSlug],
          );
          brandId = bRes.rows[0]?.id || null;
        }

        let categoryId: string | null = null;
        if (r.primaryLeafId) {
          const cRes = await tx.query<{ id: string }>(`SELECT id FROM categories WHERE code = $1 LIMIT 1`, [r.primaryLeafId]);
          categoryId = cRes.rows[0]?.id || null;
        }

        const pRes = await tx.query<{ id: string }>(
          `INSERT INTO products (
            sku, parent_product_id, barcode, name, slug, brand_id, category_id, pet_type,
            primary_category_code, subcategory_code, sub_subcategory_code, primary_leaf_id,
            applicable_species_tags, life_stage, breed_size, food_format, health_condition_tags,
            pack_size_value, pack_unit, pack_size, short_description, description, images,
            purchase_price, selling_price, sale_price, mrp, pos_price, website_price,
            hsn_code, gst_rate, prescription_check, product_verified, website_visible, pos_visible, active_status,
            is_expiry_tracked, reorder_level, status
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,
            $9,$10,$11,$12,
            $13,$14,$15,$16,$17,
            $18,$19,$20,$21,$22,$23,
            $24,$25,$26,$27,$28,$29,
            $30,$31,$32,$33,$34,$35,$36,
            $37,$38,$39
          )
          ON CONFLICT (sku) DO UPDATE SET
            name = EXCLUDED.name,
            brand_id = COALESCE(EXCLUDED.brand_id, products.brand_id),
            category_id = COALESCE(EXCLUDED.category_id, products.category_id),
            mrp = EXCLUDED.mrp,
            pos_price = EXCLUDED.pos_price,
            website_price = EXCLUDED.website_price,
            selling_price = EXCLUDED.selling_price,
            sale_price = EXCLUDED.sale_price,
            primary_leaf_id = COALESCE(EXCLUDED.primary_leaf_id, products.primary_leaf_id),
            hsn_code = COALESCE(EXCLUDED.hsn_code, products.hsn_code),
            gst_rate = COALESCE(EXCLUDED.gst_rate, products.gst_rate),
            product_verified = EXCLUDED.product_verified,
            website_visible = EXCLUDED.website_visible,
            pos_visible = EXCLUDED.pos_visible,
            active_status = EXCLUDED.active_status,
            status = EXCLUDED.status,
            updated_at = NOW()
          RETURNING id`,
          [
            r.sku,
            r.parentProductId,
            r.barcode,
            r.name,
            slug,
            brandId,
            categoryId,
            r.primaryCategoryCode === 'CAT' ? 'cat' : 'dog',
            r.primaryCategoryCode || null,
            r.subcategoryCode || null,
            r.subSubcategoryCode || null,
            r.primaryLeafId || null,
            speciesTags,
            r.lifeStage || null,
            r.breedSize || null,
            r.foodFormat || null,
            healthTags,
            r.packSizeValue ? Number(r.packSizeValue) : null,
            r.packUnit || null,
            r.packSizeValue && r.packUnit ? `${r.packSizeValue} ${r.packUnit}` : 'Standard',
            r.description || r.name,
            r.description || r.name,
            JSON.stringify(images),
            r.purchasePrice,
            r.mrp,
            r.websitePrice < r.mrp ? r.websitePrice : null,
            r.mrp,
            r.posPrice,
            r.websitePrice,
            r.hsnCode || null,
            r.gstRate !== undefined && r.gstRate !== '' ? Number(r.gstRate) : null,
            r.prescriptionCheck,
            r.productVerified,
            canPublishWeb,
            r.posVisible,
            r.activeStatus,
            r.isExpiryTracked,
            r.reorderPoint,
            r.activeStatus ? (canPublishWeb ? 'active' : 'draft') : 'archived',
          ],
        );

        const varRes = await tx.query<{ id: string }>(
          `INSERT INTO product_variants (
            product_id, parent_product_id, sku, barcode, variant_name,
            pack_size_value, pack_unit, purchase_price, selling_price, sale_price,
            mrp, pos_price, website_price, hsn_code, gst_rate, prescription_check,
            product_verified, website_visible, pos_visible,
            stock_on_hand, reorder_level, is_default, is_active
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,TRUE,$22)
          ON CONFLICT (sku) DO UPDATE SET
            mrp = EXCLUDED.mrp, pos_price = EXCLUDED.pos_price, website_price = EXCLUDED.website_price,
            selling_price = EXCLUDED.selling_price, sale_price = EXCLUDED.sale_price,
            hsn_code = COALESCE(EXCLUDED.hsn_code, product_variants.hsn_code),
            gst_rate = COALESCE(EXCLUDED.gst_rate, product_variants.gst_rate),
            product_verified = EXCLUDED.product_verified, website_visible = EXCLUDED.website_visible,
            pos_visible = EXCLUDED.pos_visible,
            stock_on_hand = CASE WHEN EXCLUDED.stock_on_hand > 0 THEN EXCLUDED.stock_on_hand ELSE product_variants.stock_on_hand END,
            is_active = EXCLUDED.is_active
          RETURNING id`,
          [
            pRes.rows[0].id,
            r.parentProductId,
            r.sku,
            r.barcode,
            r.packSizeValue && r.packUnit ? `${r.packSizeValue} ${r.packUnit}` : 'Standard',
            r.packSizeValue ? Number(r.packSizeValue) : null,
            r.packUnit || null,
            r.purchasePrice,
            r.mrp,
            r.websitePrice < r.mrp ? r.websitePrice : null,
            r.mrp,
            r.posPrice,
            r.websitePrice,
            r.hsnCode || null,
            r.gstRate !== undefined && r.gstRate !== '' ? Number(r.gstRate) : null,
            r.prescriptionCheck,
            r.productVerified,
            canPublishWeb,
            r.posVisible,
            r.openingStock || 0,
            r.reorderPoint,
            r.activeStatus,
          ],
        );

        if ((r.openingStock || 0) > 0 && varRes.rows[0]?.id) {
          await tx.query(
            `INSERT INTO inventory_batches (variant_id, batch_number, expiry_date, initial_qty, available_qty, purchase_price, status)
             VALUES ($1, $2, NULL, $3, $3, $4, 'active')
             ON CONFLICT (variant_id, batch_number) DO UPDATE SET available_qty = EXCLUDED.available_qty, initial_qty = EXCLUDED.initial_qty, status = 'active'`,
            [varRes.rows[0].id, `CSV-${r.sku}`, r.openingStock, r.purchasePrice || 0],
          );
        }
        imported++;
      }

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'bulk_csv_import','catalog','csv',$3)`,
        [req.user.sub, req.user.roles[0], JSON.stringify({ imported, rejected: preview.rejectCount })],
      );
    });

    this.realtime.emit('stock_update', { action: 'bulk_csv_import', imported });
    return { imported, rejected: preview.rejectCount, rejects: preview.rejects };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'accountant')
  @Get('export/csv')
  @Header('Content-Type', 'text/csv')
  async exportCsv() {
    const { rows } = await this.db.query(
      `SELECT p.sku, p.parent_product_id, p.barcode, p.name, b.name AS brand,
              p.primary_category_code, p.subcategory_code, p.sub_subcategory_code, p.primary_leaf_id,
              array_to_string(p.applicable_species_tags, ';') AS species_tags,
              p.life_stage, p.breed_size, p.food_format,
              array_to_string(p.health_condition_tags, ';') AS health_conditions,
              v.sku AS variant_sku, v.variant_name, v.purchase_price,
              COALESCE(v.mrp, v.selling_price) AS mrp,
              COALESCE(v.pos_price, v.selling_price) AS pos_price,
              COALESCE(v.website_price, v.selling_price) AS website_price,
              p.hsn_code, p.gst_rate, p.prescription_check,
              p.product_verified, p.website_visible, p.pos_visible, p.active_status,
              v.stock_on_hand
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN product_variants v ON v.product_id = p.id
       ORDER BY p.name ASC`,
    );
    const header =
      'SKU,Parent Product ID,Barcode / GTIN,Product Name,Brand,Primary Category,Subcategory,Sub-subcategory,Primary Leaf ID,Applicable Species Tags,Life Stage,Breed Size,Food Format,Health Condition Tags,Variant SKU,Variant Name,Purchase Price (INR),MRP (INR),POS Price (INR),Website Price (INR),HSN Code,GST Rate,Prescription Check,Product Verified,Website Visible,POS Visible,Active Status,Stock On Hand';
    const lines = rows.map((r) =>
      [
        r.sku,
        r.parent_product_id || r.sku,
        r.barcode || '',
        `"${String(r.name).replace(/"/g, '""')}"`,
        r.brand || '',
        r.primary_category_code || '',
        r.subcategory_code || '',
        r.sub_subcategory_code || '',
        r.primary_leaf_id || '',
        r.species_tags || '',
        r.life_stage || '',
        r.breed_size || '',
        r.food_format || '',
        r.health_conditions || '',
        r.variant_sku || '',
        `"${String(r.variant_name || '').replace(/"/g, '""')}"`,
        r.purchase_price ?? 0,
        r.mrp ?? 0,
        r.pos_price ?? 0,
        r.website_price ?? 0,
        r.hsn_code || '',
        r.gst_rate ?? '',
        r.prescription_check || '',
        r.product_verified ? 'Yes' : 'No',
        r.website_visible ? 'Yes' : 'No',
        r.pos_visible ? 'Yes' : 'No',
        r.active_status ? 'Yes' : 'No',
        r.stock_on_hand ?? 0,
      ].join(','),
    );
    return [header, ...lines].join('\n');
  }
}
