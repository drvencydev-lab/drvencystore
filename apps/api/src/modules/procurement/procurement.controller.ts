import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@ApiTags('Suppliers & Procurement')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('api/v1/procurement')
export class ProcurementController {
  constructor(private readonly db: DatabaseService) {}

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager', 'accountant')
  @Get('suppliers')
  async listSuppliers() {
    const { rows } = await this.db.query(`SELECT * FROM suppliers ORDER BY name ASC`);
    return { suppliers: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager')
  @Post('suppliers')
  async createSupplier(@Body() body: any) {
    const { rows } = await this.db.query(
      `INSERT INTO suppliers (name, company_name, contact_person, phone, email, address, tax_id, payment_terms)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [body.name, body.companyName || body.name, body.contactPerson || null, body.phone, body.email || null, body.address || null, body.taxId || null, body.paymentTerms || 'Net 30'],
    );
    return { supplier: rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'accountant')
  @Get('purchase-orders')
  async listPOs() {
    const { rows } = await this.db.query(
      `SELECT po.*, s.name AS supplier_name, s.company_name, s.phone AS supplier_phone, s.address AS supplier_address
       FROM purchase_orders po JOIN suppliers s ON s.id = po.supplier_id
       ORDER BY po.created_at DESC LIMIT 50`,
    );
    return { purchaseOrders: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'accountant')
  @Get('purchase-orders/:id')
  async getPO(@Param('id') id: string) {
    const [poRes, itemsRes, storeRes] = await Promise.all([
      this.db.query(
        `SELECT po.*, s.name AS supplier_name, s.company_name, s.phone AS supplier_phone, s.email AS supplier_email, s.address AS supplier_address
         FROM purchase_orders po JOIN suppliers s ON s.id = po.supplier_id WHERE po.id = $1`,
        [id],
      ),
      this.db.query(
        `SELECT poi.*, v.sku, v.variant_name, p.name AS product_name
         FROM purchase_order_items poi
         JOIN product_variants v ON v.id = poi.variant_id
         JOIN products p ON p.id = v.product_id
         WHERE poi.po_id = $1`,
        [id],
      ),
      this.db.query(`SELECT * FROM store_settings LIMIT 1`),
    ]);
    return { purchaseOrder: poRes.rows[0], items: itemsRes.rows, store: storeRes.rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager')
  @Post('purchase-orders')
  async createPO(
    @Req() req: any,
    @Body() body: { supplierId: string; expectedDate?: string; notes?: string; items: Array<{ variantId: string; orderedQty: number; unitCost: number }> },
  ) {
    if (!body.supplierId || !body.items?.length) throw new BadRequestException('supplierId and items required');
    return this.db.transaction(async (tx) => {
      const poNum = `PO-${Date.now().toString().slice(-6)}`;
      const subtotal = body.items.reduce((s, i) => s + Number(i.orderedQty) * Number(i.unitCost), 0);
      const poRes = await tx.query(
        `INSERT INTO purchase_orders (po_number, supplier_id, status, expected_date, subtotal, total_amount, notes, created_by)
         VALUES ($1,$2,'ordered',$3,$4,$4,$5,$6) RETURNING *`,
        [poNum, body.supplierId, body.expectedDate || null, subtotal, body.notes || null, req.user.sub],
      );
      for (const item of body.items) {
        await tx.query(
          `INSERT INTO purchase_order_items (po_id, variant_id, ordered_qty, unit_cost) VALUES ($1,$2,$3,$4)`,
          [poRes.rows[0].id, item.variantId, Number(item.orderedQty), Number(item.unitCost)],
        );
      }
      return { purchaseOrder: poRes.rows[0] };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager')
  @Get('grns')
  async listGrns() {
    const { rows } = await this.db.query(
      `SELECT g.*, s.name AS supplier_name
       FROM goods_received_notes g JOIN suppliers s ON s.id = g.supplier_id
       ORDER BY g.received_at DESC LIMIT 50`,
    );
    return { grns: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager')
  @Post('grns')
  async receiveGrn(
    @Req() req: any,
    @Body()
    body: {
      poId?: string;
      supplierId: string;
      supplierInvoiceNo?: string;
      items: Array<{ variantId: string; batchNumber: string; manufacturingDate?: string; expiryDate?: string; receivedQty: number; unitCost: number }>;
    },
  ) {
    if (!body.supplierId || !body.items?.length) throw new BadRequestException('supplierId and items required');
    return this.db.transaction(async (tx) => {
      const grnNumber = `GRN-${Date.now().toString().slice(-6)}`;
      const total = body.items.reduce((s, i) => s + Number(i.receivedQty) * Number(i.unitCost), 0);
      const gRes = await tx.query(
        `INSERT INTO goods_received_notes (grn_number, po_id, supplier_id, supplier_invoice_no, total_amount, received_by)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [grnNumber, body.poId || null, body.supplierId, body.supplierInvoiceNo || null, total, req.user.sub],
      );

      for (const item of body.items) {
        const qty = Number(item.receivedQty);
        const cost = Number(item.unitCost);
        await tx.query(
          `INSERT INTO grn_items (grn_id, variant_id, batch_number, manufacturing_date, expiry_date, received_qty, unit_cost)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [gRes.rows[0].id, item.variantId, item.batchNumber, item.manufacturingDate || null, item.expiryDate || null, qty, cost],
        );
        await tx.query(
          `INSERT INTO inventory_batches (variant_id, batch_number, manufacturing_date, expiry_date, supplier_id, purchase_price, initial_qty, available_qty)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$7)
           ON CONFLICT (variant_id, batch_number) DO UPDATE SET available_qty = inventory_batches.available_qty + EXCLUDED.available_qty, status = 'active'`,
          [item.variantId, item.batchNumber, item.manufacturingDate || null, item.expiryDate || null, body.supplierId, cost, qty],
        );
        const vRes = await tx.query<{ stock_on_hand: number }>(
          `UPDATE product_variants SET stock_on_hand = stock_on_hand + $2, purchase_price = $3 WHERE id = $1 RETURNING stock_on_hand`,
          [item.variantId, qty, cost],
        );
        await tx.query(
          `INSERT INTO stock_movements (variant_id, movement_type, quantity_delta, balance_after, unit_cost, reference_type, reference_id, actor_id)
           VALUES ($1,'purchase_grn',$2,$3,$4,'grn',$5,$6)`,
          [item.variantId, qty, vRes.rows[0].stock_on_hand, cost, grnNumber, req.user.sub],
        );
      }

      if (body.poId) {
        await tx.query(`UPDATE purchase_orders SET status = 'received' WHERE id = $1`, [body.poId]);
      }
      await tx.query(`UPDATE suppliers SET outstanding_balance = outstanding_balance + $2 WHERE id = $1`, [body.supplierId, total]);

      return { grn: gRes.rows[0] };
    });
  }

  @Roles('super_admin', 'business_owner', 'purchase_manager', 'accountant')
  @Post('suppliers/:id/payment')
  async recordSupplierPayment(@Param('id') supplierId: string, @Body() body: { amount: number }) {
    const amt = Number(body.amount);
    if (!amt || amt <= 0) throw new BadRequestException('Positive payment amount required');
    const { rows } = await this.db.query(
      `UPDATE suppliers SET outstanding_balance = GREATEST(0, outstanding_balance - $2) WHERE id = $1 RETURNING *`,
      [supplierId, amt],
    );
    return { supplier: rows[0] };
  }
}
