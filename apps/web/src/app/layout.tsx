import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { AiAssistantWidget } from '@/components/AiAssistantWidget';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });

export const metadata: Metadata = {
  title: "Dr. Venky's Pet Store — Premium Pet Food, Vet Diets & Supplies India",
  description:
    "Shop 1,200+ veterinary-recommended dog, cat & bird food, treats, grooming & healthcare essentials at Dr. Venky's Pet Store, Hyderabad. Same-day local dispatch & pan-India delivery.",
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/brand/favicon-mark.png',
    apple: '/brand/favicon-mark.png',
  },
  openGraph: {
    title: "Dr. Venky's Pet Store — Veterinary-Curated Pet Care India",
    description: 'Authentic dog, cat & bird nutrition, vet diets, grooming & accessories.',
    type: 'website',
    locale: 'en_IN',
    siteName: "Dr. Venky's Pet Store",
  },
};

export const viewport: Viewport = {
  themeColor: '#079501',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'PetStore',
    name: "Dr. Venky's Pet Store",
    url: 'https://drvenkyspetstore.com',
    telephone: '+91-73860-90707',
    email: 'info@drvenkyspetstore.com',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Above Dwaraka Honda Showroom, Sun City, Hydershakote, Bandlaguda Jagir',
      addressLocality: 'Hyderabad',
      addressRegion: 'Telangana',
      postalCode: '500091',
      addressCountry: 'IN',
    },
    sameAs: ['https://instagram.com/drvenkyspetstore_'],
  };

  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
      </head>
      <body className="font-sans min-h-screen flex flex-col" suppressHydrationWarning>
        <StoreProvider>
          <PwaInstallBanner />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <MobileBottomNav />
          <AiAssistantWidget />
        </StoreProvider>
      </body>
    </html>
  );
}
