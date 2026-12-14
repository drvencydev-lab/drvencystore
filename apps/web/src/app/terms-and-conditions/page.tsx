import { StaticContentPage } from '@/components/StaticContentPage';
export default function TermsPage() {
  return (
    <StaticContentPage
      title="Terms & Conditions"
      subtitle="Terms of service for Dr. Venky's Pet Store"
      sections={[
        { heading: 'General Terms', body: 'By placing an order on drvenkyspetstore.com or at our retail counter, you agree to provide accurate delivery and contact information.' },
        { heading: 'Veterinary Disclaimer', body: 'Product descriptions and educational guides do not replace professional veterinary diagnosis. Always consult a qualified veterinarian for medical conditions.' },
      ]}
    />
  );
}
