import { StaticContentPage } from '@/components/StaticContentPage';
export default function AboutUsPage() {
  return (
    <StaticContentPage
      title="About Dr. Venky's Pet Store"
      subtitle="Veterinary-led pet care & nutrition in Hyderabad and across India"
      sections={[
        { heading: 'Our Heritage', body: "Dr. Venky's Pet Store is backed by Dr. Venky's Animal Hospital in Sun City, Hydershakote, Bandlaguda Jagir, Hyderabad. We bridge clinical veterinary trust with everyday pet parenting across 1,200+ authentic products for dogs, cats, and birds." },
        { heading: '100% Authentic & FEFO Fresh', body: 'Every bag of food, treat, and veterinary diet is sourced directly from authorised brand distributors and tracked by batch and expiry using First Expiry, First Out (FEFO) inventory controls.' },
      ]}
    />
  );
}
