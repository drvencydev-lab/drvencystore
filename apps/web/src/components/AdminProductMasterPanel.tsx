'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Link2,
  PackagePlus,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { API_BASE, apiFetch, formatINR } from '@/lib/api';

interface AdminProductMasterPanelProps {
  token: string;
  products: any[];
  suppliers: any[];
  onRefresh: () => void;
  onStatus: (msg: string) => void;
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
}: AdminProductMasterPanelProps) {
  const [taxonomy, setTaxonomy] = useState<any>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [subView, setSubView] = useState<'master' | 'import' | 'supplier_links'>('master');
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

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
      onStatus(`Saved SKU ${sku.trim()} (${autoLeafId}).`);
      setSku('');
      setBarcode('');
      setName('');
      onRefresh();
    } catch (err: any) {
      setFormErr(err.message || 'Could not save product');
    } finally {
      setSaving(false);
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
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    return lines.slice(1).map((line) => {
      const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
      const obj: Record<string, any> = {};
      headers.forEach((h, i) => {
        obj[h] = vals[i] ?? '';
      });
      return obj;
    });
  };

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
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            ['master', 'Product Master (45-Field)'],
            ['import', 'Governed CSV / Excel Import'],
            ['supplier_links', 'Supplier SKU Links'],
          ].map(([key, lbl]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubView(key as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                subView === key
                  ? 'bg-brand-green text-white border-brand-green'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-brand-green'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <a
          href={`${API_BASE}/api/v1/catalog/export/csv`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-blue-soft text-brand-blue text-xs font-bold"
        >
          <FileSpreadsheet className="w-4 h-4" /> Export 28-Column Master CSV
        </a>
      </div>

      {/* VIEW 1: 45-FIELD PRODUCT MASTER */}
      {subView === 'master' && (
        <>
          <form onSubmit={submitProduct} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
                <PackagePlus className="w-5 h-5 text-brand-green" /> Add Product / Sellable SKU
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-brand-green-dark font-mono font-bold text-[11px]">
                Auto Primary Leaf ID: {autoLeafId || '—'}
              </span>
            </div>

            {formErr && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" /> {formErr}
              </div>
            )}

            {/* Section 1: Product Identity */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="font-semibold block mb-1">SKU *</label>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="DEMO-RENAL-2KG" className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono" />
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
                <input required type="number" step="any" value={mrp} onChange={(e) => setMrp(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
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

            <button disabled={saving} type="submit" className="px-6 py-2.5 rounded-full bg-brand-green text-white font-bold">
              {saving ? 'Saving...' : '+ Save Product Master'}
            </button>
          </form>

          {/* Product Master Table with Channel Controls */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="p-3">SKU / Leaf ID</th>
                  <th className="p-3">Product &amp; Brand</th>
                  <th className="p-3">MRP / POS / Web</th>
                  <th className="p-3">Channel Controls (Click to toggle)</th>
                  <th className="p-3">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono">
                      <div className="font-bold text-slate-900">{p.sku}</div>
                      <div className="text-[11px] text-emerald-700">{p.primary_leaf_id || p.category_slug || '—'}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.brand_name || '—'} • {(p.applicable_species_tags || []).join(', ')}
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div>MRP: <span className="font-bold">{formatINR(p.mrp ?? p.selling_price)}</span></div>
                      <div className="text-[11px] text-slate-600">
                        POS: {formatINR(p.pos_price ?? p.sale_price ?? p.selling_price)} • Web: {formatINR(p.website_price ?? p.sale_price ?? p.selling_price)}
                      </div>
                    </td>
                    <td className="p-3">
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
                    <td className="p-3 font-bold">
                      {(p.variants || []).reduce((s: number, v: any) => s + Number(v.stock_on_hand || 0), 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* VIEW 2: GOVERNED CSV / EXCEL IMPORT */}
      {subView === 'import' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2 font-display font-bold text-base text-slate-900">
            <Upload className="w-5 h-5 text-brand-green" /> Governed Product Master Import (Preview &amp; Rejects Report)
          </div>
          <p className="text-slate-500">
            Paste CSV exported from the <strong>Product entry</strong> sheet. Supports workbook headers (<code>SKU,Parent Product ID,Barcode / GTIN,Product Name,Brand,Primary Category,Subcategory,Sub-subcategory,MRP (INR),POS Price (INR),Website Price (INR),Product Verified,Website Visible,POS Visible</code>).
          </p>
          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="SKU,Parent Product ID,Barcode / GTIN,Product Name,Brand,Primary Category,Subcategory,Sub-subcategory,MRP (INR),POS Price (INR),Website Price (INR),Product Verified,Website Visible,POS Visible"
            className="w-full p-3 rounded-2xl border border-slate-200 font-mono text-[11px]"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handlePreviewImport} className="px-5 py-2.5 rounded-full bg-slate-900 text-white font-bold">
              1. Validate &amp; Preview Import
            </button>
            {importPreview?.validCount > 0 && (
              <button type="button" onClick={handleCommitImport} className="px-5 py-2.5 rounded-full bg-brand-green text-white font-bold">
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
