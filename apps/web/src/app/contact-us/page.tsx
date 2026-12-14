import { StaticContentPage } from '@/components/StaticContentPage';
export default function ContactUsPage() {
  return (
    <StaticContentPage
      title="Contact Us"
      subtitle="We are available daily from 9:00 AM to 9:00 PM IST"
      sections={[
        { heading: 'Physical Store Address', body: "Above Dwaraka Honda Showroom, Sun City, Hydershakote, Bandlaguda Jagir, Hyderabad, Telangana 500091, India." },
        { heading: 'Phone, WhatsApp & Email', body: 'Call or WhatsApp: +91 73860 90707 • Email: info@drvenkyspetstore.com • Instagram: @drvenkyspetstore_' },
      ]}
    />
  );
}
