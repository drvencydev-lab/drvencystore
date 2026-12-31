import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService, DbClient } from '../../database/database.service';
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
    if (!body?.name || !body?.phone) throw new BadRequestException('Supplier name and phone are required');
    const code = body.supplierCode
      ? String(body.supplierCode).trim().toUpperCase()
      : `SUP-${Date.now().toString().slice(-5)}`;
    const { rows } = await this.db.query(
      `INSERT INTO suppliers (
         supplier_code, name, company_name, contact_person, phone, email, address,
         tax_id, payment_terms, lead_time_days, returns_near_expiry_policy, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        code,
        String(body.name).trim(),
        body.companyName || String(body.name).trim(),
        body.contactPerson || null,
        String(body.phone).trim(),
        body.email || null,
        body.address || null,
        body.taxId || body.gstin || null,
        body.paymentTerms || 'Net 30',
        body.leadTimeDays !== undefined && body.leadTimeDays !== '' ? Number(body.leadTimeDays) : 3,
        body.returnsNearExpiryPolicy || null,
        body.status === 'inactive' ? 'inactive' : 'active',
      ],
    );
    return { supplier: rows[0] };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager')
  @Patch('suppliers/:id')
  async updateSupplier(@Param('id') id: string, @Body() body: any) {
    const { rows } = await this.db.query(
      `UPDATE suppliers SET
         name = COALESCE($2, name),
         contact_person = COALESCE($3, contact_person),
         phone = COALESCE($4, phone),
         email = COALESCE($5, email),
         address = COALESCE($6, address),
         tax_id = COALESCE($7, tax_id),
         payment_terms = COALESCE($8, payment_terms),
         lead_time_days = COALESCE($9, lead_time_days),
         returns_near_expiry_policy = COALESCE($10, returns_near_expiry_policy),
         status = COALESCE($11, status)
       WHERE id = $1 RETURNING *`,
      [
        id,
        body.name ?? null,
        body.contactPerson ?? null,
        body.phone ?? null,
        body.email ?? null,
        body.address ?? null,
        body.taxId ?? body.gstin ?? null,
        body.paymentTerms ?? null,
        body.leadTimeDays !== undefined ? Number(body.leadTimeDays) : null,
        body.returnsNearExpiryPolicy ?? null,
        body.status ?? null,
      ],
    );
    if (!rows[0]) throw new NotFoundException('Supplier not found');
    return { supplier: rows[0] };
  }

  // Supplier SKU Links (Sheet 9: one SKU <-> multiple suppliers, at most one preferred active supplier)
  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager', 'accountant')
  @Get('supplier-skus')
  async listSupplierSkus(@Query('variantId') variantId?: string, @Query('supplierId') supplierId?: string) {
    const params: any[] = [];
    const conds: string[] = [];
    if (variantId) {
      params.push(variantId);
      conds.push(`sp.variant_id = $${params.length}`);
    }
    if (supplierId) {
      params.push(supplierId);
      conds.push(`sp.supplier_id = $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const { rows } = await this.db.query(
      `SELECT sp.*, s.supplier_code, s.name AS supplier_name, v.sku, v.variant_name, p.name AS product_name
       FROM supplier_products sp
       JOIN suppliers s ON s.id = sp.supplier_id
       JOIN product_variants v ON v.id = sp.variant_id
       JOIN products p ON p.id = v.product_id
       ${where}
       ORDER BY v.sku ASC, sp.is_preferred DESC, s.name ASC`,
      params,
    );
    return { links: rows };
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager')
  @Post('supplier-skus')
  async upsertSupplierSku(
    @Body()
    body: {
      supplierId: string;
      variantId?: string;
      sku?: string;
      supplierSku?: string;
      quotedUnitCost?: number;
      minimumOrderQty?: number;
      isPreferred?: boolean;
      quoteValidUntil?: string;
      isActive?: boolean;
    },
  ) {
    if (!body?.supplierId || (!body?.variantId && !body?.sku)) {
      throw new BadRequestException('supplierId and variantId (or sku) are required');
    }
    return this.db.transaction(async (tx) => {
      let variantId = body.variantId;
      if (!variantId && body.sku) {
        const vRes = await tx.query<{ id: string }>(`SELECT id FROM product_variants WHERE sku = $1 LIMIT 1`, [body.sku.trim()]);
        if (!vRes.rows[0]) throw new NotFoundException(`Variant SKU not found: ${body.sku}`);
        variantId = vRes.rows[0].id;
      }

      const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;
      const isPreferred = Boolean(body.isPreferred) && isActive;

      // Enforce at most one preferred active supplier per SKU
      if (isPreferred) {
        await tx.query(
          `UPDATE supplier_products SET is_preferred = FALSE, updated_at = NOW()
           WHERE variant_id = $1 AND supplier_id <> $2 AND is_preferred = TRUE`,
          [variantId, body.supplierId],
        );
      }

      const { rows } = await tx.query(
        `INSERT INTO supplier_products (
           supplier_id, variant_id, supplier_sku, last_purchase_price, quoted_unit_cost,
           minimum_order_qty, is_preferred, quote_valid_until, is_active, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
         ON CONFLICT (supplier_id, variant_id) DO UPDATE SET
           supplier_sku = COALESCE(EXCLUDED.supplier_sku, supplier_products.supplier_sku),
           quoted_unit_cost = COALESCE(EXCLUDED.quoted_unit_cost, supplier_products.quoted_unit_cost),
           minimum_order_qty = EXCLUDED.minimum_order_qty,
           is_preferred = EXCLUDED.is_preferred,
           quote_valid_until = EXCLUDED.quote_valid_until,
           is_active = EXCLUDED.is_active,
           updated_at = NOW()
         RETURNING *`,
        [
          body.supplierId,
          variantId,
          body.supplierSku || null,
          Number(body.quotedUnitCost || 0),
          body.quotedUnitCost !== undefined && body.quotedUnitCost !== null ? Number(body.quotedUnitCost) : null,
          Number(body.minimumOrderQty || 1),
          isPreferred,
          body.quoteValidUntil || null,
          isActive,
        ],
      );
      return { link: rows[0] };
    });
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
      `SELECT g.*, s.name AS supplier_name, s.supplier_code,
              COALESCE(
                (SELECT json_agg(json_build_object(
                  'id', gi.id, 'line_no', gi.line_no, 'variant_id', gi.variant_id, 'sku', v.sku,
                  'product_name', p.name, 'location_code', gi.location_code, 'shelf_bin', gi.shelf_bin,
                  'batch_number', gi.batch_number, 'manufacturing_date', gi.manufacturing_date,
                  'expiry_date', gi.expiry_date, 'billed_qty', gi.billed_qty,
                  'free_qty_accepted', gi.free_qty_accepted, 'rejected_qty', gi.rejected_qty,
                  'accepted_stock_qty', COALESCE(NULLIF(gi.accepted_stock_qty, 0), gi.received_qty),
                  'invoice_unit_cost', COALESCE(gi.invoice_unit_cost, gi.unit_cost),
                  'tax_amount', gi.tax_amount, 'landed_unit_cost', COALESCE(gi.landed_unit_cost, gi.unit_cost),
                  'batch_mrp', gi.batch_mrp
                ) ORDER BY gi.line_no ASC)
                 FROM grn_items gi
                 JOIN product_variants v ON v.id = gi.variant_id
                 JOIN products p ON p.id = v.product_id
                 WHERE gi.grn_id = g.id),
                '[]'::json
              ) AS items
       FROM goods_received_notes g JOIN suppliers s ON s.id = g.supplier_id
       ORDER BY g.received_at DESC LIMIT 50`,
    );
    return { grns: rows };
  }

  private async postGrnItemsToStock(tx: DbClient, grn: any, items: any[], actorId: string) {
    for (const item of items) {
      const acceptedQty = Number(item.accepted_stock_qty || item.received_qty);
      const landedCost = Number(item.landed_unit_cost ?? item.unit_cost);
      const loc = item.location_code || 'STORE-01';

      if (acceptedQty > 0) {
        await tx.query(
          `INSERT INTO inventory_batches (
             variant_id, batch_number, location_code, shelf_bin, manufacturing_date, expiry_date,
             supplier_id, purchase_price, landed_unit_cost, batch_mrp, initial_qty, available_qty
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11)
           ON CONFLICT (variant_id, batch_number) DO UPDATE SET
             available_qty = inventory_batches.available_qty + EXCLUDED.available_qty,
             location_code = EXCLUDED.location_code,
             shelf_bin = COALESCE(EXCLUDED.shelf_bin, inventory_batches.shelf_bin),
             batch_mrp = COALESCE(EXCLUDED.batch_mrp, inventory_batches.batch_mrp),
             landed_unit_cost = EXCLUDED.landed_unit_cost,
             status = 'active'`,
          [
            item.variant_id,
            item.batch_number,
            loc,
            item.shelf_bin || null,
            item.manufacturing_date || null,
            item.expiry_date || null,
            grn.supplier_id,
            landedCost,
            landedCost,
            item.batch_mrp ?? null,
            acceptedQty,
          ],
        );

        const vRes = await tx.query<{ stock_on_hand: number }>(
          `UPDATE product_variants SET stock_on_hand = stock_on_hand + $2, purchase_price = $3 WHERE id = $1 RETURNING stock_on_hand`,
          [item.variant_id, acceptedQty, landedCost],
        );

        await tx.query(
          `INSERT INTO stock_movements (variant_id, location_code, shelf_bin, movement_type, quantity_delta, balance_after, unit_cost, reference_type, reference_id, actor_id)
           VALUES ($1,$2,$3,'purchase_grn',$4,$5,$6,'grn',$7,$8)`,
          [item.variant_id, loc, item.shelf_bin || null, acceptedQty, vRes.rows[0].stock_on_hand, landedCost, grn.grn_number, actorId],
        );
      }

      // Auto-propose / upsert Supplier SKU link on purchase receipt
      await tx.query(
        `INSERT INTO supplier_products (supplier_id, variant_id, last_purchase_price, quoted_unit_cost, is_active, updated_at)
         VALUES ($1,$2,$3,$3,TRUE,NOW())
         ON CONFLICT (supplier_id, variant_id) DO UPDATE SET
           last_purchase_price = EXCLUDED.last_purchase_price,
           updated_at = NOW()`,
        [grn.supplier_id, item.variant_id, landedCost],
      );
    }

    if (grn.po_id) {
      await tx.query(`UPDATE purchase_orders SET status = 'received' WHERE id = $1`, [grn.po_id]);
    }
    await tx.query(`UPDATE suppliers SET outstanding_balance = outstanding_balance + $2 WHERE id = $1`, [
      grn.supplier_id,
      Number(grn.total_amount || 0),
    ]);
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
      receiptDate?: string;
      invoiceDate?: string;
      status?: 'draft' | 'posted';
      notes?: string;
      items: Array<{
        lineNo?: number;
        variantId: string;
        locationCode?: string;
        shelfBin?: string;
        batchNumber: string;
        manufacturingDate?: string;
        expiryDate?: string;
        billedQty?: number;
        freeQtyAccepted?: number;
        rejectedQty?: number;
        receivedQty?: number;
        acceptedStockQty?: number;
        unitCost?: number;
        invoiceUnitCost?: number;
        taxAmount?: number;
        landedUnitCost?: number;
        batchMrp?: number;
      }>;
    },
  ) {
    if (!body.supplierId || !body.items?.length) throw new BadRequestException('supplierId and items required');
    const grnStatus = body.status === 'draft' ? 'draft' : 'posted';

    return this.db.transaction(async (tx) => {
      // Duplicate invoice check per supplier
      if (body.supplierInvoiceNo?.trim()) {
        const dup = await tx.query(
          `SELECT id, grn_number FROM goods_received_notes
           WHERE supplier_id = $1 AND supplier_invoice_no = $2 AND status <> 'cancelled' LIMIT 1`,
          [body.supplierId, body.supplierInvoiceNo.trim()],
        );
        if (dup.rows[0]) {
          throw new BadRequestException(`Duplicate supplier invoice ${body.supplierInvoiceNo} already recorded on ${dup.rows[0].grn_number}`);
        }
      }

      const grnNumber = `GRN-${Date.now().toString().slice(-6)}`;
      const normalizedItems = body.items.map((i, idx) => {
        const billedQty = Number(i.billedQty ?? i.receivedQty ?? 0);
        const freeQty = Number(i.freeQtyAccepted ?? 0);
        const rejectedQty = Number(i.rejectedQty ?? 0);
        const acceptedQty = Number(i.acceptedStockQty ?? (billedQty - rejectedQty + freeQty));
        if (acceptedQty <= 0) throw new BadRequestException(`Line ${idx + 1}: Accepted Stock Qty must be > 0`);
        const invoiceUnitCost = Number(i.invoiceUnitCost ?? i.unitCost ?? 0);
        const taxAmount = Number(i.taxAmount ?? 0);
        const landedUnitCost = Number(
          i.landedUnitCost ??
            (acceptedQty > 0 ? Number(((billedQty * invoiceUnitCost + taxAmount) / acceptedQty).toFixed(2)) : invoiceUnitCost),
        );
        return {
          lineNo: Number(i.lineNo ?? idx + 1),
          variantId: i.variantId,
          locationCode: i.locationCode || 'STORE-01',
          shelfBin: i.shelfBin || null,
          batchNumber: i.batchNumber || `B-${Date.now().toString().slice(-5)}-${idx + 1}`,
          manufacturingDate: i.manufacturingDate || null,
          expiryDate: i.expiryDate || null,
          billedQty,
          freeQty,
          rejectedQty,
          acceptedQty,
          invoiceUnitCost,
          taxAmount,
          landedUnitCost,
          batchMrp: i.batchMrp !== undefined && i.batchMrp !== null ? Number(i.batchMrp) : null,
        };
      });

      const total = normalizedItems.reduce((s, i) => s + i.billedQty * i.invoiceUnitCost + i.taxAmount, 0);

      const gRes = await tx.query(
        `INSERT INTO goods_received_notes (
           grn_number, po_id, supplier_id, supplier_invoice_no, receipt_date, invoice_date,
           status, notes, total_amount, received_by, posted_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
        [
          grnNumber,
          body.poId || null,
          body.supplierId,
          body.supplierInvoiceNo?.trim() || null,
          body.receiptDate || new Date().toISOString().slice(0, 10),
          body.invoiceDate || null,
          grnStatus,
          body.notes || null,
          Number(total.toFixed(2)),
          req.user.sub,
          grnStatus === 'posted' ? new Date().toISOString() : null,
        ],
      );
      const grn = gRes.rows[0];

      const insertedItems: any[] = [];
      for (const item of normalizedItems) {
        const iRes = await tx.query(
          `INSERT INTO grn_items (
             grn_id, line_no, variant_id, location_code, shelf_bin, batch_number,
             manufacturing_date, expiry_date, billed_qty, free_qty_accepted, rejected_qty,
             accepted_stock_qty, received_qty, unit_cost, invoice_unit_cost, tax_amount,
             landed_unit_cost, batch_mrp
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,$13,$14,$15,$16,$17) RETURNING *`,
          [
            grn.id,
            item.lineNo,
            item.variantId,
            item.locationCode,
            item.shelfBin,
            item.batchNumber,
            item.manufacturingDate,
            item.expiryDate,
            item.billedQty,
            item.freeQty,
            item.rejectedQty,
            item.acceptedQty,
            item.landedUnitCost,
            item.invoiceUnitCost,
            item.taxAmount,
            item.landedUnitCost,
            item.batchMrp,
          ],
        );
        insertedItems.push(iRes.rows[0]);
      }

      if (grnStatus === 'posted') {
        await this.postGrnItemsToStock(tx, grn, insertedItems, req.user.sub);
      }

      await tx.query(
        `INSERT INTO audit_logs (actor_id, actor_role, action, entity_type, entity_id, new_values)
         VALUES ($1,$2,'create_grn','grn',$3,$4)`,
        [req.user.sub, req.user.roles[0], grn.id, JSON.stringify({ grnNumber, status: grnStatus, total })],
      );

      return { grn, items: insertedItems };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager')
  @Post('grns/:id/post')
  async postDraftGrn(@Req() req: any, @Param('id') id: string) {
    return this.db.transaction(async (tx) => {
      const gRes = await tx.query(`SELECT * FROM goods_received_notes WHERE id = $1 FOR UPDATE`, [id]);
      const grn = gRes.rows[0];
      if (!grn) throw new NotFoundException('GRN not found');
      if (grn.status !== 'draft') throw new BadRequestException(`GRN is already ${grn.status}`);

      const itemsRes = await tx.query(`SELECT * FROM grn_items WHERE grn_id = $1 ORDER BY line_no ASC`, [id]);
      await this.postGrnItemsToStock(tx, grn, itemsRes.rows, req.user.sub);

      const upd = await tx.query(
        `UPDATE goods_received_notes SET status = 'posted', posted_at = NOW() WHERE id = $1 RETURNING *`,
        [id],
      );
      return { grn: upd.rows[0] };
    });
  }

  @Roles('super_admin', 'business_owner', 'store_manager', 'purchase_manager', 'inventory_manager')
  @Post('grns/:id/cancel')
  async cancelGrn(@Req() req: any, @Param('id') id: string, @Body() body: { reason?: string }) {
    return this.db.transaction(async (tx) => {
      const gRes = await tx.query(`SELECT * FROM goods_received_notes WHERE id = $1 FOR UPDATE`, [id]);
      const grn = gRes.rows[0];
      if (!grn) throw new NotFoundException('GRN not found');
      if (grn.status === 'cancelled') throw new BadRequestException('GRN is already cancelled');

      if (grn.status === 'posted') {
        const itemsRes = await tx.query(`SELECT * FROM grn_items WHERE grn_id = $1`, [id]);
        for (const item of itemsRes.rows) {
          const qty = Number(item.accepted_stock_qty || item.received_qty);
          const vRes = await tx.query<{ stock_on_hand: number }>(
            `SELECT stock_on_hand FROM product_variants WHERE id = $1 FOR UPDATE`,
            [item.variant_id],
          );
          if ((vRes.rows[0]?.stock_on_hand ?? 0) < qty) {
            throw new BadRequestException(`Cannot reverse GRN: stock already consumed for batch ${item.batch_number}`);
          }
          const newBal = vRes.rows[0].stock_on_hand - qty;
          await tx.query(`UPDATE product_variants SET stock_on_hand = $2 WHERE id = $1`, [item.variant_id, newBal]);
          await tx.query(
            `UPDATE inventory_batches SET available_qty = GREATEST(0, available_qty - $3)
             WHERE variant_id = $1 AND batch_number = $2`,
            [item.variant_id, item.batch_number, qty],
          );
          await tx.query(
            `INSERT INTO stock_movements (variant_id, location_code, movement_type, quantity_delta, balance_after, reference_type, reference_id, notes, actor_id)
             VALUES ($1,$2,'reversal',$3,$4,'grn_cancel',$5,$6,$7)`,
            [item.variant_id, item.location_code || 'STORE-01', -qty, newBal, grn.grn_number, body?.reason || 'GRN cancelled', req.user.sub],
          );
        }
        await tx.query(`UPDATE suppliers SET outstanding_balance = GREATEST(0, outstanding_balance - $2) WHERE id = $1`, [
          grn.supplier_id,
          Number(grn.total_amount || 0),
        ]);
      }

      const upd = await tx.query(
        `UPDATE goods_received_notes SET status = 'cancelled', cancelled_at = NOW(), notes = COALESCE($2, notes) WHERE id = $1 RETURNING *`,
        [id, body?.reason || null],
      );
      return { grn: upd.rows[0] };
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
