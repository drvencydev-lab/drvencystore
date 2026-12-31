import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { RealtimeService } from '../../common/realtime.module';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Inventory & FEFO Batches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/inventory')
export class InventoryController {
  constructor(
    private readonly db: DatabaseService,
    private readonly realtime: RealtimeService,
  ) {}

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'purchase_manager', 'accountant')
  @Get('locations')
  async listLocations() {
    const { rows } = await this.db.query(`SELECT * FROM locations WHERE is_active = TRUE ORDER BY is_default DESC, code ASC`);
    return { locations: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'purchase_manager', 'accountant')
  @Get('summary')
  async summary() {
    const [valuation, lowStock, expiring30, expiring60, expiring90, expired] = await Promise.all([
      this.db.query(`
        SELECT COALESCE(SUM(stock_on_hand),0)::int AS total_units,
               COALESCE(SUM(stock_on_hand * purchase_price),0)::numeric(14,2) AS cost_valuation,
               COALESCE(SUM(stock_on_hand * COALESCE(website_price, sale_price, selling_price)),0)::numeric(14,2) AS retail_valuation
        FROM product_variants WHERE is_active = TRUE
      `),
      this.db.query(`
        SELECT v.id, v.sku, v.variant_name, v.stock_on_hand, v.stock_reserved, v.reorder_level, p.name AS product_name
        FROM product_variants v JOIN products p ON p.id = v.product_id
        WHERE v.is_active = TRUE AND (v.stock_on_hand - v.stock_reserved) <= v.reorder_level
        ORDER BY (v.stock_on_hand - v.stock_reserved) ASC
      `),
      this.db.query(`SELECT COUNT(*)::int AS count FROM inventory_batches WHERE status='active' AND available_qty > 0 AND expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 30`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM inventory_batches WHERE status='active' AND available_qty > 0 AND expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 60`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM inventory_batches WHERE status='active' AND available_qty > 0 AND expiry_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 90`),
      this.db.query(`SELECT COUNT(*)::int AS count FROM inventory_batches WHERE status='active' AND available_qty > 0 AND expiry_date < CURRENT_DATE`),
    ]);
    return {
      valuation: valuation.rows[0],
      lowStock: lowStock.rows,
      expiryAlerts: {
        expired: expired.rows[0]?.count || 0,
        within30Days: expiring30.rows[0]?.count || 0,
        within60Days: expiring60.rows[0]?.count || 0,
        within90Days: expiring90.rows[0]?.count || 0,
      },
    };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'purchase_manager')
  @Get('batches')
  async listBatches(@Query('expiringDays') expiringDays?: string, @Query('locationCode') locationCode?: string) {
    const params: any[] = [];
    const conds: string[] = [`b.available_qty > 0`];
    if (expiringDays) {
      params.push(Number(expiringDays));
      conds.push(`b.expiry_date IS NOT NULL AND b.expiry_date <= CURRENT_DATE + ($${params.length} || ' days')::INTERVAL`);
    }
    if (locationCode) {
      params.push(locationCode);
      conds.push(`b.location_code = $${params.length}`);
    }
    const { rows } = await this.db.query(
      `SELECT b.*, v.sku, v.variant_name, p.name AS product_name,
              (b.expiry_date < CURRENT_DATE) AS is_expired
       FROM inventory_batches b
       JOIN product_variants v ON v.id = b.variant_id
       JOIN products p ON p.id = v.product_id
       WHERE ${conds.join(' AND ')}
       ORDER BY b.expiry_date ASC NULLS LAST`,
      params,
    );
    return { batches: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Get('movements')
  async listMovements(@Query('limit') limit = '50') {
    const { rows } = await this.db.query(
      `SELECT m.*, v.sku, v.variant_name, p.name AS product_name, u.full_name AS actor_name
       FROM stock_movements m
       JOIN product_variants v ON v.id = m.variant_id
       JOIN products p ON p.id = v.product_id
       LEFT JOIN users u ON u.id = m.actor_id
       ORDER BY m.created_at DESC
       LIMIT $1`,
      [Math.min(200, Number(limit) || 50)],
    );
    return { movements: rows };
  }

  // One-Time Opening Stock Cutover (Sheet 11: Opening stock)
  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Get('opening-stock')
  async listOpeningStock() {
    const { rows } = await this.db.query(
      `SELECT o.*, p.name AS product_name, v.variant_name
       FROM opening_stock_entries o
       JOIN product_variants v ON v.id = o.variant_id
       JOIN products p ON p.id = v.product_id
       ORDER BY o.created_at DESC LIMIT 200`,
    );
    return { entries: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('opening-stock')
  async recordOpeningStock(
    @Req() req: any,
    @Body()
    body: {
      variantId?: string;
      sku?: string;
      locationCode?: string;
      batchNumber: string;
      expiryDate?: string;
      openingQty: number;
      reservedQty?: number;
      unitCost?: number;
      asOfDate?: string;
    },
  ) {
    if ((!body?.variantId && !body?.sku) || !body?.batchNumber) {
      throw new BadRequestException('sku (or variantId) and batchNumber are required');
    }
    const openingQty = Number(body.openingQty);
    const reservedQty = Number(body.reservedQty || 0);
    if (openingQty <= 0) throw new BadRequestException('openingQty must be > 0');
    if (reservedQty < 0 || reservedQty > openingQty) {
      throw new BadRequestException('reservedQty must be between 0 and openingQty');
    }

    // Do not import expired items as available stock (Entry field guide Row 97)
    if (body.expiryDate) {
      const today = new Date().toISOString().slice(0, 10);
      if (body.expiryDate < today) {
        throw new BadRequestException(`Cannot import expired batch (${body.expiryDate}) as available opening stock`);
      }
    }

    const locationCode = (body.locationCode || 'STORE-01').trim().toUpperCase();
    const batchNumber = body.batchNumber.trim();
    const unitCost = Number(body.unitCost || 0);
    const asOfDate = body.asOfDate || new Date().toISOString().slice(0, 10);

    return this.db.transaction(async (tx) => {
      const vRes = body.variantId
        ? await tx.query<{ id: string; sku: string; stock_on_hand: number }>(
            `SELECT id, sku, stock_on_hand FROM product_variants WHERE id = $1 FOR UPDATE`,
            [body.variantId],
          )
        : await tx.query<{ id: string; sku: string; stock_on_hand: number }>(
            `SELECT id, sku, stock_on_hand FROM product_variants WHERE sku = $1 FOR UPDATE`,
            [body.sku!.trim()],
          );
      const variant = vRes.rows[0];
      if (!variant) throw new NotFoundException(`SKU/variant not found`);

      // Prevent repeat opening stock posting for same (sku, location, batch)
      const dup = await tx.query(
        `SELECT id FROM opening_stock_entries WHERE sku = $1 AND location_code = $2 AND batch_number = $3`,
        [variant.sku, locationCode, batchNumber],
      );
      if (dup.rows[0]) {
        throw new BadRequestException(`Opening stock already recorded for ${variant.sku} / ${locationCode} / ${batchNumber}`);
      }

      const entryRes = await tx.query(
        `INSERT INTO opening_stock_entries (variant_id, sku, location_code, batch_number, expiry_date, opening_qty, reserved_qty, unit_cost, as_of_date, actor_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [variant.id, variant.sku, locationCode, batchNumber, body.expiryDate || null, openingQty, reservedQty, unitCost, asOfDate, req.user.sub],
      );

      await tx.query(
        `INSERT INTO inventory_batches (variant_id, batch_number, location_code, expiry_date, purchase_price, landed_unit_cost, initial_qty, available_qty)
         VALUES ($1,$2,$3,$4,$5,$5,$6,$6)
         ON CONFLICT (variant_id, batch_number) DO UPDATE SET
           available_qty = inventory_batches.available_qty + EXCLUDED.available_qty,
           status = 'active'`,
        [variant.id, batchNumber, locationCode, body.expiryDate || null, unitCost, openingQty],
      );

      const newBalance = variant.stock_on_hand + openingQty;
      await tx.query(
        `UPDATE product_variants SET stock_on_hand = $2, stock_reserved = stock_reserved + $3 WHERE id = $1`,
        [variant.id, newBalance, reservedQty],
      );

      await tx.query(
        `INSERT INTO stock_movements (variant_id, location_code, movement_type, quantity_delta, balance_after, unit_cost, reference_type, reference_id, notes, actor_id)
         VALUES ($1,$2,'opening_stock',$3,$4,$5,'opening_stock',$6,$7,$8)`,
        [variant.id, locationCode, openingQty, newBalance, unitCost, batchNumber, `Opening stock cutover as of ${asOfDate}`, req.user.sub],
      );

      this.realtime.emit('stock_update', { variantId: variant.id, delta: openingQty, balanceAfter: newBalance });
      return { entry: entryRes.rows[0], balanceAfter: newBalance };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('adjust')
  async adjustStock(
    @Req() req: any,
    @Body()
    body: {
      variantId: string;
      delta: number;
      movementType: string;
      locationCode?: string;
      shelfBin?: string;
      batchNumber?: string;
      expiryDate?: string;
      notes?: string;
    },
  ) {
    if (!body?.variantId || !body?.delta) throw new BadRequestException('variantId and non-zero delta required');
    const allowed = [
      'adjustment_in',
      'adjustment_out',
      'damage_writeoff',
      'expiry_writeoff',
      'transfer_in',
      'transfer_out',
      'quarantine',
      'reversal',
    ];
    if (!allowed.includes(body.movementType)) throw new BadRequestException('Invalid movementType');

    const loc = (body.locationCode || 'STORE-01').trim().toUpperCase();

    return this.db.transaction(async (tx) => {
      const vRes = await tx.query<{ stock_on_hand: number }>(
        `SELECT stock_on_hand FROM product_variants WHERE id = $1 FOR UPDATE`,
        [body.variantId],
      );
      if (!vRes.rows[0]) throw new BadRequestException('Variant not found');
      const newBalance = vRes.rows[0].stock_on_hand + Number(body.delta);
      if (newBalance < 0) throw new BadRequestException('Insufficient stock for negative adjustment');

      await tx.query(`UPDATE product_variants SET stock_on_hand = $2 WHERE id = $1`, [body.variantId, newBalance]);

      if (body.delta > 0 && body.batchNumber) {
        await tx.query(
          `INSERT INTO inventory_batches (variant_id, batch_number, location_code, shelf_bin, expiry_date, initial_qty, available_qty)
           VALUES ($1,$2,$3,$4,$5,$6,$6)
           ON CONFLICT (variant_id, batch_number) DO UPDATE SET available_qty = inventory_batches.available_qty + EXCLUDED.available_qty, status = 'active'`,
          [body.variantId, body.batchNumber, loc, body.shelfBin || null, body.expiryDate || null, Number(body.delta)],
        );
      } else if (body.delta < 0 && body.batchNumber) {
        await tx.query(
          `UPDATE inventory_batches SET available_qty = GREATEST(0, available_qty + $3),
             status = CASE WHEN $4 = 'quarantine' THEN 'damaged' WHEN available_qty + $3 <= 0 THEN 'exhausted' ELSE status END
           WHERE variant_id = $1 AND batch_number = $2`,
          [body.variantId, body.batchNumber, Number(body.delta), body.movementType],
        );
      }

      const mRes = await tx.query(
        `INSERT INTO stock_movements (variant_id, location_code, shelf_bin, movement_type, quantity_delta, balance_after, reference_type, notes, actor_id)
         VALUES ($1,$2,$3,$4,$5,$6,'manual_adjustment',$7,$8) RETURNING *`,
        [body.variantId, loc, body.shelfBin || null, body.movementType, Number(body.delta), newBalance, body.notes || '', req.user.sub],
      );

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'stock_adjustment','variant',$3,$4)`,
        [req.user.sub, req.user.roles[0], body.variantId, JSON.stringify(body)],
      );

      this.realtime.emit('stock_update', { variantId: body.variantId, delta: body.delta, balanceAfter: newBalance });
      return { movement: mRes.rows[0], balanceAfter: newBalance };
    });
  }
}
