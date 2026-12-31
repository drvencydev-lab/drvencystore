import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CatalogView } from '@/components/CatalogView';

const CATEGORY_ROUTE_MAP: Record<
  string,
  {
    title: string;
    subtitle: string;
    petType?: string;
    category?: string;
    menuType?: 'veterinary_diets' | 'pharmacy';
    offersOnly?: boolean;
    vetOnly?: boolean;
  }
> = {
  dogs: {
    title: 'Dog Store',
    subtitle: 'All 11 Dog groups — Food, Treats, Vet Diets, Pharmacy, Supplements, Accessories, Toys, Clothing, Grooming, Hygiene & Dental.',
    petType: 'dog',
  },
  cats: {
    title: 'Cat Store',
    subtitle: 'All 13 Cat groups — Food, Treats, Vet Diets, Pharmacy, Supplements, Litter & Toileting, Scratchers & Furniture, Toys & Care.',
    petType: 'cat',
  },
  'veterinary-diets': {
    title: 'Veterinary Diets',
    subtitle: 'Browse 14 verified condition-wise clinical diets for Dogs & Cats, curated by Dr. Venky’s veterinary team.',
    menuType: 'veterinary_diets',
  },
  pharmacy: {
    title: 'Veterinary Pharmacy',
    subtitle: '15 medicine-group collections across Dogs & Cats — eligible, verified & expiry-controlled veterinary medicines.',
    menuType: 'pharmacy',
  },
  healthcare: {
    title: 'Veterinary Pharmacy & Healthcare',
    subtitle: '15 medicine-group collections across Dogs & Cats — dewormers, flea & tick, dermatology, eye/ear & wound care.',
    menuType: 'pharmacy',
  },
  'dog-food': { title: 'Dog Food Online', subtitle: 'Dry kibble, wet pouches, fresh, freeze-dried & starter dog nutrition.', petType: 'dog', category: 'DOG-FOOD' },
  'cat-food': { title: 'Cat Food Online', subtitle: 'Complete dry kibble, wet gravy pouches, toppers & kitten formulas.', petType: 'cat', category: 'CAT-FOOD' },
  treats: { title: 'Pet Treats & Chews', subtitle: 'Training jerky, biscuits, dental chews & lickable cat treats.', category: 'treats' },
  grooming: { title: 'Pet Grooming', subtitle: 'pH-balanced shampoos, conditioners, brushes, wipes & coat care.', category: 'grooming' },
  accessories: { title: 'Pet Accessories', subtitle: 'Beds, bowls, fountains, collars, leashes, carriers & feeding gear.', category: 'accessories' },
  toys: { title: 'Pet Toys', subtitle: 'Chew toys, fetch balls, catnip wands & interactive puzzles.', category: 'toys' },
  beds: { title: 'Pet Beds & Comfort', subtitle: 'Orthopedic memory foam beds & washable mats.', category: 'beds' },
  'collars-and-leashes': { title: 'Collars & Leashes', subtitle: 'Reflective collars, harnesses & durable walking leashes.', category: 'collars-and-leashes' },
  offers: { title: 'Special Offers & Deals', subtitle: 'Save on top pet nutrition & veterinary essentials.', offersOnly: true },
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
        menuType={cfg.menuType}
        offersOnly={cfg.offersOnly}
        vetOnly={cfg.vetOnly}
      />
    </Suspense>
  );
}
