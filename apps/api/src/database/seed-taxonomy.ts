import type { DbClient } from './database.service';

export interface SubcategoryDef {
  code: string;
  name: string;
  leaves: Array<[code: string, name: string]>;
}

export interface CategoryRootDef {
  code: string;
  name: string;
  petType: 'dog' | 'cat';
  speciesLabel: 'Dogs' | 'Cats';
  subcategories: SubcategoryDef[];
}

export const TAXONOMY_TREE: CategoryRootDef[] = [
  {
    code: 'DOG',
    name: 'Dogs',
    petType: 'dog',
    speciesLabel: 'Dogs',
    subcategories: [
      {
        code: 'DOG-FOOD',
        name: 'Dog Food',
        leaves: [
          ['DOG-FOOD-001', 'Dry Food (Kibble)'],
          ['DOG-FOOD-002', 'Wet Food (Cans, Pouches, Trays)'],
          ['DOG-FOOD-003', 'Semi-Moist Food'],
          ['DOG-FOOD-004', 'Fresh & Cooked Food'],
          ['DOG-FOOD-005', 'Frozen & Raw Food'],
          ['DOG-FOOD-006', 'Freeze-Dried Food'],
          ['DOG-FOOD-007', 'Air-Dried & Dehydrated Food'],
          ['DOG-FOOD-008', 'Food Toppers & Broths'],
          ['DOG-FOOD-009', 'Starter & Weaning Food'],
          ['DOG-FOOD-010', 'Milk Replacers'],
        ],
      },
      {
        code: 'DOG-TRT',
        name: 'Treats & Chews',
        leaves: [
          ['DOG-TRT-001', 'Biscuits & Cookies'],
          ['DOG-TRT-002', 'Training Treats'],
          ['DOG-TRT-003', 'Jerky & Meat Treats'],
          ['DOG-TRT-004', 'Dental Chews'],
          ['DOG-TRT-005', 'Natural Animal Chews'],
          ['DOG-TRT-006', 'Vegetable Chews'],
          ['DOG-TRT-007', 'Soft & Creamy Treats'],
          ['DOG-TRT-008', 'Freeze-Dried Treats'],
          ['DOG-TRT-009', 'Long-Lasting Chews'],
        ],
      },
      {
        code: 'DOG-VD',
        name: 'Veterinary Diets',
        leaves: [
          ['DOG-VD-001', 'Renal & Kidney'],
          ['DOG-VD-002', 'Cardiac'],
          ['DOG-VD-003', 'Hepatic & Liver'],
          ['DOG-VD-004', 'Gastrointestinal'],
          ['DOG-VD-005', 'Gastrointestinal Low Fat'],
          ['DOG-VD-006', 'Hypoallergenic'],
          ['DOG-VD-007', 'Anallergenic'],
          ['DOG-VD-008', 'Urinary'],
          ['DOG-VD-009', 'Diabetic'],
          ['DOG-VD-010', 'Weight Management & Satiety'],
          ['DOG-VD-011', 'Mobility & Joint'],
          ['DOG-VD-012', 'Recovery & Critical Care'],
          ['DOG-VD-013', 'Dermatology & Skin Support'],
          ['DOG-VD-014', 'Other Veterinary Diets'],
        ],
      },
      {
        code: 'DOG-PH',
        name: 'Pharmacy',
        leaves: [
          ['DOG-PH-001', 'Dewormers & Internal Parasite Control'],
          ['DOG-PH-002', 'Flea & Tick Control'],
          ['DOG-PH-003', 'Skin & Dermatology'],
          ['DOG-PH-004', 'Eye Care'],
          ['DOG-PH-005', 'Ear Care'],
          ['DOG-PH-006', 'Wound Care & Antiseptics'],
          ['DOG-PH-007', 'Gastrointestinal Medicines'],
          ['DOG-PH-008', 'Respiratory Medicines'],
          ['DOG-PH-009', 'Cardiac Medicines'],
          ['DOG-PH-010', 'Renal & Urinary Medicines'],
          ['DOG-PH-011', 'Endocrine Medicines'],
          ['DOG-PH-012', 'Pain & Anti-Inflammatory Medicines'],
          ['DOG-PH-013', 'Antibiotics & Antimicrobials'],
          ['DOG-PH-014', 'Neurology Medicines'],
          ['DOG-PH-015', 'Other Medicines'],
        ],
      },
      {
        code: 'DOG-SUP',
        name: 'Supplements',
        leaves: [
          ['DOG-SUP-001', 'Joint & Mobility Support'],
          ['DOG-SUP-002', 'Skin & Coat Support'],
          ['DOG-SUP-003', 'Digestive Support & Probiotics'],
          ['DOG-SUP-004', 'Liver Support'],
          ['DOG-SUP-005', 'Renal & Urinary Support'],
          ['DOG-SUP-006', 'Cardiac Support'],
          ['DOG-SUP-007', 'Multivitamins & Minerals'],
          ['DOG-SUP-008', 'Calcium & Bone Support'],
          ['DOG-SUP-009', 'Immune Support'],
          ['DOG-SUP-010', 'Calming Support'],
          ['DOG-SUP-011', 'Growth & Recovery Support'],
          ['DOG-SUP-012', 'Other Supplements'],
        ],
      },
      {
        code: 'DOG-ACC',
        name: 'Accessories',
        leaves: [
          ['DOG-ACC-001', 'Beds & Mats'],
          ['DOG-ACC-002', 'Bowls & Feeders'],
          ['DOG-ACC-003', 'Water Dispensers & Fountains'],
          ['DOG-ACC-004', 'Collars'],
          ['DOG-ACC-005', 'Leashes'],
          ['DOG-ACC-006', 'Harnesses'],
          ['DOG-ACC-007', 'Crates & Kennels'],
          ['DOG-ACC-008', 'Carriers & Travel Bags'],
          ['DOG-ACC-009', 'Car Travel & Safety'],
          ['DOG-ACC-010', 'Muzzles'],
          ['DOG-ACC-011', 'Training & Safety Accessories'],
          ['DOG-ACC-012', 'ID Tags'],
          ['DOG-ACC-013', 'Steps & Ramps'],
          ['DOG-ACC-014', 'Storage & Feeding Accessories'],
        ],
      },
      {
        code: 'DOG-TOY',
        name: 'Toys',
        leaves: [
          ['DOG-TOY-001', 'Chew Toys'],
          ['DOG-TOY-002', 'Balls & Fetch Toys'],
          ['DOG-TOY-003', 'Rope & Tug Toys'],
          ['DOG-TOY-004', 'Squeaky Toys'],
          ['DOG-TOY-005', 'Plush Toys'],
          ['DOG-TOY-006', 'Puzzle & Interactive Toys'],
          ['DOG-TOY-007', 'Treat-Dispensing Toys'],
          ['DOG-TOY-008', 'Outdoor Toys'],
        ],
      },
      {
        code: 'DOG-CLT',
        name: 'Clothing',
        leaves: [
          ['DOG-CLT-001', 'T-Shirts & Dresses'],
          ['DOG-CLT-002', 'Sweaters & Jackets'],
          ['DOG-CLT-003', 'Raincoats'],
          ['DOG-CLT-004', 'Shoes & Boots'],
          ['DOG-CLT-005', 'Bandanas & Fashion Accessories'],
          ['DOG-CLT-006', 'Protective & Recovery Clothing'],
        ],
      },
      {
        code: 'DOG-GRM',
        name: 'Grooming',
        leaves: [
          ['DOG-GRM-001', 'Shampoos'],
          ['DOG-GRM-002', 'Conditioners'],
          ['DOG-GRM-003', 'Brushes & Combs'],
          ['DOG-GRM-004', 'Nail Clippers & Grinders'],
          ['DOG-GRM-005', 'Hair Clippers & Scissors'],
          ['DOG-GRM-006', 'Grooming Wipes'],
          ['DOG-GRM-007', 'Coat Sprays & Perfumes'],
          ['DOG-GRM-008', 'Towels & Bath Accessories'],
          ['DOG-GRM-009', 'Paw & Nose Care'],
          ['DOG-GRM-010', 'Grooming Tools & Kits'],
        ],
      },
      {
        code: 'DOG-HYG',
        name: 'Hygiene & Cleaning',
        leaves: [
          ['DOG-HYG-001', 'Puppy Pads & Training Pads'],
          ['DOG-HYG-002', 'Diapers & Belly Bands'],
          ['DOG-HYG-003', 'Waste Bags & Dispensers'],
          ['DOG-HYG-004', 'Stain & Odour Removers'],
          ['DOG-HYG-005', 'Pet-Safe Surface Cleaners'],
          ['DOG-HYG-006', 'Sanitation Accessories'],
        ],
      },
      {
        code: 'DOG-DEN',
        name: 'Dental Care',
        leaves: [
          ['DOG-DEN-001', 'Toothbrushes'],
          ['DOG-DEN-002', 'Toothpaste'],
          ['DOG-DEN-003', 'Dental Gels'],
          ['DOG-DEN-004', 'Oral Rinses & Water Additives'],
          ['DOG-DEN-005', 'Dental Hygiene Kits'],
        ],
      },
    ],
  },
  {
    code: 'CAT',
    name: 'Cats',
    petType: 'cat',
    speciesLabel: 'Cats',
    subcategories: [
      {
        code: 'CAT-FOOD',
        name: 'Cat Food',
        leaves: [
          ['CAT-FOOD-001', 'Dry Food (Kibble)'],
          ['CAT-FOOD-002', 'Wet Food (Cans, Pouches, Trays)'],
          ['CAT-FOOD-003', 'Semi-Moist Food'],
          ['CAT-FOOD-004', 'Fresh & Cooked Food'],
          ['CAT-FOOD-005', 'Frozen & Raw Food'],
          ['CAT-FOOD-006', 'Freeze-Dried Food'],
          ['CAT-FOOD-007', 'Air-Dried & Dehydrated Food'],
          ['CAT-FOOD-008', 'Food Toppers & Broths'],
          ['CAT-FOOD-009', 'Starter & Weaning Food'],
          ['CAT-FOOD-010', 'Milk Replacers'],
        ],
      },
      {
        code: 'CAT-TRT',
        name: 'Treats & Chews',
        leaves: [
          ['CAT-TRT-001', 'Crunchy Treats'],
          ['CAT-TRT-002', 'Soft & Creamy Treats'],
          ['CAT-TRT-003', 'Lickable Treats'],
          ['CAT-TRT-004', 'Jerky & Meat Treats'],
          ['CAT-TRT-005', 'Dental Treats'],
          ['CAT-TRT-006', 'Freeze-Dried Treats'],
          ['CAT-TRT-007', 'Training Treats'],
          ['CAT-TRT-008', 'Catnip & Silvervine Treats'],
        ],
      },
      {
        code: 'CAT-VD',
        name: 'Veterinary Diets',
        leaves: [
          ['CAT-VD-001', 'Renal & Kidney'],
          ['CAT-VD-002', 'Cardiac'],
          ['CAT-VD-003', 'Hepatic & Liver'],
          ['CAT-VD-004', 'Gastrointestinal'],
          ['CAT-VD-005', 'Hypoallergenic'],
          ['CAT-VD-006', 'Anallergenic'],
          ['CAT-VD-007', 'Urinary'],
          ['CAT-VD-008', 'Diabetic'],
          ['CAT-VD-009', 'Weight Management & Satiety'],
          ['CAT-VD-010', 'Mobility & Joint'],
          ['CAT-VD-011', 'Recovery & Critical Care'],
          ['CAT-VD-012', 'Dermatology & Skin Support'],
          ['CAT-VD-013', 'Other Veterinary Diets'],
        ],
      },
      {
        code: 'CAT-PH',
        name: 'Pharmacy',
        leaves: [
          ['CAT-PH-001', 'Dewormers & Internal Parasite Control'],
          ['CAT-PH-002', 'Flea & Tick Control'],
          ['CAT-PH-003', 'Skin & Dermatology'],
          ['CAT-PH-004', 'Eye Care'],
          ['CAT-PH-005', 'Ear Care'],
          ['CAT-PH-006', 'Wound Care & Antiseptics'],
          ['CAT-PH-007', 'Gastrointestinal Medicines'],
          ['CAT-PH-008', 'Respiratory Medicines'],
          ['CAT-PH-009', 'Cardiac Medicines'],
          ['CAT-PH-010', 'Renal & Urinary Medicines'],
          ['CAT-PH-011', 'Endocrine Medicines'],
          ['CAT-PH-012', 'Pain & Anti-Inflammatory Medicines'],
          ['CAT-PH-013', 'Antibiotics & Antimicrobials'],
          ['CAT-PH-014', 'Neurology Medicines'],
          ['CAT-PH-015', 'Other Medicines'],
        ],
      },
      {
        code: 'CAT-SUP',
        name: 'Supplements',
        leaves: [
          ['CAT-SUP-001', 'Joint & Mobility Support'],
          ['CAT-SUP-002', 'Skin & Coat Support'],
          ['CAT-SUP-003', 'Digestive Support & Probiotics'],
          ['CAT-SUP-004', 'Liver Support'],
          ['CAT-SUP-005', 'Renal & Urinary Support'],
          ['CAT-SUP-006', 'Cardiac Support'],
          ['CAT-SUP-007', 'Multivitamins & Minerals'],
          ['CAT-SUP-008', 'Calcium & Bone Support'],
          ['CAT-SUP-009', 'Immune Support'],
          ['CAT-SUP-010', 'Calming Support'],
          ['CAT-SUP-011', 'Growth & Recovery Support'],
          ['CAT-SUP-012', 'Hairball Support'],
          ['CAT-SUP-013', 'Other Supplements'],
        ],
      },
      {
        code: 'CAT-ACC',
        name: 'Accessories',
        leaves: [
          ['CAT-ACC-001', 'Beds & Mats'],
          ['CAT-ACC-002', 'Bowls & Feeders'],
          ['CAT-ACC-003', 'Water Dispensers & Fountains'],
          ['CAT-ACC-004', 'Collars & ID Tags'],
          ['CAT-ACC-005', 'Leashes & Harnesses'],
          ['CAT-ACC-006', 'Carriers & Travel Bags'],
          ['CAT-ACC-007', 'Crates & Enclosures'],
          ['CAT-ACC-008', 'Car Travel & Safety'],
          ['CAT-ACC-009', 'Feeding Mats'],
          ['CAT-ACC-010', 'Storage & Feeding Accessories'],
          ['CAT-ACC-011', 'Window Perches & Hammocks'],
        ],
      },
      {
        code: 'CAT-TOY',
        name: 'Toys',
        leaves: [
          ['CAT-TOY-001', 'Balls & Chase Toys'],
          ['CAT-TOY-002', 'Wands & Teasers'],
          ['CAT-TOY-003', 'Catnip & Silvervine Toys'],
          ['CAT-TOY-004', 'Plush & Kicker Toys'],
          ['CAT-TOY-005', 'Interactive & Puzzle Toys'],
          ['CAT-TOY-006', 'Treat-Dispensing Toys'],
          ['CAT-TOY-007', 'Tunnels & Pop-Up Toys'],
          ['CAT-TOY-008', 'Electronic Toys'],
        ],
      },
      {
        code: 'CAT-CLT',
        name: 'Clothing',
        leaves: [
          ['CAT-CLT-001', 'T-Shirts & Dresses'],
          ['CAT-CLT-002', 'Sweaters & Jackets'],
          ['CAT-CLT-003', 'Bandanas & Fashion Accessories'],
          ['CAT-CLT-004', 'Protective & Recovery Clothing'],
        ],
      },
      {
        code: 'CAT-GRM',
        name: 'Grooming',
        leaves: [
          ['CAT-GRM-001', 'Shampoos'],
          ['CAT-GRM-002', 'Conditioners'],
          ['CAT-GRM-003', 'Brushes & Combs'],
          ['CAT-GRM-004', 'Nail Clippers & Grinders'],
          ['CAT-GRM-005', 'Hair Clippers & Scissors'],
          ['CAT-GRM-006', 'Grooming Wipes'],
          ['CAT-GRM-007', 'Coat Sprays'],
          ['CAT-GRM-008', 'Towels & Bath Accessories'],
          ['CAT-GRM-009', 'De-shedding & Dematting Tools'],
          ['CAT-GRM-010', 'Grooming Tools & Kits'],
        ],
      },
      {
        code: 'CAT-HYG',
        name: 'Hygiene & Cleaning',
        leaves: [
          ['CAT-HYG-001', 'Stain & Odour Removers'],
          ['CAT-HYG-002', 'Pet-Safe Surface Cleaners'],
          ['CAT-HYG-003', 'Waste Bags & Dispensers'],
          ['CAT-HYG-004', 'Diapers & Absorbent Pads'],
          ['CAT-HYG-005', 'Sanitation Accessories'],
        ],
      },
      {
        code: 'CAT-DEN',
        name: 'Dental Care',
        leaves: [
          ['CAT-DEN-001', 'Toothbrushes'],
          ['CAT-DEN-002', 'Toothpaste'],
          ['CAT-DEN-003', 'Dental Gels'],
          ['CAT-DEN-004', 'Oral Rinses & Water Additives'],
          ['CAT-DEN-005', 'Dental Hygiene Kits'],
        ],
      },
      {
        code: 'CAT-LIT',
        name: 'Litter & Toileting',
        leaves: [
          ['CAT-LIT-001', 'Clumping Clay Litter'],
          ['CAT-LIT-002', 'Non-Clumping Clay Litter'],
          ['CAT-LIT-003', 'Silica Crystal Litter'],
          ['CAT-LIT-004', 'Tofu & Plant-Based Litter'],
          ['CAT-LIT-005', 'Wood & Paper Pellet Litter'],
          ['CAT-LIT-006', 'Mixed & Other Litter'],
          ['CAT-LIT-007', 'Litter Trays & Boxes'],
          ['CAT-LIT-008', 'Self-Cleaning Litter Boxes'],
          ['CAT-LIT-009', 'Litter Scoops'],
          ['CAT-LIT-010', 'Litter Mats'],
          ['CAT-LIT-011', 'Litter Liners & Deodorizers'],
          ['CAT-LIT-012', 'Litter Disposal Accessories'],
        ],
      },
      {
        code: 'CAT-SCR',
        name: 'Scratchers & Cat Furniture',
        leaves: [
          ['CAT-SCR-001', 'Scratching Posts'],
          ['CAT-SCR-002', 'Scratching Pads & Boards'],
          ['CAT-SCR-003', 'Cat Trees & Towers'],
          ['CAT-SCR-004', 'Cat Condos & Hideaways'],
          ['CAT-SCR-005', 'Wall-Mounted Cat Furniture'],
          ['CAT-SCR-006', 'Furniture Protectors'],
        ],
      },
    ],
  },
];

