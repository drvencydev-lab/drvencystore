import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { AppShell } from '@/components/AppShell';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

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
    <html lang="en" className={`${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
        />
      </head>
      <body className="font-sans antialiased bg-[#F8FAFC] text-slate-900 min-h-screen flex flex-col selection:bg-brand-green/15 selection:text-brand-green-dark" suppressHydrationWarning>
        <StoreProvider>
          <AppShell>{children}</AppShell>
          <Toaster richColors position="bottom-right" closeButton />
        </StoreProvider>
      </body>
    </html>
  );
}
