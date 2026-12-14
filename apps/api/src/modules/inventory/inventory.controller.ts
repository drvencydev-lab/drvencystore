import {
  BadRequestException,
  Body,
  Controller,
  Get,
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
  @Get('summary')
  async summary() {
    const [valuation, lowStock, expiring30, expiring60, expiring90, expired] = await Promise.all([
      this.db.query(`
        SELECT COALESCE(SUM(stock_on_hand),0)::int AS total_units,
               COALESCE(SUM(stock_on_hand * purchase_price),0)::numeric(14,2) AS cost_valuation,
               COALESCE(SUM(stock_on_hand * COALESCE(sale_price, selling_price)),0)::numeric(14,2) AS retail_valuation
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
  async listBatches(@Query('expiringDays') expiringDays?: string) {
    const params: any[] = [];
    let where = `WHERE b.available_qty > 0`;
    if (expiringDays) {
      params.push(Number(expiringDays));
      where += ` AND b.expiry_date IS NOT NULL AND b.expiry_date <= CURRENT_DATE + ($1 || ' days')::INTERVAL`;
    }
    const { rows } = await this.db.query(
      `SELECT b.*, v.sku, v.variant_name, p.name AS product_name,
              (b.expiry_date < CURRENT_DATE) AS is_expired
       FROM inventory_batches b
       JOIN product_variants v ON v.id = b.variant_id
       JOIN products p ON p.id = v.product_id
       ${where}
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

  @Roles('super_admin', 'business_owner', 'store_manager', 'inventory_manager')
  @Post('adjust')
  async adjustStock(
    @Req() req: any,
    @Body() body: { variantId: string; delta: number; movementType: string; batchNumber?: string; expiryDate?: string; notes?: string },
  ) {
    if (!body?.variantId || !body?.delta) throw new BadRequestException('variantId and non-zero delta required');
    const allowed = ['adjustment_in', 'adjustment_out', 'damage_writeoff', 'expiry_writeoff', 'transfer_in', 'transfer_out'];
    if (!allowed.includes(body.movementType)) throw new BadRequestException('Invalid movementType');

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
          `INSERT INTO inventory_batches (variant_id, batch_number, expiry_date, initial_qty, available_qty)
           VALUES ($1,$2,$3,$4,$4)
           ON CONFLICT (variant_id, batch_number) DO UPDATE SET available_qty = inventory_batches.available_qty + EXCLUDED.available_qty, status = 'active'`,
          [body.variantId, body.batchNumber, body.expiryDate || null, Number(body.delta)],
        );
      }

      const mRes = await tx.query(
        `INSERT INTO stock_movements (variant_id, movement_type, quantity_delta, balance_after, reference_type, notes, actor_id)
         VALUES ($1,$2,$3,$4,'manual_adjustment',$5,$6) RETURNING *`,
        [body.variantId, body.movementType, Number(body.delta), newBalance, body.notes || '', req.user.sub],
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
