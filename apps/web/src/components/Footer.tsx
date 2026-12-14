import React from 'react';
import Link from 'next/link';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-brand-ink text-slate-300 pt-14 pb-24 md:pb-10 mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div>
          <h3 className="font-display font-bold text-white text-lg mb-3">Dr. Venky&apos;s Pet Store</h3>
          <p className="text-xs leading-relaxed text-slate-400 mb-4">
            Veterinary-curated pet food, treats, grooming essentials &amp; healthcare supplies for dogs, cats, and birds across Hyderabad &amp; 25,000+ Indian pin codes.
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-brand-orange shrink-0 mt-0.5" />
              <span>Above Dwaraka Honda Showroom, Sun City, Hydershakote, Bandlaguda Jagir, Hyderabad 500091</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-brand-green shrink-0" />
              <a href="tel:+917386090707" className="hover:text-white">+91 73860 90707 (9 AM – 9 PM IST)</a>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-brand-blue shrink-0" />
              <a href="mailto:info@drvenkyspetstore.com" className="hover:text-white">info@drvenkyspetstore.com</a>
            </div>
            <div className="flex items-center gap-2">
              <Instagram className="w-4 h-4 text-pink-400 shrink-0" />
              <a href="https://instagram.com/drvenkyspetstore_" target="_blank" rel="noreferrer" className="hover:text-white">@drvenkyspetstore_</a>
            </div>
          </div>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-3">Shop by Category</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/dog-food" className="hover:text-white">Dog Food</Link></li>
            <li><Link href="/cat-food" className="hover:text-white">Cat Food</Link></li>
            <li><Link href="/bird-food" className="hover:text-white">Bird Food</Link></li>
            <li><Link href="/veterinary-diets" className="hover:text-white">Veterinary Diets</Link></li>
            <li><Link href="/treats" className="hover:text-white">Treats &amp; Chews</Link></li>
            <li><Link href="/grooming" className="hover:text-white">Grooming</Link></li>
            <li><Link href="/healthcare" className="hover:text-white">Healthcare</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-3">Policies &amp; Guides</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/about-us" className="hover:text-white">About Us</Link></li>
            <li><Link href="/contact-us" className="hover:text-white">Contact Us</Link></li>
            <li><Link href="/blogs" className="hover:text-white">Pet Care Guides &amp; Blogs</Link></li>
            <li><Link href="/faqs" className="hover:text-white">FAQs</Link></li>
            <li><Link href="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
            <li><Link href="/returns-and-refunds" className="hover:text-white">Returns &amp; Refunds</Link></li>
            <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms-and-conditions" className="hover:text-white">Terms &amp; Conditions</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-semibold text-white text-sm mb-3">Retail &amp; Clinical</h4>
          <ul className="space-y-2 text-xs">
            <li><Link href="/pos" className="text-emerald-400 hover:text-emerald-300 font-semibold">Retail POS Counter</Link></li>
            <li><Link href="/admin" className="text-sky-400 hover:text-sky-300 font-semibold">Admin &amp; CMS Dashboard</Link></li>
            <li><a href="https://drvenkysanimalhospital.com/" target="_blank" rel="noreferrer" className="hover:text-white">Dr. Venky&apos;s Animal Hospital</a></li>
            <li><Link href="/brands" className="hover:text-white">All Brands</Link></li>
            <li><Link href="/offers" className="hover:text-white">Special Offers</Link></li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
        <p>© {new Date().getFullYear()} Dr. Venky&apos;s Pet Store. All rights reserved.</p>
        <p>
          Hyderabad, Telangana • Pan-India Delivery • Developed by{' '}
          <a href="https://www.dodail.com/" target="_blank" rel="noreferrer" className="text-white hover:text-brand-orange font-semibold underline-offset-2 hover:underline">
            Dodail
          </a>
        </p>
      </div>
    </footer>
  );
}
