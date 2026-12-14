import { StaticContentPage } from '@/components/StaticContentPage';
export default function PrivacyPolicyPage() {
  return (
    <StaticContentPage
      title="Privacy Policy"
      subtitle="How Dr. Venky's Pet Store protects your data"
      sections={[
        { heading: 'Data Protection & Consent', body: 'We collect contact, delivery, and voluntary pet profile information solely to fulfil orders and personalise shopping with your consent. Payment card details are never stored on our servers.' },
        { heading: 'Hospital Data Separation', body: 'Retail store records and clinical records at Dr. Venky’s Animal Hospital are maintained in strictly separate databases.' },
      ]}
    />
  );
}
