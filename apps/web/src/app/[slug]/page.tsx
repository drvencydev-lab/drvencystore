import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CatalogView } from '@/components/CatalogView';

const CATEGORY_ROUTE_MAP: Record<string, { title: string; subtitle: string; petType?: string; category?: string; offersOnly?: boolean; vetOnly?: boolean }> = {
  dogs: { title: 'Dog Store', subtitle: 'Breed-specific kibble, wet food, treats, toys & beds for dogs.', petType: 'dog' },
  cats: { title: 'Cat Store', subtitle: 'Complete dry & wet cat nutrition, litter, scratching toys & care.', petType: 'cat' },
  birds: { title: 'Bird Supplies', subtitle: 'Dust-free seed mixes, pellets, mineral blocks & cages.', petType: 'bird' },
  'dog-food': { title: 'Dog Food Online', subtitle: 'Puppy, adult & senior dog nutrition from Royal Canin, Farmina & Pedigree.', petType: 'dog', category: 'dog-food' },
  'cat-food': { title: 'Cat Food Online', subtitle: 'Dry kibble & gravy pouches from Whiskas, Sheba, Me-O & Royal Canin.', petType: 'cat', category: 'cat-food' },
  'bird-food': { title: 'Bird Food Online', subtitle: 'Balanced seed & pellet blends for budgies, cockatiels & parrots.', petType: 'bird', category: 'bird-food' },
  treats: { title: 'Pet Treats & Chews', subtitle: 'Training jerky, dental sticks & healthy meat rewards.', category: 'treats' },
  'veterinary-diets': { title: 'Veterinary Diets', subtitle: 'Clinical & therapeutic nutrition curated by Dr. Venky’s.', category: 'veterinary-diets', vetOnly: true },
  grooming: { title: 'Pet Grooming', subtitle: 'pH-balanced shampoos, wipes, brushes & coat care.', category: 'grooming' },
  healthcare: { title: 'Pet Healthcare & Supplements', subtitle: 'Topical sprays, dewormers, vitamins & skin care.', category: 'healthcare' },
  accessories: { title: 'Pet Accessories', subtitle: 'Stainless steel bowls, feeders & everyday essentials.', category: 'accessories' },
  toys: { title: 'Pet Toys', subtitle: 'Interactive balls, chew toys & feline enrichment.', category: 'toys' },
  beds: { title: 'Pet Beds & Comfort', subtitle: 'Orthopedic memory foam beds & washable mats.', category: 'beds' },
  'collars-and-leashes': { title: 'Collars & Leashes', subtitle: 'Reflective collars, harnesses & durable walking leashes.', category: 'collars-and-leashes' },
  offers: { title: 'Special Offers & Deals', subtitle: 'Save on top pet nutrition & accessories.', offersOnly: true },
};

export default async function DynamicCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cfg = CATEGORY_ROUTE_MAP[slug];
  if (!cfg) notFound();

  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading...</div>}>
      <CatalogView
        title={cfg.title}
        subtitle={cfg.subtitle}
        defaultPetType={cfg.petType || 'all'}
        defaultCategory={cfg.category || ''}
        offersOnly={cfg.offersOnly}
        vetOnly={cfg.vetOnly}
      />
    </Suspense>
  );
}