export const VETERINARY_DIET_COLLECTIONS: Array<{
  name: string;
  dogLeaf: string | null;
  catLeaf: string | null;
  species: string[];
}> = [
  { name: 'Renal & Kidney', dogLeaf: 'DOG-VD-001', catLeaf: 'CAT-VD-001', species: ['Dogs', 'Cats'] },
  { name: 'Cardiac', dogLeaf: 'DOG-VD-002', catLeaf: 'CAT-VD-002', species: ['Dogs', 'Cats'] },
  { name: 'Hepatic & Liver', dogLeaf: 'DOG-VD-003', catLeaf: 'CAT-VD-003', species: ['Dogs', 'Cats'] },
  { name: 'Gastrointestinal', dogLeaf: 'DOG-VD-004', catLeaf: 'CAT-VD-004', species: ['Dogs', 'Cats'] },
  { name: 'Gastrointestinal Low Fat', dogLeaf: 'DOG-VD-005', catLeaf: null, species: ['Dogs'] },
  { name: 'Hypoallergenic', dogLeaf: 'DOG-VD-006', catLeaf: 'CAT-VD-005', species: ['Dogs', 'Cats'] },
  { name: 'Anallergenic', dogLeaf: 'DOG-VD-007', catLeaf: 'CAT-VD-006', species: ['Dogs', 'Cats'] },
  { name: 'Urinary', dogLeaf: 'DOG-VD-008', catLeaf: 'CAT-VD-007', species: ['Dogs', 'Cats'] },
  { name: 'Diabetic', dogLeaf: 'DOG-VD-009', catLeaf: 'CAT-VD-008', species: ['Dogs', 'Cats'] },
  { name: 'Weight Management & Satiety', dogLeaf: 'DOG-VD-010', catLeaf: 'CAT-VD-009', species: ['Dogs', 'Cats'] },
  { name: 'Mobility & Joint', dogLeaf: 'DOG-VD-011', catLeaf: 'CAT-VD-010', species: ['Dogs', 'Cats'] },
  { name: 'Recovery & Critical Care', dogLeaf: 'DOG-VD-012', catLeaf: 'CAT-VD-011', species: ['Dogs', 'Cats'] },
  { name: 'Dermatology & Skin Support', dogLeaf: 'DOG-VD-013', catLeaf: 'CAT-VD-012', species: ['Dogs', 'Cats'] },
  { name: 'Other Veterinary Diets', dogLeaf: 'DOG-VD-014', catLeaf: 'CAT-VD-013', species: ['Dogs', 'Cats'] },
];

