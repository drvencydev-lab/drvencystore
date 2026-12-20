'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '@/lib/store';

export function Footer() {
  const pathname = usePathname();
  const { session } = useStore();

  if (pathname?.startsWith('/pos')) return null;

  const isStaff = Boolean(session?.user?.roles?.some((r) => r !== 'customer'));

  return (
    <footer className="bg-[#F8FAFC] text-slate-600 border-t border-slate-200 pt-14 pb-24 md:pb-10 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div>
          <h3 className="font-display font-bold text-slate-900 text-lg mb-3">Dr. Venky&apos;s Pet Store</h3>
          <p className="text-xs leading-relaxed text-slate-500 mb-4">
            Veterinary-curated pet food, treats, grooming essentials &amp; healthcare supplies for dogs, cats, and birds across Hyderabad &amp; 25,000+ Indian pin codes.
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-brand-orange shrink-0 mt-0.5" />
              <span>Above Dwaraka Honda Showroom, Sun City, Hydershakote, Bandlaguda Jagir, Hyderabad 500091</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-brand-green shrink-0" />
              <a href="tel:+917386090707" className="hover:text-brand-green">+91 73860 90707 (9 AM – 9 PM IST)</a>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-brand-blue shrink-0" />
              <a href="mailto:info@drvenkyspetstore.com" className="hover:text-brand-green">info@drvenkyspetstore.com</a>
            </div>
            <div className="flex items-center gap-2">
              <Instagram className="w-4 h-4 text-pink-500 shrink-0" />
              <a href="https://instagram.com/drvenkyspetstore_" target="_blank" rel="noreferrer" className="hover:text-brand-green">@drvenkyspetstore_</a>
            </div>
          </div>
        </div>

        <div>
          <h4 className="font-display font-semibold text-slate-900 text-sm mb-3">Shop by Category</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/dog-food" className="hover:text-brand-green">Dog Food</Link></li>
            <li><Link href="/cat-food" className="hover:text-brand-green">Cat Food</Link></li>
            <li><Link href="/veterinary-diets" className="hover:text-brand-green">Veterinary Diets</Link></li>
            <li><Link href="/treats" className="hover:text-brand-green">Treats &amp; Chews</Link></li>
            <li><Link href="/grooming" className="hover:text-brand-green">Grooming</Link></li>
            <li><Link href="/healthcare" className="hover:text-brand-green">Medicine</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-slate-900 text-sm mb-3">Policies &amp; Guides</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/about-us" className="hover:text-brand-green">About Us</Link></li>
            <li><Link href="/contact-us" className="hover:text-brand-green">Contact Us</Link></li>
            <li><Link href="/blogs" className="hover:text-brand-green">Pet Care Guides &amp; Blogs</Link></li>
            <li><Link href="/faqs" className="hover:text-brand-green">FAQs</Link></li>
            <li><Link href="/shipping-policy" className="hover:text-brand-green">Shipping Policy</Link></li>
            <li><Link href="/returns-and-refunds" className="hover:text-brand-green">Returns &amp; Refunds</Link></li>
            <li><Link href="/privacy-policy" className="hover:text-brand-green">Privacy Policy</Link></li>
            <li><Link href="/terms-and-conditions" className="hover:text-brand-green">Terms &amp; Conditions</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-slate-900 text-sm mb-3">Veterinary &amp; Store</h4>
          <ul className="space-y-2 text-xs">
            <li>
              <a href="https://drvenkysanimalhospital.com/" target="_blank" rel="noreferrer" className="text-brand-green hover:underline font-semibold">
                Dr. Venky&apos;s Animal Hospital ↗
              </a>
            </li>
            <li><Link href="/brands" className="hover:text-brand-green">All Brands</Link></li>
            <li><Link href="/offers" className="text-brand-orange hover:underline font-semibold">Special Offers</Link></li>
            {isStaff && (
              <>
                <li><Link href="/pos" className="text-emerald-700 hover:underline font-semibold">Retail POS Counter</Link></li>
                <li><Link href="/inventory" className="text-amber-700 hover:underline font-semibold">Inventory &amp; FEFO</Link></li>
                <li><Link href="/admin" className="text-brand-blue hover:underline font-semibold">Admin &amp; CMS Dashboard</Link></li>
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
        <p>© {new Date().getFullYear()} Dr. Venky&apos;s Pet Store. All rights reserved.</p>
        <p>
          Hyderabad, Telangana • Pan-India Delivery • Developed by{' '}
          <a href="https://www.dodail.com/" target="_blank" rel="noreferrer" className="text-slate-800 hover:text-brand-orange font-semibold underline-offset-2 hover:underline">
            Dodail
          </a>
        </p>
      </div>
    </footer>
  );
}
