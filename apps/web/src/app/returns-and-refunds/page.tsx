import { StaticContentPage } from '@/components/StaticContentPage';
export default function ReturnsRefundsPage() {
  return (
    <StaticContentPage
      title="Returns & Refunds Policy"
      subtitle="Transparent 7-day return window for unopened products"
      sections={[
        { heading: 'Eligibility', body: 'Unopened, unused products in their original sealed packaging with intact batch labels can be returned or exchanged within 7 days of delivery.' },
        { heading: 'Refund Processing', body: 'Approved refunds are credited to the original payment method or as Dr. Venky’s store credit within 5–7 business days.' },
      ]}
    />
  );
}
