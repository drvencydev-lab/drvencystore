import React, { Suspense } from 'react';
import { CatalogView } from '@/components/CatalogView';

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading store...</div>}>
      <CatalogView
        title="Shop All Pet Supplies"
        subtitle="1,200+ veterinary-curated foods, treats, grooming & healthcare essentials."
      />
    </Suspense>
  );
}