export const PHARMACY_COLLECTIONS: Array<{
  name: string;
  dogLeaf: string;
  catLeaf: string;
  species: string[];
}> = [
  { name: 'Dewormers & Internal Parasite Control', dogLeaf: 'DOG-PH-001', catLeaf: 'CAT-PH-001', species: ['Dogs', 'Cats'] },
  { name: 'Flea & Tick Control', dogLeaf: 'DOG-PH-002', catLeaf: 'CAT-PH-002', species: ['Dogs', 'Cats'] },
  { name: 'Skin & Dermatology', dogLeaf: 'DOG-PH-003', catLeaf: 'CAT-PH-003', species: ['Dogs', 'Cats'] },
  { name: 'Eye Care', dogLeaf: 'DOG-PH-004', catLeaf: 'CAT-PH-004', species: ['Dogs', 'Cats'] },
  { name: 'Ear Care', dogLeaf: 'DOG-PH-005', catLeaf: 'CAT-PH-005', species: ['Dogs', 'Cats'] },
  { name: 'Wound Care & Antiseptics', dogLeaf: 'DOG-PH-006', catLeaf: 'CAT-PH-006', species: ['Dogs', 'Cats'] },
  { name: 'Gastrointestinal Medicines', dogLeaf: 'DOG-PH-007', catLeaf: 'CAT-PH-007', species: ['Dogs', 'Cats'] },
  { name: 'Respiratory Medicines', dogLeaf: 'DOG-PH-008', catLeaf: 'CAT-PH-008', species: ['Dogs', 'Cats'] },
  { name: 'Cardiac Medicines', dogLeaf: 'DOG-PH-009', catLeaf: 'CAT-PH-009', species: ['Dogs', 'Cats'] },
  { name: 'Renal & Urinary Medicines', dogLeaf: 'DOG-PH-010', catLeaf: 'CAT-PH-010', species: ['Dogs', 'Cats'] },
  { name: 'Endocrine Medicines', dogLeaf: 'DOG-PH-011', catLeaf: 'CAT-PH-011', species: ['Dogs', 'Cats'] },
  { name: 'Pain & Anti-Inflammatory Medicines', dogLeaf: 'DOG-PH-012', catLeaf: 'CAT-PH-012', species: ['Dogs', 'Cats'] },
  { name: 'Antibiotics & Antimicrobials', dogLeaf: 'DOG-PH-013', catLeaf: 'CAT-PH-013', species: ['Dogs', 'Cats'] },
  { name: 'Neurology Medicines', dogLeaf: 'DOG-PH-014', catLeaf: 'CAT-PH-014', species: ['Dogs', 'Cats'] },
  { name: 'Other Medicines', dogLeaf: 'DOG-PH-015', catLeaf: 'CAT-PH-015', species: ['Dogs', 'Cats'] },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Idempotently seeds the full 3-level Dog (11 subcats / 109 leaves) & Cat (13 subcats / 120 leaves)
 * taxonomy, 14 Veterinary Diet collections, 15 Pharmacy collections, and backfills existing seeded
 * products + suppliers so POS, Inventory, and Storefront are immediately aligned with the workbook.
 */
export async function seedTaxonomyAndBackfill(db: DbClient): Promise<void> {
  // 1. Seed 3-level categories
  let rootOrder = 100;
  for (const root of TAXONOMY_TREE) {
    rootOrder += 1;
    const rootSlug = root.code.toLowerCase();
    const rootRes = await db.query<{ id: string }>(
      `INSERT INTO categories (code, name, slug, pet_type, level, species_scope, sort_order, is_featured, is_active)
       VALUES ($1, $2, $3, $4, 1, $5, $6, TRUE, TRUE)
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, level = 1, species_scope = EXCLUDED.species_scope, is_active = TRUE
       RETURNING id`,
      [root.code, root.name, rootSlug, root.petType, [root.speciesLabel], rootOrder],
    );
    const rootId = rootRes.rows[0].id;

    let subOrder = 0;
    for (const sub of root.subcategories) {
      subOrder += 1;
      const subSlug = `${root.petType}-${slugify(sub.name)}-${sub.code.toLowerCase()}`;
      const subRes = await db.query<{ id: string }>(
        `INSERT INTO categories (parent_id, code, name, slug, pet_type, level, species_scope, sort_order, is_featured, is_active)
         VALUES ($1, $2, $3, $4, $5, 2, $6, $7, TRUE, TRUE)
         ON CONFLICT (code) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name, level = 2, species_scope = EXCLUDED.species_scope, is_active = TRUE
         RETURNING id`,
        [rootId, sub.code, sub.name, subSlug, root.petType, [root.speciesLabel], subOrder],
      );
      const subId = subRes.rows[0].id;

      let leafOrder = 0;
      for (const [leafCode, leafName] of sub.leaves) {
        leafOrder += 1;
        const leafSlug = `${leafCode.toLowerCase()}-${slugify(leafName)}`;
        await db.query(
          `INSERT INTO categories (parent_id, code, name, slug, pet_type, level, species_scope, sort_order, is_featured, is_active)
           VALUES ($1, $2, $3, $4, $5, 3, $6, $7, FALSE, TRUE)
           ON CONFLICT (code) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name, level = 3, species_scope = EXCLUDED.species_scope, is_active = TRUE`,
          [subId, leafCode, leafName, leafSlug, root.petType, [root.speciesLabel], leafOrder],
        );
      }
    }
  }

  // 2. Seed Veterinary Diets (14) and Pharmacy (15) main-menu collections
  for (let i = 0; i < VETERINARY_DIET_COLLECTIONS.length; i++) {
    const c = VETERINARY_DIET_COLLECTIONS[i];
    await db.query(
      `INSERT INTO menu_collections (menu_type, name, slug, dog_leaf_code, cat_leaf_code, species_available, condition_tag, sort_order, is_active)
       VALUES ('veterinary_diets', $1, $2, $3, $4, $5, $6, $7, TRUE)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name, dog_leaf_code = EXCLUDED.dog_leaf_code, cat_leaf_code = EXCLUDED.cat_leaf_code,
         species_available = EXCLUDED.species_available, condition_tag = EXCLUDED.condition_tag, sort_order = EXCLUDED.sort_order`,
      [c.name, `vd-${slugify(c.name)}`, c.dogLeaf, c.catLeaf, c.species, c.name, i + 1],
    );
  }

  for (let i = 0; i < PHARMACY_COLLECTIONS.length; i++) {
    const c = PHARMACY_COLLECTIONS[i];
    await db.query(
      `INSERT INTO menu_collections (menu_type, name, slug, dog_leaf_code, cat_leaf_code, species_available, condition_tag, sort_order, is_active)
       VALUES ('pharmacy', $1, $2, $3, $4, $5, $6, $7, TRUE)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name, dog_leaf_code = EXCLUDED.dog_leaf_code, cat_leaf_code = EXCLUDED.cat_leaf_code,
         species_available = EXCLUDED.species_available, condition_tag = EXCLUDED.condition_tag, sort_order = EXCLUDED.sort_order`,
      [c.name, `ph-${slugify(c.name)}`, c.dogLeaf, c.catLeaf, c.species, c.name, i + 1],
    );
  }

  // 3. Backfill supplier codes for existing seeded suppliers
  await db.query(`
    WITH numbered AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC, name ASC) AS rn
      FROM suppliers
      WHERE supplier_code IS NULL
    )
    UPDATE suppliers s
    SET supplier_code = 'SUP-' || LPAD(n.rn::text, 3, '0')
    FROM numbered n
    WHERE s.id = n.id
  `);

  // 4. Backfill existing seeded products into the new 45-field master & taxonomy codes (only where primary_leaf_id is NULL)
  const productMappings: Record<
    string,
    {
      cat: string;
      sub: string;
      leaf: string;
      species: string[];
      lifeStage?: string;
      breedSize?: string;
      foodFormat?: string;
      healthConditions?: string[];
      packVal?: number;
      packUnit?: string;
      rxCheck?: string;
      form?: string;
      extraLinks?: Array<{ leaf: string; species: string; purpose: string }>;
    }
  > = {
    'DV-1001': { cat: 'DOG', sub: 'DOG-FOOD', leaf: 'DOG-FOOD-001', species: ['Dogs'], lifeStage: 'Adult', breedSize: 'Large / Maxi', foodFormat: 'Dry', healthConditions: ['Weight Management & Satiety'], packVal: 3, packUnit: 'kg', form: 'Bag' },
    'DV-1002': { cat: 'DOG', sub: 'DOG-FOOD', leaf: 'DOG-FOOD-001', species: ['Dogs'], lifeStage: 'Adult', breedSize: 'Large / Maxi', foodFormat: 'Dry', packVal: 3, packUnit: 'kg', form: 'Bag' },
    'DV-1003': { cat: 'DOG', sub: 'DOG-VD', leaf: 'DOG-VD-006', species: ['Dogs'], lifeStage: 'Adult', breedSize: 'All Breeds', foodFormat: 'Dry', healthConditions: ['Hypoallergenic'], packVal: 2, packUnit: 'kg', rxCheck: 'Vet Recommended', form: 'Bag' },
    'DV-1004': { cat: 'DOG', sub: 'DOG-PH', leaf: 'DOG-PH-003', species: ['Dogs', 'Cats'], lifeStage: 'All Stages', packVal: 100, packUnit: 'ml', rxCheck: 'Review Required', form: 'Spray Bottle', extraLinks: [{ leaf: 'CAT-PH-003', species: 'Cats', purpose: 'Dual-species dermatology spray' }] },
    'DV-1005': { cat: 'DOG', sub: 'DOG-GRM', leaf: 'DOG-GRM-006', species: ['Dogs', 'Cats'], lifeStage: 'All Stages', packVal: 80, packUnit: 'piece', form: 'Pack', extraLinks: [{ leaf: 'CAT-GRM-006', species: 'Cats', purpose: 'Dual-species grooming wipes' }] },
    'DV-1006': { cat: 'DOG', sub: 'DOG-TRT', leaf: 'DOG-TRT-003', species: ['Dogs'], lifeStage: 'Adult', packVal: 70, packUnit: 'g', form: 'Pouch' },
    'DV-1007': { cat: 'DOG', sub: 'DOG-TRT', leaf: 'DOG-TRT-003', species: ['Dogs'], lifeStage: 'All Stages', packVal: 70, packUnit: 'g', form: 'Pouch' },
    'DV-1008': { cat: 'CAT', sub: 'CAT-FOOD', leaf: 'CAT-FOOD-001', species: ['Cats'], lifeStage: 'Adult', foodFormat: 'Dry', packVal: 1.2, packUnit: 'kg', form: 'Bag' },
    'DV-1009': { cat: 'CAT', sub: 'CAT-TOY', leaf: 'CAT-TOY-001', species: ['Cats'], lifeStage: 'All Stages', packVal: 1, packUnit: 'piece', form: 'Toy' },
    'DV-1011': { cat: 'DOG', sub: 'DOG-ACC', leaf: 'DOG-ACC-001', species: ['Dogs', 'Cats'], lifeStage: 'All Stages', packVal: 1, packUnit: 'piece', form: 'Bed', extraLinks: [{ leaf: 'CAT-ACC-001', species: 'Cats', purpose: 'Suitable for cats as well' }] },
    'DV-1012': { cat: 'DOG', sub: 'DOG-ACC', leaf: 'DOG-ACC-004', species: ['Dogs'], lifeStage: 'All Stages', packVal: 1, packUnit: 'piece', form: 'Set' },
    'DV-1013': { cat: 'DOG', sub: 'DOG-FOOD', leaf: 'DOG-FOOD-001', species: ['Dogs'], lifeStage: 'Adult', breedSize: 'Medium / Maxi', foodFormat: 'Dry', packVal: 2.5, packUnit: 'kg', form: 'Bag' },
    'DV-1014': { cat: 'DOG', sub: 'DOG-PH', leaf: 'DOG-PH-006', species: ['Dogs', 'Cats'], lifeStage: 'All Stages', packVal: 20, packUnit: 'g', rxCheck: 'Review Required', form: 'Bottle', extraLinks: [{ leaf: 'CAT-PH-006', species: 'Cats', purpose: 'Dual-species wound care powder' }] },
    'DV-1015': { cat: 'DOG', sub: 'DOG-ACC', leaf: 'DOG-ACC-002', species: ['Dogs', 'Cats'], lifeStage: 'All Stages', packVal: 700, packUnit: 'ml', form: 'Bowl', extraLinks: [{ leaf: 'CAT-ACC-002', species: 'Cats', purpose: 'Dual-species feeder bowl' }] },
  };

  for (const [sku, m] of Object.entries(productMappings)) {
    const pRes = await db.query<{ id: string }>(
      `UPDATE products
       SET parent_product_id = COALESCE(parent_product_id, sku),
           primary_category_code = COALESCE(primary_category_code, $2),
           subcategory_code = COALESCE(subcategory_code, $3),
           sub_subcategory_code = COALESCE(sub_subcategory_code, $4),
           primary_leaf_id = COALESCE(primary_leaf_id, $4),
           applicable_species_tags = CASE WHEN primary_leaf_id IS NULL THEN $5 ELSE applicable_species_tags END,
           life_stage = COALESCE(life_stage, $6),
           breed_size = COALESCE(breed_size, $7),
           food_format = COALESCE(food_format, $8),
           health_condition_tags = CASE WHEN primary_leaf_id IS NULL THEN $9 ELSE health_condition_tags END,
           pack_size_value = COALESCE(pack_size_value, $10),
           pack_unit = COALESCE(pack_unit, $11),
           mrp = COALESCE(mrp, selling_price),
           pos_price = COALESCE(pos_price, COALESCE(sale_price, selling_price)),
           website_price = COALESCE(website_price, COALESCE(sale_price, selling_price)),
           prescription_check = CASE WHEN primary_leaf_id IS NULL THEN $12 ELSE prescription_check END,
           pack_item_form = COALESCE(pack_item_form, $13),
           product_verified = CASE WHEN primary_leaf_id IS NULL THEN TRUE ELSE product_verified END,
           website_visible = CASE WHEN primary_leaf_id IS NULL THEN (status = 'active') ELSE website_visible END,
           pos_visible = CASE WHEN primary_leaf_id IS NULL THEN TRUE ELSE pos_visible END,
           active_status = CASE WHEN primary_leaf_id IS NULL THEN (status = 'active') ELSE active_status END
       WHERE sku = $1
       RETURNING id`,
      [
        sku,
        m.cat,
        m.sub,
        m.leaf,
        m.species,
        m.lifeStage || null,
        m.breedSize || null,
        m.foodFormat || null,
        m.healthConditions || [],
        m.packVal ?? null,
        m.packUnit || null,
        m.rxCheck || 'Not Required',
        m.form || null,
      ],
    );

    if (pRes.rows[0] && m.extraLinks?.length) {
      for (const link of m.extraLinks) {
        await db.query(
          `INSERT INTO sku_category_links (product_id, sku, leaf_id, species, link_purpose)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (sku, leaf_id) DO NOTHING`,
          [pRes.rows[0].id, sku, link.leaf, link.species, link.purpose],
        );
      }
    }
  }

  // Ensure any remaining products/variants have baseline mrp/pos_price/website_price & visibility flags synced
  await db.query(`
    UPDATE products
    SET parent_product_id = COALESCE(parent_product_id, sku),
        mrp = COALESCE(mrp, selling_price),
        pos_price = COALESCE(pos_price, COALESCE(sale_price, selling_price)),
        website_price = COALESCE(website_price, COALESCE(sale_price, selling_price))
    WHERE mrp IS NULL OR pos_price IS NULL OR website_price IS NULL OR parent_product_id IS NULL
  `);

  await db.query(`
    UPDATE product_variants v
    SET parent_product_id = COALESCE(v.parent_product_id, p.parent_product_id, p.sku),
        mrp = COALESCE(v.mrp, v.selling_price),
        pos_price = COALESCE(v.pos_price, COALESCE(v.sale_price, v.selling_price)),
        website_price = COALESCE(v.website_price, COALESCE(v.sale_price, v.selling_price)),
        product_verified = CASE WHEN v.mrp IS NULL THEN p.product_verified ELSE v.product_verified END,
        website_visible = CASE WHEN v.mrp IS NULL THEN p.website_visible ELSE v.website_visible END,
        pos_visible = CASE WHEN v.mrp IS NULL THEN p.pos_visible ELSE v.pos_visible END
    FROM products p
    WHERE p.id = v.product_id AND (v.mrp IS NULL OR v.pos_price IS NULL OR v.website_price IS NULL OR v.parent_product_id IS NULL)
  `);
}
