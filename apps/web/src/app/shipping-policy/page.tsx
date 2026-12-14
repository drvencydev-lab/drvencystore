import { StaticContentPage } from '@/components/StaticContentPage';
export default function ShippingPolicyPage() {
  return (
    <StaticContentPage
      title="Shipping Policy"
      subtitle="Fast Hyderabad dispatch & Pan-India courier delivery"
      sections={[
        { heading: 'Shipping Charges', body: 'Free shipping on all orders of ₹999 and above across 25,000+ Indian pin codes. A flat ₹49 shipping fee applies to orders below ₹999.' },
        { heading: 'Same-Day Dispatch', body: 'Orders placed before 2:00 PM IST on working days qualify for same-day dispatch. Hyderabad customers may also choose free Store Pickup at our Hydershakote location.' },
      ]}
    />
  );
}
