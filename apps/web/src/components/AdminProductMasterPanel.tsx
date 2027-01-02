'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Link2,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { API_BASE, apiFetch, FAVICON_MARK_SRC, formatINR } from '@/lib/api';

interface AdminProductMasterPanelProps {
  token: string;
  products: any[];
  suppliers: any[];
  onRefresh: () => void;
  onStatus: (msg: string) => void;
  initialShowAdd?: boolean;
  initialSubView?: 'master' | 'import' | 'supplier_links';
}

const HEALTH_CONDITIONS = [
  'Renal & Kidney',
  'Cardiac',
  'Hepatic & Liver',
  'Gastrointestinal',
  'Gastrointestinal Low Fat',
  'Hypoallergenic',
  'Anallergenic',
  'Urinary',
  'Diabetic',
  'Weight Management & Satiety',
  'Mobility & Joint',
  'Recovery & Critical Care',
  'Dermatology & Skin Support',
  'Other Veterinary Diets',
];

export function AdminProductMasterPanel({
  token,
  products,
  suppliers,
  onRefresh,
  onStatus,
  initialShowAdd = false,
  initialSubView = 'master',
}: AdminProductMasterPanelProps) {
  const [taxonomy, setTaxonomy] = useState<any>(null);
  const [showAddForm, setShowAddForm] = useState(initialShowAdd);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [subView, setSubView] = useState<'master' | 'import' | 'supplier_links'>(initialSubView);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | 'web' | 'pos' | 'unverified' | 'low_stock'>('all');
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [editingProd, setEditingProd] = useState<any>(null);
  const [editSaving, setEditSaving] = useState(false);

  const openEditDrawer = (p: any) => {
    setEditingProd({
      id: p.id,
      sku: p.sku,
      name: p.name || '',
      barcode: p.barcode || '',
      mrp: Number(p.mrp ?? p.selling_price ?? 0),
      posPrice: Number(p.pos_price ?? p.sale_price ?? p.selling_price ?? 0),
      websitePrice: Number(p.website_price ?? p.sale_price ?? p.selling_price ?? 0),
      gstRate: p.gst_rate ?? '',
      prescriptionCheck: p.prescription_check || 'Not Required',
      imageUrl: (Array.isArray(p.images) && p.images[0]) || '',
      productVerified: Boolean(p.product_verified),
      websiteVisible: Boolean(p.website_visible),
      posVisible: Boolean(p.pos_visible),
      activeStatus: Boolean(p.active_status),
    });
  };

  const handleSaveEditDrawer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    setEditSaving(true);
    try {
      await apiFetch(`/api/v1/catalog/products/${editingProd.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          name: editingProd.name.trim(),
          barcode: editingProd.barcode.trim() || undefined,
          mrp: Number(editingProd.mrp),
          posPrice: Number(editingProd.posPrice),
          websitePrice: Number(editingProd.websitePrice),
          gstRate: editingProd.gstRate === '' ? undefined : Number(editingProd.gstRate),
          prescriptionCheck: editingProd.prescriptionCheck,
          images: editingProd.imageUrl.trim() ? [editingProd.imageUrl.trim()] : undefined,
          productVerified: editingProd.productVerified,
          websiteVisible: editingProd.websiteVisible,
          posVisible: editingProd.posVisible,
          activeStatus: editingProd.activeStatus,
        }),
      });
      toast.success(`Updated ${editingProd.name}`);
      onStatus(`Updated ${editingProd.sku} (${editingProd.name}).`);
      setEditingProd(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update product');
    } finally {
      setEditSaving(false);
    }
  };

  useEffect(() => {
    if (initialShowAdd) {
      setSubView('master');
      setShowAddForm(true);
    }
  }, [initialShowAdd]);

  useEffect(() => {
    if (initialSubView) setSubView(initialSubView);
  }, [initialSubView]);

  // 45-field product master form state
  const [sku, setSku] = useState('');
  const [parentProductId, setParentProductId] = useState('');
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [primaryCat, setPrimaryCat] = useState('DOG');
  const [subCat, setSubCat] = useState('DOG-FOOD');
  const [leafCat, setLeafCat] = useState('');
  const [speciesTags, setSpeciesTags] = useState<string[]>(['Dogs']);
  const [lifeStage, setLifeStage] = useState('Adult');
  const [breedSize, setBreedSize] = useState('');
  const [foodFormat, setFoodFormat] = useState('Dry');
  const [healthConditions, setHealthConditions] = useState<string[]>([]);
  const [packSizeValue, setPackSizeValue] = useState('1');
  const [packUnit, setPackUnit] = useState('kg');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [posPrice, setPosPrice] = useState('');
  const [websitePrice, setWebsitePrice] = useState('');
  const [openingStock, setOpeningStock] = useState('10');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingSamples, setClearingSamples] = useState(false);
  const [hsnCode, setHsnCode] = useState('');
  const [gstRate, setGstRate] = useState('');
  const [prescriptionCheck, setPrescriptionCheck] = useState('Not Required');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [productVerified, setProductVerified] = useState(false);
  const [websiteVisible, setWebsiteVisible] = useState(false);
  const [posVisible, setPosVisible] = useState(true);
  const [activeStatus, setActiveStatus] = useState(true);
  const [variantFlavour, setVariantFlavour] = useState('');
  const [manufacturerImporter, setManufacturerImporter] = useState('');
  const [countryOfOrigin, setCountryOfOrigin] = useState('India');
  const [manufacturerItemCode, setManufacturerItemCode] = useState('');
  const [multipackCount, setMultipackCount] = useState('1');
  const [packItemForm, setPackItemForm] = useState('Bag');
  const [ingredients, setIngredients] = useState('');
  const [feedingGuide, setFeedingGuide] = useState('');
  const [warningsStorage, setWarningsStorage] = useState('');
  const [shippingWeightKg, setShippingWeightKg] = useState('');
  const [shippingDimensionsCm, setShippingDimensionsCm] = useState('');
  const [isExpiryTracked, setIsExpiryTracked] = useState(true);
  const [reorderPoint, setReorderPoint] = useState('5');
  const [shelfStorageNotes, setShelfStorageNotes] = useState('');

  // Import state
  const [csvText, setCsvText] = useState('');
  const [importPreview, setImportPreview] = useState<any>(null);

  // Supplier SKU links state
  const [supplierLinks, setSupplierLinks] = useState<any[]>([]);
  const [linkVariantId, setLinkVariantId] = useState('');
  const [linkSupplierId, setLinkSupplierId] = useState('');
  const [linkSupplierSku, setLinkSupplierSku] = useState('');
  const [linkQuotedCost, setLinkQuotedCost] = useState('');
  const [linkMoq, setLinkMoq] = useState('1');
  const [linkPreferred, setLinkPreferred] = useState(true);
  const [linkQuoteUntil, setLinkQuoteUntil] = useState('');

  useEffect(() => {
    apiFetch('/api/v1/catalog/taxonomy').then(setTaxonomy).catch(() => null);
  }, []);

  const loadSupplierLinks = async () => {
    try {
      const res = await apiFetch('/api/v1/procurement/supplier-skus', { token });
      setSupplierLinks(res.links || []);
    } catch {}
  };

  useEffect(() => {
    if (subView === 'supplier_links') loadSupplierLinks();
  }, [subView]);

  const selectedRoot = useMemo(
    () => (taxonomy?.tree || []).find((r: any) => r.code === primaryCat),
    [taxonomy, primaryCat],
  );
  const selectedSub = useMemo(
    () => (selectedRoot?.subcategories || []).find((s: any) => s.code === subCat),
    [selectedRoot, subCat],
  );
  const autoLeafId = leafCat || subCat || primaryCat;

  const allVariants = useMemo(
    () =>
      products.flatMap((p) =>
        (p.variants || []).map((v: any) => ({ ...v, productName: p.name })),
      ),
    [products],
  );

  const handleRootChange = (code: string) => {
    setPrimaryCat(code);
    const root = (taxonomy?.tree || []).find((r: any) => r.code === code);
    const firstSub = root?.subcategories?.[0]?.code || '';
    setSubCat(firstSub);
    setLeafCat('');
    setSpeciesTags([code === 'CAT' ? 'Cats' : 'Dogs']);
  };

  const toggleSpecies = (sp: string) => {
    setSpeciesTags((prev) =>
      prev.includes(sp) ? prev.filter((x) => x !== sp) : [...prev, sp],
    );
  };

  const toggleCondition = (cond: string) => {
    setHealthConditions((prev) =>
      prev.includes(cond) ? prev.filter((x) => x !== cond) : [...prev, cond],
    );
  };

  const submitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    try {
      await apiFetch('/api/v1/catalog/products', {
        method: 'POST',
        token,
        body: JSON.stringify({
          sku: sku.trim(),
          parentProductId: parentProductId.trim() || sku.trim(),
          barcode: barcode.trim() || undefined,
          name: name.trim(),
          brandName: brandName.trim() || undefined,
          primaryCategoryCode: primaryCat,
          subcategoryCode: subCat,
          subSubcategoryCode: leafCat || undefined,
          applicableSpeciesTags: speciesTags,
          lifeStage: lifeStage || undefined,
          breedSize: breedSize || undefined,
          foodFormat: foodFormat || undefined,
          healthConditionTags: healthConditions,
          packSizeValue: packSizeValue ? Number(packSizeValue) : undefined,
          packUnit: packUnit || undefined,
          purchasePrice: purchasePrice ? Number(purchasePrice) : 0,
          mrp: mrp ? Number(mrp) : 0,
          posPrice: posPrice ? Number(posPrice) : undefined,
          websitePrice: websitePrice ? Number(websitePrice) : undefined,
          stockOnHand: openingStock !== '' ? Math.max(0, Number(openingStock) || 0) : 0,
          hsnCode: hsnCode.trim() || undefined,
          gstRate: gstRate ? Number(gstRate) : undefined,
          prescriptionCheck,
          description: description.trim() || name.trim(),
          imageUrl: imageUrl.trim() || undefined,
          productVerified,
          websiteVisible,
          posVisible,
          activeStatus,
          variantFlavour: variantFlavour.trim() || undefined,
          manufacturerImporter: manufacturerImporter.trim() || undefined,
          countryOfOrigin: countryOfOrigin.trim() || undefined,
          manufacturerItemCode: manufacturerItemCode.trim() || undefined,
          multipackCount: Number(multipackCount || 1),
          packItemForm: packItemForm || undefined,
          ingredients: ingredients.trim() || undefined,
          feedingGuide: feedingGuide.trim() || undefined,
          warningsStorage: warningsStorage.trim() || undefined,
          shippingWeightKg: shippingWeightKg ? Number(shippingWeightKg) : undefined,
          shippingDimensionsCm: shippingDimensionsCm.trim() || undefined,
          isExpiryTracked,
          reorderPoint: Number(reorderPoint || 5),
          shelfStorageNotes: shelfStorageNotes.trim() || undefined,
        }),
      });
      onStatus(`Saved SKU ${sku.trim()} (${autoLeafId}) with ${Number(openingStock || 0)} opening units.`);
      toast.success(`Added ${name.trim()} (${sku.trim()})`);
      setSku('');
      setBarcode('');
      setName('');
      setOpeningStock('10');
      onRefresh();
    } catch (err: any) {
      setFormErr(err.message || 'Could not save product');
    } finally {
      setSaving(false);
    }
  };

  const sampleProductsCount = useMemo(
    () => products.filter((p) => /^DV-10(0[1-9]|1[0-5])$/.test(String(p.sku || ''))).length,
    [products],
  );

  const handleDeleteProduct = async (p: any) => {
    if (deletingId) return;
    if (typeof window !== 'undefined' && !window.confirm(`Remove "${p.name}" (${p.sku}) from Catalog, Website, and POS?`)) {
      return;
    }
    setDeletingId(p.id);
    try {
      const res = await apiFetch(`/api/v1/catalog/products/${p.id}`, { method: 'DELETE', token });
      const msg =
        res?.mode === 'deleted'
          ? `Deleted ${p.name} (${p.sku}) permanently.`
          : `Removed ${p.name} (${p.sku}) from POS & Storefront (archived to preserve past order invoices).`;
      toast.success(msg);
      onStatus(msg);
      if (editingProd?.id === p.id) setEditingProd(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Could not remove product');
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearSampleProducts = async () => {
    if (clearingSamples || sampleProductsCount === 0) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Remove all ${sampleProductsCount} pre-loaded sample/dummy products (DV-1001..DV-1015) from Catalog, Storefront, and POS? Your own added products will remain untouched.`,
      )
    ) {
      return;
    }
    setClearingSamples(true);
    try {
      const res = await apiFetch('/api/v1/catalog/products/clear-samples', { method: 'POST', token });
      const msg = `Cleared ${res.total} sample products (${res.deleted} deleted, ${res.archived} archived).`;
      toast.success(msg);
      onStatus(msg);
      onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Could not clear sample products');
    } finally {
      setClearingSamples(false);
    }
  };

  const toggleProductFlag = async (p: any, field: 'productVerified' | 'websiteVisible' | 'posVisible' | 'activeStatus', nextVal: boolean) => {
    try {
      await apiFetch(`/api/v1/catalog/products/${p.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ [field]: nextVal }),
      });
      onStatus(`Updated ${p.sku}: ${field} = ${nextVal ? 'Yes' : 'No'}`);
      onRefresh();
    } catch (err: any) {
      onStatus(`Blocked: ${err.message}`);
    }
  };

  const parseCsvRows = (text: string) => {
    const parseLine = (line: string) => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === ',' && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const headers = parseLine(lines[0]);
    return lines.slice(1).map((line) => {
      const vals = parseLine(line);
      const obj: Record<string, any> = {};
      headers.forEach((h, i) => {
        obj[h] = vals[i] ?? '';
      });
      return obj;
    });
  };

  const TEMPLATE_HEADERS = [
    'SKU',
    'Parent Product ID',
    'Barcode / GTIN',
    'Product Name',
    'Brand',
    'Primary Category',
    'Subcategory',
    'Sub-subcategory',
    'Primary Leaf ID',
    'Applicable Species Tags',
    'Life Stage',
    'Breed Size',
    'Food Format',
    'Health Condition Tags',
    'Pack Size',
    'Pack Unit',
    'Purchase Price (INR)',
    'MRP (INR)',
    'POS Price (INR)',
    'Website Price (INR)',
    'Opening Stock',
    'HSN Code',
    'GST Rate',
    'Prescription Check',
    'Description',
    'Image URL / File Ref',
    'Product Verified',
    'Website Visible',
    'POS Visible',
    'Active Status',
    'Expiry Tracking',
    'Reorder Point',
  ];

  const liveCsvInspection = useMemo(() => {
    if (!csvText.trim()) return null;
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
    if (!lines.length) return null;
    const detectedHeaders = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '')).filter(Boolean);
    const knownSet = new Set(TEMPLATE_HEADERS.map((h) => h.toLowerCase()));
    const mapped = detectedHeaders.filter((h) => knownSet.has(h.toLowerCase()));
    const unknown = detectedHeaders.filter((h) => !knownSet.has(h.toLowerCase()));
    const missingRequired = ['SKU', 'Product Name'].filter(
      (reqH) => !detectedHeaders.some((h) => h.toLowerCase() === reqH.toLowerCase()),
    );
    const parsedRows = parseCsvRows(csvText);
    return { detectedHeaders, mapped, unknown, missingRequired, rowCount: parsedRows.length, sampleRows: parsedRows.slice(0, 5) };
  }, [csvText]);

  const downloadSampleTemplate = () => {
    const sample1 = [
      'DV-DEMO-001',
      'DV-DEMO',
      '8901234000901',
      'Royal Canin Maxi Adult Dog Food 4kg',
      'Royal Canin',
      'DOG',
      'DOG-FOOD',
      'DOG-FOOD-001',
      'DOG-FOOD-001',
      'Dogs',
      'Adult',
      'Large',
      'Dry',
      '',
      '4',
      'kg',
      '2600',
      '3450',
      '3250',
      '3250',
      '12',
      '2309',
      '18',
      'Not Required',
      'Complete balanced dry nutrition for adult large-breed dogs',
      'https://drvenkys.b-cdn.net/uploads/products/1794985042107_354062.webp',
      'Yes',
      'Yes',
      'Yes',
      'Yes',
      'Yes',
      '5',
    ];
    const sample2 = [
      'DV-DEMO-002',
      'DV-DEMO',
      '8901234000902',
      'Whiskas Tuna Adult Cat Food 1.2kg',
      'Whiskas',
      'CAT',
      'CAT-FOOD',
      'CAT-FOOD-001',
      'CAT-FOOD-001',
      'Cats',
      'Adult',
      'All Breeds',
      'Dry',
      '',
      '1.2',
      'kg',
      '340',
      '499',
      '449',
      '449',
      '20',
      '2309',
      '18',
      'Not Required',
      'Crunchy pockets with real tuna flavour for adult cats',
      'https://drvenkys.b-cdn.net/uploads/products/1782213189125_551860.webp',
      'Yes',
      'Yes',
      'Yes',
      'Yes',
      'Yes',
      '5',
    ];
    const csv = [TEMPLATE_HEADERS.join(','), sample1.join(','), sample2.join(',')].join('\n');
    const blob = new Blob([`${csv}\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'drvenky-product-master-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded full ${TEMPLATE_HEADERS.length}-column template (drvenky-product-master-template.csv)`);
    onStatus(`Downloaded full ${TEMPLATE_HEADERS.length}-column CSV template.`);
  };

  const generateAutoSku = () => {
    const brandPart = (brandName.trim() || 'DV').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase();
    const namePart = (name.trim() || 'ITEM').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
    const packPart = `${packSizeValue || ''}${packUnit || ''}`.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
    const rand = Math.floor(100 + Math.random() * 900);
    const generated = [brandPart, namePart, packPart, rand].filter(Boolean).join('-');
    setSku(generated);
    if (!parentProductId.trim()) setParentProductId([brandPart, namePart].filter(Boolean).join('-'));
  };

  const handleLocalImageUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setImageUrl(canvas.toDataURL('image/jpeg', 0.82));
          toast.success('Product photo attached');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    const rows = parseCsvRows(text);
    if (!rows.length) {
      onStatus('Uploaded file has no valid CSV rows.');
      return;
    }
    try {
      const res = await apiFetch('/api/v1/catalog/import/preview', {
        method: 'POST',
        token,
        body: JSON.stringify({ rows }),
      });
      setImportPreview(res);
      onStatus(`Loaded ${file.name} — ${res.validCount} valid, ${res.rejectCount} rejected.`);
    } catch (err: any) {
      onStatus(err.message);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      const totalStock = (p.variants || []).reduce((s: number, v: any) => s + Number(v.stock_on_hand || 0), 0);
      if (channelFilter === 'web' && !p.website_visible) return false;
      if (channelFilter === 'pos' && !p.pos_visible) return false;
      if (channelFilter === 'unverified' && p.product_verified) return false;
      if (channelFilter === 'low_stock' && totalStock > 5) return false;
      if (!q) return true;
      const hay = [
        p.sku,
        p.barcode,
        p.name,
        p.brand_name,
        p.category_name,
        p.primary_leaf_id,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [products, catalogSearch, channelFilter]);

  const handlePreviewImport = async () => {
    const rows = parseCsvRows(csvText);
    if (!rows.length) return onStatus('Paste CSV headers + at least one data row first.');
    try {
      const res = await apiFetch('/api/v1/catalog/import/preview', {
        method: 'POST',
        token,
        body: JSON.stringify({ rows }),
      });
      setImportPreview(res);
    } catch (err: any) {
      onStatus(err.message);
    }
  };

  const handleCommitImport = async () => {
    const rows = parseCsvRows(csvText);
    if (!rows.length) return;
    try {
      const res = await apiFetch('/api/v1/catalog/import/csv', {
        method: 'POST',
        token,
        body: JSON.stringify({ rows }),
      });
      onStatus(`Imported ${res.imported} SKUs (${res.rejected} rejected).`);
      setImportPreview(null);
      setCsvText('');
      onRefresh();
    } catch (err: any) {
      onStatus(err.message);
    }
  };

  const handleSaveSupplierLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkVariantId || !linkSupplierId) return;
    try {
      await apiFetch('/api/v1/procurement/supplier-skus', {
        method: 'POST',
        token,
        body: JSON.stringify({
          variantId: linkVariantId,
          supplierId: linkSupplierId,
          supplierSku: linkSupplierSku.trim() || undefined,
          quotedUnitCost: linkQuotedCost ? Number(linkQuotedCost) : undefined,
          minimumOrderQty: Number(linkMoq || 1),
          isPreferred: linkPreferred,
          quoteValidUntil: linkQuoteUntil || undefined,
          isActive: true,
        }),
      });
      onStatus('Supplier SKU link saved.');
      setLinkSupplierSku('');
      setLinkQuotedCost('');
      loadSupplierLinks();
    } catch (err: any) {
      onStatus(err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Corporate Action Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
          {[
            ['master', `Catalog (${products.length})`],
            ['import', 'Bulk CSV Import'],
            ['supplier_links', 'Supplier SKU Links'],
          ].map(([key, lbl]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubView(key as any)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                subView === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadSampleTemplate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold transition"
          >
            <Download className="w-3.5 h-3.5" /> Template CSV
          </button>
          <a
            href={`${API_BASE}/api/v1/catalog/export/csv`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-brand-blue text-xs font-bold transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export All CSV
          </a>
          {sampleProductsCount > 0 && (
            <button
              type="button"
              disabled={clearingSamples}
              onClick={handleClearSampleProducts}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold transition disabled:opacity-50"
              title="Remove all pre-seeded dummy sample products (DV-1001 to DV-1015)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearingSamples ? 'Clearing...' : `Clear Dummy (${sampleProductsCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSubView('master');
              setShowAddForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white text-xs font-bold shadow-sm transition"
          >
            {showAddForm && subView === 'master' ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showAddForm && subView === 'master' ? 'Close Form' : 'Add Product'}
          </button>
        </div>
      </div>

      {/* VIEW 1: CATALOG TABLE + COLLAPSIBLE ADD PRODUCT FORM */}
      {subView === 'master' && (
        <>
          {showAddForm && (
          <form onSubmit={submitProduct} className="bg-white rounded-2xl border-2 border-brand-green/30 p-6 space-y-5 text-xs shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
                <PackagePlus className="w-5 h-5 text-brand-green" /> Add New Product / Sellable SKU
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-brand-green-dark font-mono font-bold text-[11px]">
                  Leaf ID: {autoLeafId || '—'}
                </span>
                <button type="button" onClick={() => setShowAddForm(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {formErr && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /> {formErr}
              </div>
            )}

            {/* Section 1: Product Identity */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">SKU *</label>
                  <button type="button" onClick={generateAutoSku} className="text-[10px] font-bold text-brand-blue hover:underline">
                    Auto-Generate
                  </button>
                </div>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="RC-ADULT-2KG-101" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Parent Product ID</label>
                <input value={parentProductId} onChange={(e) => setParentProductId(e.target.value)} placeholder="DEMO-RENAL" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Barcode / GTIN (text)</label>
                <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="00890123456789" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Product Name *</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Royal Canin Renal Canine" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Brand *</label>
                <input required value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="Royal Canin" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
            </div>

            {/* Section 2: Cascading Category & Verified Tags */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="font-semibold block mb-1">Primary Category *</label>
                <select value={primaryCat} onChange={(e) => handleRootChange(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  {(taxonomy?.tree || []).map((r: any) => (
                    <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Subcategory *</label>
                <select value={subCat} onChange={(e) => { setSubCat(e.target.value); setLeafCat(''); }} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  {(selectedRoot?.subcategories || []).map((s: any) => (
                    <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Sub-subcategory (Optional Leaf)</label>
                <select value={leafCat} onChange={(e) => setLeafCat(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="">Skip leaf (use {subCat})</option>
                  {(selectedSub?.leaves || []).map((l: any) => (
                    <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Applicable Species *</label>
                <div className="flex gap-2 pt-1">
                  {['Dogs', 'Cats'].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => toggleSpecies(sp)}
                      className={`px-3 py-1.5 rounded-lg font-bold border ${
                        speciesTags.includes(sp) ? 'bg-brand-green text-white border-brand-green' : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Verified Health Condition Tags (shown prominently for Vet Diets / Pharmacy / Supplements) */}
            {(subCat.includes('-VD') || subCat.includes('-PH') || subCat.includes('-SUP')) && (
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="font-bold text-emerald-900">Verified Health Condition Tags (used if leaf is skipped — never inferred):</div>
                <div className="flex flex-wrap gap-1.5">
                  {HEALTH_CONDITIONS.map((cond) => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => toggleCondition(cond)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                        healthConditions.includes(cond)
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {cond}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Section 3: Pack, Pricing & Tax */}
            <div className="grid sm:grid-cols-3 lg:grid-cols-7 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="font-semibold block mb-1">Pack Size *</label>
                <input type="number" step="any" value={packSizeValue} onChange={(e) => setPackSizeValue(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Pack Unit *</label>
                <select value={packUnit} onChange={(e) => setPackUnit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  {['kg', 'g', 'ml', 'l', 'tablet', 'capsule', 'piece', 'pouch', 'can'].map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Purchase Cost (₹)</label>
                <input type="number" step="any" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">MRP (₹) *</label>
                <input
                  required
                  type="number"
                  step="any"
                  value={mrp}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMrp(val);
                    if (!posPrice || posPrice === mrp) setPosPrice(val);
                    if (!websitePrice || websitePrice === mrp) setWebsitePrice(val);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">POS Price (₹)</label>
                <input type="number" step="any" value={posPrice} onChange={(e) => setPosPrice(e.target.value)} placeholder={mrp || 'Same as MRP'} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Website Price (₹)</label>
                <input type="number" step="any" value={websitePrice} onChange={(e) => setWebsitePrice(e.target.value)} placeholder={mrp || 'Same as MRP'} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Opening Stock (Units)</label>
                <input type="number" min={0} value={openingStock} onChange={(e) => setOpeningStock(e.target.value)} placeholder="10" className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 font-semibold" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Prescription Check</label>
                <select value={prescriptionCheck} onChange={(e) => setPrescriptionCheck(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="Not Required">Not Required</option>
                  <option value="Review Required">Review Required</option>
                  <option value="Vet Recommended">Vet Recommended</option>
                  <option value="Rx Approved">Rx Approved</option>
                  <option value="Blocked">Blocked</option>
                </select>
              </div>
            </div>

            {/* Quick Photo Upload or Image URL */}
            <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              {imageUrl ? (
                <img src={imageUrl} alt="Preview" className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0" />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-white border border-dashed border-slate-300 grid place-items-center text-[10px] text-slate-400 shrink-0">
                  Photo
                </div>
              )}
              <div className="flex-1 min-w-[200px]">
                <label className="font-semibold block mb-1 text-[11px] text-slate-700">Product Photo (Upload or Paste URL)</label>
                <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://... or upload from device" className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white" />
              </div>
              <label className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-brand-green font-bold text-slate-700 cursor-pointer shrink-0 self-end">
                Upload Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleLocalImageUpload(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            {/* Section 4: Channel Visibility & Publication Controls */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="checkbox" checked={productVerified} onChange={(e) => setProductVerified(e.target.checked)} />
                <span className="font-bold text-slate-800">Product Verified</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="checkbox" checked={websiteVisible} onChange={(e) => setWebsiteVisible(e.target.checked)} />
                <span className="font-bold text-brand-blue">Website Visible</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="checkbox" checked={posVisible} onChange={(e) => setPosVisible(e.target.checked)} />
                <span className="font-bold text-brand-green">POS Visible</span>
              </label>
              <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input type="checkbox" checked={activeStatus} onChange={(e) => setActiveStatus(e.target.checked)} />
                <span className="font-bold text-slate-800">Active Status</span>
              </label>
            </div>

            {/* Expandable Extended Fields (Variant, Label, Tax, Delivery, Stock Settings) */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="inline-flex items-center gap-1.5 text-brand-blue font-bold hover:underline"
              >
                {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                {showAdvanced ? 'Hide Extended Master Fields' : 'Show Extended Fields (Image, Tax/HSN, Life Stage, Ingredients, Shipping, Stock Settings)'}
              </button>

              {showAdvanced && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3 pt-3 border-t border-slate-100">
                  <div>
                    <label className="font-semibold block mb-1">Main Image URL / File Ref</label>
                    <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">HSN Code</label>
                    <input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="2309" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">GST Rate (%)</label>
                    <input type="number" step="any" value={gstRate} onChange={(e) => setGstRate(e.target.value)} placeholder="18" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Life Stage</label>
                    <select value={lifeStage} onChange={(e) => setLifeStage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="">Not Applicable</option>
                      <option value="Puppy / Kitten">Puppy / Kitten</option>
                      <option value="Adult">Adult</option>
                      <option value="Senior">Senior</option>
                      <option value="All Stages">All Stages</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Breed Size</label>
                    <input value={breedSize} onChange={(e) => setBreedSize(e.target.value)} placeholder="Small / Medium / Large / All" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Food Format</label>
                    <select value={foodFormat} onChange={(e) => setFoodFormat(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="">Not Applicable</option>
                      <option value="Dry">Dry</option>
                      <option value="Wet">Wet</option>
                      <option value="Semi-Moist">Semi-Moist</option>
                      <option value="Fresh">Fresh</option>
                      <option value="Freeze-Dried">Freeze-Dried</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Variant / Flavour</label>
                    <input value={variantFlavour} onChange={(e) => setVariantFlavour(e.target.value)} placeholder="Chicken & Rice" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Pack / Item Form</label>
                    <input value={packItemForm} onChange={(e) => setPackItemForm(e.target.value)} placeholder="Bag / Can / Bottle" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Manufacturer / Importer</label>
                    <input value={manufacturerImporter} onChange={(e) => setManufacturerImporter(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Country of Origin</label>
                    <input value={countryOfOrigin} onChange={(e) => setCountryOfOrigin(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Manufacturer Item Code</label>
                    <input value={manufacturerItemCode} onChange={(e) => setManufacturerItemCode(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Multipack Count / Reorder Point</label>
                    <div className="flex gap-2">
                      <input type="number" min={1} value={multipackCount} onChange={(e) => setMultipackCount(e.target.value)} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200" title="Multipack Count" />
                      <input type="number" min={0} value={reorderPoint} onChange={(e) => setReorderPoint(e.target.value)} className="w-1/2 px-3 py-2 rounded-xl border border-slate-200" title="Reorder Point" />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Shipping Weight (kg)</label>
                    <input type="number" step="any" value={shippingWeightKg} onChange={(e) => setShippingWeightKg(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Shipping Dimensions (cm)</label>
                    <input value={shippingDimensionsCm} onChange={(e) => setShippingDimensionsCm(e.target.value)} placeholder="30 x 20 x 10" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Shelf / Storage Notes</label>
                    <input value={shelfStorageNotes} onChange={(e) => setShelfStorageNotes(e.target.value)} placeholder="Store cool & dry" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <label className="flex items-center gap-2 pt-5">
                    <input type="checkbox" checked={isExpiryTracked} onChange={(e) => setIsExpiryTracked(e.target.checked)} />
                    <span className="font-semibold">Expiry Tracked (FEFO)</span>
                  </label>
                  <div className="sm:col-span-2">
                    <label className="font-semibold block mb-1">Description</label>
                    <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold block mb-1">Ingredients / Composition</label>
                    <textarea rows={2} value={ingredients} onChange={(e) => setIngredients(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold block mb-1">Feeding / Usage Instructions</label>
                    <textarea rows={2} value={feedingGuide} onChange={(e) => setFeedingGuide(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold block mb-1">Warnings / Storage</label>
                    <textarea rows={2} value={warningsStorage} onChange={(e) => setWarningsStorage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowAddForm(false)} className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50">
                Cancel
              </button>
              <button disabled={saving} type="submit" className="px-6 py-2.5 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-bold shadow-sm">
                {saving ? 'Saving...' : 'Save Product to Catalog'}
              </button>
            </div>
          </form>
          )}

          {/* Product Master Table with Search, Filters & Channel Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search by product name, SKU, barcode, or brand..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-brand-green focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {[
                  ['all', `All (${products.length})`],
                  ['web', 'Website Live'],
                  ['pos', 'POS Enabled'],
                  ['unverified', 'Unverified'],
                  ['low_stock', 'Low Stock (≤5)'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setChannelFilter(key as any)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition ${
                      channelFilter === key
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-3.5">Product</th>
                  <th className="p-3.5">SKU / Category</th>
                  <th className="p-3.5">Pricing (MRP / POS / Web)</th>
                  <th className="p-3.5">Channel Controls</th>
                  <th className="p-3.5 text-right">Stock</th>
                  <th className="p-3.5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCatalog.map((p) => {
                  const totalStock = (p.variants || []).reduce((s: number, v: any) => s + Number(v.stock_on_hand || 0), 0);
                  const thumb = (Array.isArray(p.images) && p.images[0]) || FAVICON_MARK_SRC;
                  return (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <img src={thumb} alt={p.name} className="w-10 h-10 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 line-clamp-1">{p.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.brand_name || 'Unbranded'} • {(p.applicable_species_tags || []).join(', ') || p.pet_type || 'General'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 font-mono">
                      <div className="font-bold text-slate-900">{p.sku}</div>
                      <div className="text-[11px] text-emerald-700">{p.primary_leaf_id || p.category_slug || '—'}</div>
                    </td>
                    <td className="p-3.5 whitespace-nowrap tabular-nums">
                      <div>MRP: <span className="font-bold text-slate-900">{formatINR(p.mrp ?? p.selling_price)}</span></div>
                      <div className="text-[11px] text-slate-500">
                        POS: <strong className="text-slate-700">{formatINR(p.pos_price ?? p.sale_price ?? p.selling_price)}</strong> • Web: <strong className="text-slate-700">{formatINR(p.website_price ?? p.sale_price ?? p.selling_price)}</strong>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p, 'productVerified', !p.product_verified)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.product_verified ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-500'}`}
                        >
                          {p.product_verified ? '✓ Verified' : 'Unverified'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p, 'websiteVisible', !p.website_visible)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.website_visible ? 'bg-sky-50 border-sky-300 text-brand-blue' : 'bg-slate-100 border-slate-200 text-slate-500'}`}
                        >
                          Web: {p.website_visible ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p, 'posVisible', !p.pos_visible)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.pos_visible ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-slate-100 border-slate-200 text-slate-500'}`}
                        >
                          POS: {p.pos_visible ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductFlag(p, 'activeStatus', !p.active_status)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${p.active_status ? 'bg-slate-900 border-slate-900 text-white' : 'bg-rose-50 border-rose-200 text-rose-700'}`}
                        >
                          {p.active_status ? 'Active' : 'Inactive'}
                        </button>
                      </div>
                    </td>
                    <td className="p-3.5 text-right">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums ${
                        totalStock <= 0
                          ? 'bg-rose-100 text-rose-700'
                          : totalStock <= 5
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {totalStock} units
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-slate-900 hover:bg-slate-900 hover:text-white text-slate-700 text-[11px] font-semibold transition"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => handleDeleteProduct(p)}
                          title="Remove product from Catalog, Website & POS"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 text-[11px] font-semibold transition disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {filteredCatalog.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400">
                      No products match your search or filter. Click <strong>+ Add Product</strong> or <strong>Bulk CSV Import</strong> above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            </div>
          </div>

          {/* Inline Product Edit Slide-Over Drawer */}
          {editingProd && (
            <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[1px] flex justify-end">
              <form
                onSubmit={handleSaveEditDrawer}
                className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between overflow-y-auto"
              >
                <div className="p-6 space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-slate-900">Edit Product</h3>
                      <p className="text-[11px] font-mono text-slate-500">{editingProd.sku}</p>
                    </div>
                    <button type="button" onClick={() => setEditingProd(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Product Name</span>
                      <input required value={editingProd.name} onChange={(e) => setEditingProd({ ...editingProd, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-slate-900 focus:outline-none" />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Barcode / GTIN</span>
                      <input value={editingProd.barcode} onChange={(e) => setEditingProd({ ...editingProd, barcode: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono focus:border-slate-900 focus:outline-none" />
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block">
                        <span className="font-semibold text-slate-700 block mb-1">MRP (₹)</span>
                        <input required type="number" step="0.01" value={editingProd.mrp} onChange={(e) => setEditingProd({ ...editingProd, mrp: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums" />
                      </label>
                      <label className="block">
                        <span className="font-semibold text-slate-700 block mb-1">POS (₹)</span>
                        <input required type="number" step="0.01" value={editingProd.posPrice} onChange={(e) => setEditingProd({ ...editingProd, posPrice: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums" />
                      </label>
                      <label className="block">
                        <span className="font-semibold text-slate-700 block mb-1">Web (₹)</span>
                        <input required type="number" step="0.01" value={editingProd.websitePrice} onChange={(e) => setEditingProd({ ...editingProd, websitePrice: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 tabular-nums" />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="font-semibold text-slate-700 block mb-1">GST %</span>
                        <input type="number" step="0.1" value={editingProd.gstRate} onChange={(e) => setEditingProd({ ...editingProd, gstRate: e.target.value })} placeholder="e.g. 18" className="w-full px-2.5 py-2 rounded-lg border border-slate-200" />
                      </label>
                      <label className="block">
                        <span className="font-semibold text-slate-700 block mb-1">Prescription</span>
                        <select value={editingProd.prescriptionCheck} onChange={(e) => setEditingProd({ ...editingProd, prescriptionCheck: e.target.value })} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white">
                          <option value="Not Required">Not Required</option>
                          <option value="Recommended">Recommended</option>
                          <option value="Required">Required</option>
                        </select>
                      </label>
                    </div>
                    <label className="block">
                      <span className="font-semibold text-slate-700 block mb-1">Primary Image URL</span>
                      <input value={editingProd.imageUrl} onChange={(e) => setEditingProd({ ...editingProd, imageUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-slate-200" />
                    </label>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      <label className="flex items-center gap-2 font-semibold text-slate-700">
                        <input type="checkbox" checked={editingProd.productVerified} onChange={(e) => setEditingProd({ ...editingProd, productVerified: e.target.checked })} />
                        Verified
                      </label>
                      <label className="flex items-center gap-2 font-semibold text-slate-700">
                        <input type="checkbox" checked={editingProd.websiteVisible} onChange={(e) => setEditingProd({ ...editingProd, websiteVisible: e.target.checked })} />
                        Website Visible
                      </label>
                      <label className="flex items-center gap-2 font-semibold text-slate-700">
                        <input type="checkbox" checked={editingProd.posVisible} onChange={(e) => setEditingProd({ ...editingProd, posVisible: e.target.checked })} />
                        POS Visible
                      </label>
                      <label className="flex items-center gap-2 font-semibold text-slate-700">
                        <input type="checkbox" checked={editingProd.activeStatus} onChange={(e) => setEditingProd({ ...editingProd, activeStatus: e.target.checked })} />
                        Active
                      </label>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 text-xs">
                  <button type="button" onClick={() => setEditingProd(null)} className="px-4 py-2 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-100">
                    Cancel
                  </button>
                  <button type="submit" disabled={editSaving} className="px-5 py-2 rounded-lg bg-brand-green hover:bg-brand-green-dark text-white font-semibold disabled:opacity-50">
                    {editSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}

      {/* VIEW 2: GOVERNED CSV / EXCEL IMPORT */}
      {subView === 'import' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
                <Upload className="w-5 h-5 text-brand-green" /> Bulk Product Import (CSV / Excel Export)
              </div>
              <p className="text-slate-500 mt-0.5">
                Download the template, fill your products in Excel/Google Sheets, save as <code>.csv</code>, and upload below.
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={downloadSampleTemplate} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold">
                <Download className="w-3.5 h-3.5" /> Download Template CSV
              </button>
              <a href={`${API_BASE}/api/v1/catalog/export/csv`} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 text-brand-blue font-bold">
                <FileSpreadsheet className="w-3.5 h-3.5" /> Download Current Catalog
              </a>
            </div>
          </div>

          <label className="block border-2 border-dashed border-slate-300 hover:border-brand-green rounded-2xl p-6 text-center cursor-pointer bg-slate-50/70 hover:bg-emerald-50/30 transition">
            <Upload className="w-7 h-7 text-brand-green mx-auto mb-2" />
            <div className="font-bold text-sm text-slate-900">Click to Upload .CSV File</div>
            <div className="text-[11px] text-slate-500 mt-1">Automatically validates rows and generates a rejects report before saving</div>
            <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} className="hidden" />
          </label>

          <div>
            <label className="font-bold text-slate-700 block mb-1.5">Or Paste CSV Contents Directly</label>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="SKU,Parent Product ID,Barcode / GTIN,Product Name,Brand,Primary Category,Subcategory,Sub-subcategory,MRP (INR),POS Price (INR),Website Price (INR),Product Verified,Website Visible,POS Visible"
              className="w-full p-3 rounded-xl border border-slate-200 font-mono text-[11px] bg-slate-50 focus:bg-white focus:border-brand-green focus:outline-none"
            />
          </div>
          {/* Real-Time Client-Side Schema & Column Mapping Preview */}
          {liveCsvInspection && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-slate-800">
                  Live Schema &amp; Column Mapping ({liveCsvInspection.mapped.length}/{liveCsvInspection.detectedHeaders.length} columns matched • {liveCsvInspection.rowCount} data rows)
                </div>
                {liveCsvInspection.missingRequired.length > 0 ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">
                    Missing required: {liveCsvInspection.missingRequired.join(', ')}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                    ✓ Required columns present
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {liveCsvInspection.mapped.map((h) => (
                  <span key={h} className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-mono font-semibold">
                    ✓ {h}
                  </span>
                ))}
                {liveCsvInspection.unknown.map((h) => (
                  <span key={h} className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-mono font-semibold">
                    ? {h}
                  </span>
                ))}
              </div>
              {liveCsvInspection.sampleRows.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="p-2">SKU</th>
                        <th className="p-2">Product Name</th>
                        <th className="p-2">Brand</th>
                        <th className="p-2">Category</th>
                        <th className="p-2 text-right">MRP</th>
                        <th className="p-2 text-right">POS</th>
                        <th className="p-2 text-right">Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {liveCsvInspection.sampleRows.map((r, i) => (
                        <tr key={i}>
                          <td className="p-2 font-mono font-bold text-slate-900">{r['SKU'] || r.sku || '—'}</td>
                          <td className="p-2 truncate max-w-[200px]">{r['Product Name'] || r.name || '—'}</td>
                          <td className="p-2">{r['Brand'] || r.brandName || '—'}</td>
                          <td className="p-2 font-mono">{r['Primary Leaf ID'] || r['Sub-subcategory'] || r['Subcategory'] || '—'}</td>
                          <td className="p-2 text-right tabular-nums">{r['MRP (INR)'] || r.mrp || '0'}</td>
                          <td className="p-2 text-right tabular-nums">{r['POS Price (INR)'] || r.posPrice || '0'}</td>
                          <td className="p-2 text-right tabular-nums">{r['Opening Stock'] || r.openingStock || '0'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handlePreviewImport} className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold">
              1. Validate &amp; Preview Import
            </button>
            {importPreview?.validCount > 0 && (
              <button type="button" onClick={handleCommitImport} className="px-5 py-2.5 rounded-xl bg-brand-green hover:bg-brand-green-dark text-white font-bold shadow-sm">
                2. Commit {importPreview.validCount} Valid Rows
              </button>
            )}
          </div>

          {importPreview && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex gap-4 font-bold">
                <span className="text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Valid: {importPreview.validCount}</span>
                <span className="text-rose-700 flex items-center gap-1"><AlertCircle className="w-4 h-4" /> Rejected: {importPreview.rejectCount}</span>
              </div>
              {importPreview.rejects?.length > 0 && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                  <div className="font-bold text-rose-800">Rejects Report</div>
                  {importPreview.rejects.map((r: any) => (
                    <div key={r.rowNumber} className="text-rose-700">
                      Row {r.rowNumber} ({r.sku || 'no SKU'}): {r.errors.join('; ')}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: SUPPLIER SKU LINKS */}
      {subView === 'supplier_links' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveSupplierLink} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
              <Link2 className="w-5 h-5 text-brand-green" /> Link SKU to Supplier (One SKU, Multiple Suppliers)
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select required value={linkVariantId} onChange={(e) => setLinkVariantId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">Select Variant SKU...</option>
                {allVariants.map((v) => (
                  <option key={v.id} value={v.id}>{v.sku} — {v.productName}</option>
                ))}
              </select>
              <select required value={linkSupplierId} onChange={(e) => setLinkSupplierId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="">Select Supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.supplier_code ? `${s.supplier_code} — ` : ''}{s.name}</option>
                ))}
              </select>
              <input value={linkSupplierSku} onChange={(e) => setLinkSupplierSku(e.target.value)} placeholder="Supplier Item Code (optional)" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input type="number" step="any" value={linkQuotedCost} onChange={(e) => setLinkQuotedCost(e.target.value)} placeholder="Quoted Unit Cost (₹)" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input type="number" min={1} value={linkMoq} onChange={(e) => setLinkMoq(e.target.value)} placeholder="MOQ" className="px-3 py-2 rounded-xl border border-slate-200" />
              <input type="date" value={linkQuoteUntil} onChange={(e) => setLinkQuoteUntil(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200">
                <input type="checkbox" checked={linkPreferred} onChange={(e) => setLinkPreferred(e.target.checked)} />
                <span className="font-bold">Preferred Supplier</span>
              </label>
              <button type="submit" className="px-5 py-2 rounded-xl bg-brand-green text-white font-bold">
                Save Supplier Link
              </button>
            </div>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Vendor Code</th>
                  <th className="p-3">Quoted / Last Cost</th>
                  <th className="p-3">MOQ</th>
                  <th className="p-3">Preferred</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplierLinks.map((l) => (
                  <tr key={`${l.supplier_id}-${l.variant_id}`}>
                    <td className="p-3 font-mono font-bold">{l.sku}</td>
                    <td className="p-3">{l.supplier_code ? `${l.supplier_code} — ` : ''}{l.supplier_name}</td>
                    <td className="p-3 font-mono">{l.supplier_sku || '—'}</td>
                    <td className="p-3 font-bold">{formatINR(l.quoted_unit_cost ?? l.last_purchase_price)}</td>
                    <td className="p-3">{l.minimum_order_qty ?? 1}</td>
                    <td className="p-3">
                      {l.is_preferred ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                          <ShieldCheck className="w-3.5 h-3.5" /> Preferred
                        </span>
                      ) : (
                        <span className="text-slate-400">Secondary</span>
                      )}
                    </td>
                  </tr>
                ))}
                {supplierLinks.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">No supplier SKU links yet — links also auto-create when you post a GRN.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
