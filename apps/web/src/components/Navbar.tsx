'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  Bone,
  Cat,
  CheckCircle2,
  ChevronDown,
  Dog,
  Flame,
  Heart,
  HeartPulse,
  LayoutDashboard,
  MapPin,
  Menu,
  PhoneCall,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  User,
  X,
} from 'lucide-react';
import { apiFetch, FALLBACK_LOGO, formatINR, LOGO_FULL_SRC } from '@/lib/api';
import { useStore } from '@/lib/store';

interface NavDropdownItem {
  label: string;
  href: string;
  sub?: string;
}

interface NavItem {
  label: string;
  href: string;
  icon: any;
  highlight?: boolean;
  dropdown?: NavDropdownItem[];
}

const NAV_LINKS: NavItem[] = [
  { label: 'Shop All', href: '/shop', icon: ShoppingBag },
  {
    label: 'Dogs',
    href: '/dogs',
    icon: Dog,
    dropdown: [
      { label: 'Dog Food', href: '/dogs?sub=DOG-FOOD', sub: 'Dry, Wet, Fresh & Starter' },
      { label: 'Treats & Chews', href: '/dogs?sub=DOG-TRT', sub: 'Biscuits, Jerky & Dental' },
      { label: 'Veterinary Diets', href: '/veterinary-diets?species=Dogs', sub: '14 Clinical Condition Diets' },
      { label: 'Pharmacy', href: '/pharmacy?species=Dogs', sub: '15 Medicine Groups' },
      { label: 'Supplements', href: '/dogs?sub=DOG-SUP', sub: 'Joint, Skin, Gut & Liver' },
      { label: 'Accessories', href: '/dogs?sub=DOG-ACC', sub: 'Beds, Bowls, Collars & Leashes' },
      { label: 'Toys', href: '/dogs?sub=DOG-TOY', sub: 'Chew, Fetch & Interactive' },
      { label: 'Clothing', href: '/dogs?sub=DOG-CLT', sub: 'Raincoats, Sweaters & Recovery' },
      { label: 'Grooming', href: '/dogs?sub=DOG-GRM', sub: 'Shampoos, Brushes & Wipes' },
      { label: 'Hygiene & Cleaning', href: '/dogs?sub=DOG-HYG', sub: 'Pads, Diapers & Waste Bags' },
      { label: 'Dental Care', href: '/dogs?sub=DOG-DEN', sub: 'Brushes, Paste & Gels' },
    ],
  },
  {
    label: 'Cats',
    href: '/cats',
    icon: Cat,
    dropdown: [
      { label: 'Cat Food', href: '/cats?sub=CAT-FOOD', sub: 'Dry, Wet, Pouches & Starter' },
      { label: 'Treats & Chews', href: '/cats?sub=CAT-TRT', sub: 'Lickable, Creamy & Catnip' },
      { label: 'Veterinary Diets', href: '/veterinary-diets?species=Cats', sub: '13 Clinical Condition Diets' },
      { label: 'Pharmacy', href: '/pharmacy?species=Cats', sub: '15 Medicine Groups' },
      { label: 'Supplements', href: '/cats?sub=CAT-SUP', sub: 'Hairball, Renal & Coat Care' },
      { label: 'Litter & Toileting', href: '/cats?sub=CAT-LIT', sub: 'Clay, Tofu, Silica & Boxes' },
      { label: 'Scratchers & Cat Furniture', href: '/cats?sub=CAT-SCR', sub: 'Posts, Trees & Condos' },
      { label: 'Accessories', href: '/cats?sub=CAT-ACC', sub: 'Beds, Fountains & Carriers' },
      { label: 'Toys', href: '/cats?sub=CAT-TOY', sub: 'Wands, Catnip & Tunnels' },
      { label: 'Grooming', href: '/cats?sub=CAT-GRM', sub: 'Shampoos & De-shedding' },
      { label: 'Hygiene & Cleaning', href: '/cats?sub=CAT-HYG', sub: 'Odour Removers & Cleaners' },
      { label: 'Dental Care', href: '/cats?sub=CAT-DEN', sub: 'Brushes, Paste & Gels' },
      { label: 'Clothing', href: '/cats?sub=CAT-CLT', sub: 'Sweaters & Recovery Suits' },
    ],
  },
  {
    label: 'Veterinary Diets',
    href: '/veterinary-diets',
    icon: HeartPulse,
    dropdown: [
      { label: 'Renal & Kidney', href: '/veterinary-diets?collection=vd-renal-and-kidney', sub: 'Dogs & Cats' },
      { label: 'Cardiac', href: '/veterinary-diets?collection=vd-cardiac', sub: 'Dogs & Cats' },
      { label: 'Hepatic & Liver', href: '/veterinary-diets?collection=vd-hepatic-and-liver', sub: 'Dogs & Cats' },
      { label: 'Gastrointestinal', href: '/veterinary-diets?collection=vd-gastrointestinal', sub: 'Dogs & Cats' },
      { label: 'Gastrointestinal Low Fat', href: '/veterinary-diets?collection=vd-gastrointestinal-low-fat', sub: 'Dogs Only' },
      { label: 'Hypoallergenic', href: '/veterinary-diets?collection=vd-hypoallergenic', sub: 'Dogs & Cats' },
      { label: 'Anallergenic', href: '/veterinary-diets?collection=vd-anallergenic', sub: 'Dogs & Cats' },
      { label: 'Urinary', href: '/veterinary-diets?collection=vd-urinary', sub: 'Dogs & Cats' },
      { label: 'Diabetic', href: '/veterinary-diets?collection=vd-diabetic', sub: 'Dogs & Cats' },
      { label: 'Weight Management & Satiety', href: '/veterinary-diets?collection=vd-weight-management-and-satiety', sub: 'Dogs & Cats' },
      { label: 'Mobility & Joint', href: '/veterinary-diets?collection=vd-mobility-and-joint', sub: 'Dogs & Cats' },
      { label: 'Recovery & Critical Care', href: '/veterinary-diets?collection=vd-recovery-and-critical-care', sub: 'Dogs & Cats' },
      { label: 'Dermatology & Skin Support', href: '/veterinary-diets?collection=vd-dermatology-and-skin-support', sub: 'Dogs & Cats' },
      { label: 'Other Veterinary Diets', href: '/veterinary-diets?collection=vd-other-veterinary-diets', sub: 'Dogs & Cats' },
    ],
  },
  {
    label: 'Pharmacy',
    href: '/pharmacy',
    icon: ShieldCheck,
    dropdown: [
      { label: 'Dewormers & Internal Parasites', href: '/pharmacy?collection=ph-dewormers-and-internal-parasite-control', sub: 'Dogs & Cats' },
      { label: 'Flea & Tick Control', href: '/pharmacy?collection=ph-flea-and-tick-control', sub: 'Dogs & Cats' },
      { label: 'Skin & Dermatology', href: '/pharmacy?collection=ph-skin-and-dermatology', sub: 'Dogs & Cats' },
      { label: 'Eye Care', href: '/pharmacy?collection=ph-eye-care', sub: 'Dogs & Cats' },
      { label: 'Ear Care', href: '/pharmacy?collection=ph-ear-care', sub: 'Dogs & Cats' },
      { label: 'Wound Care & Antiseptics', href: '/pharmacy?collection=ph-wound-care-and-antiseptics', sub: 'Dogs & Cats' },
      { label: 'Gastrointestinal Medicines', href: '/pharmacy?collection=ph-gastrointestinal-medicines', sub: 'Dogs & Cats' },
      { label: 'Respiratory Medicines', href: '/pharmacy?collection=ph-respiratory-medicines', sub: 'Dogs & Cats' },
      { label: 'Cardiac Medicines', href: '/pharmacy?collection=ph-cardiac-medicines', sub: 'Dogs & Cats' },
      { label: 'Renal & Urinary Medicines', href: '/pharmacy?collection=ph-renal-and-urinary-medicines', sub: 'Dogs & Cats' },
      { label: 'Endocrine Medicines', href: '/pharmacy?collection=ph-endocrine-medicines', sub: 'Dogs & Cats' },
      { label: 'Pain & Anti-Inflammatory', href: '/pharmacy?collection=ph-pain-and-anti-inflammatory-medicines', sub: 'Dogs & Cats' },
      { label: 'Antibiotics & Antimicrobials', href: '/pharmacy?collection=ph-antibiotics-and-antimicrobials', sub: 'Dogs & Cats' },
      { label: 'Neurology Medicines', href: '/pharmacy?collection=ph-neurology-medicines', sub: 'Dogs & Cats' },
      { label: 'Other Medicines', href: '/pharmacy?collection=ph-other-medicines', sub: 'Dogs & Cats' },
    ],
  },
  { label: 'Brands', href: '/brands', icon: Award },
  { label: 'Offers', href: '/offers', icon: Flame, highlight: true },
];

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { cartCount, wishlist, compareIds, session, pincode, setPincode } = useStore();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoSrc, setLogoSrc] = useState(LOGO_FULL_SRC);
  const [scrolled, setScrolled] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [pinInput, setPinInput] = useState(pincode);
  const [pinStatus, setPinStatus] = useState<any>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSuggestions(null);
    setOpenDropdown(null);
    setMenuOpen(false);
    setPinOpen(false);
  }, [pathname]);

  useEffect(() => {
    setPinInput(pincode);
  }, [pincode]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (pinRef.current && !pinRef.current.contains(e.target as Node)) {
        setPinOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSuggestions(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSuggestions(null);
        setPinOpen(false);
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/v1/catalog/autocomplete?q=${encodeURIComponent(q)}`);
        setSuggestions(res);
      } catch {}
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  if (pathname?.startsWith('/pos')) {
    return null;
  }

  const isStaff = Boolean(session?.user?.roles?.some((r) => r !== 'customer'));

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSuggestions(null);
    router.push(`/shop?search=${encodeURIComponent(query.trim())}`);
  };

  const applyPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pinInput.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      setPinStatus({ error: 'Enter a valid 6-digit PIN code' });
      return;
    }
    setPincode(clean);
    try {
      const res = await apiFetch(`/api/v1/orders/check-pincode/${clean}`);
      setPinStatus(res);
    } catch (err: any) {
      setPinStatus({ error: err.message || 'Could not verify PIN code' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-sm/50 transition-all duration-200 no-print">
      {/* Top utility strip (collapses smoothly on scroll) */}
      <div
        className={`bg-emerald-50 text-emerald-950 border-b border-emerald-200/70 text-[11px] sm:text-xs px-4 transition-all duration-200 overflow-hidden ${
          scrolled ? 'max-h-0 py-0 opacity-0 border-b-0' : 'max-h-12 py-1.5 opacity-100'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <p className="truncate font-medium">
            Free Pan-India Shipping above <span className="text-brand-orange font-bold">₹999</span> • Same-Day Hyderabad Dispatch before 2 PM IST
          </p>
          <div className="hidden md:flex items-center gap-4 shrink-0">
            <a href="tel:+917386090707" className="inline-flex items-center gap-1 text-emerald-900 hover:text-brand-orange font-semibold transition">
              <PhoneCall className="w-3.5 h-3.5 text-brand-orange" /> +91 73860 90707
            </a>
            {isStaff && (
              <>
                <Link href="/pos" className="inline-flex items-center gap-1 text-brand-green-dark hover:underline font-semibold">
                  <Store className="w-3.5 h-3.5" /> Retail POS
                </Link>
                <Link href="/inventory" className="inline-flex items-center gap-1 text-amber-700 hover:underline font-semibold">
                  Inventory
                </Link>
                <Link href="/admin" className="inline-flex items-center gap-1 text-brand-blue hover:underline font-semibold">
                  <LayoutDashboard className="w-3.5 h-3.5" /> Admin CMS
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div
        className={`max-w-7xl mx-auto px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 transition-all duration-200 ${
          scrolled ? 'py-1.5' : 'py-2 sm:py-3'
        }`}
      >
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="lg:hidden p-1.5 sm:p-2 rounded-xl border border-slate-200 text-slate-700 shrink-0"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link href="/" className="flex items-center shrink-0">
            <img
              src={logoSrc}
              onError={() => setLogoSrc(FALLBACK_LOGO)}
              alt="Dr. Venky's Pet Store"
              className={`w-auto object-contain rounded-lg transition-all duration-200 ${
                scrolled ? 'h-8 sm:h-11' : 'h-9 sm:h-14'
              }`}
            />
          </Link>

          {/* Delivery PIN Code Selector */}
          <div className="relative shrink-0" ref={pinRef}>
            <button
              type="button"
              onClick={() => setPinOpen((v) => !v)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-orange-50/90 hover:bg-orange-100/80 border border-orange-200/80 text-left transition"
              title="Select Delivery PIN Code"
            >
              <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-orange shrink-0" />
              <div className="leading-tight hidden sm:block">
                <div className="text-[10px] text-slate-500 font-medium">Deliver to</div>
                <div className="text-xs font-bold text-slate-900 flex items-center gap-0.5">
                  {pincode} <ChevronDown className="w-3 h-3 text-slate-500" />
                </div>
              </div>
              <span className="sm:hidden text-[11px] font-bold text-slate-900">{pincode}</span>
            </button>

            {pinOpen && (
              <div className="absolute left-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">Select Delivery PIN Code</span>
                  <button type="button" onClick={() => setPinOpen(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form onSubmit={applyPincode} className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 500091"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-brand-green"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-brand-orange hover:bg-brand-orange-dark text-white text-xs font-bold"
                  >
                    Apply
                  </button>
                </form>
                {pinStatus?.error && <p className="text-[11px] text-rose-600 font-semibold">{pinStatus.error}</p>}
                {pinStatus && !pinStatus.error && (
                  <p className="text-[11px] text-emerald-700 font-semibold flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      {pinStatus.sameDayEligible
                        ? `Same-Day Hyderabad Dispatch (${pinStatus.zoneName})`
                        : `Delivery in ${pinStatus.estimatedDays} • Free above ₹${pinStatus.freeAbove}`}
                    </span>
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                  {[
                    ['500091', 'Hydershakote'],
                    ['500034', 'Banjara Hills'],
                    ['500081', 'Madhapur'],
                    ['560001', 'Bengaluru'],
                  ].map(([pin, area]) => (
                    <button
                      key={pin}
                      type="button"
                      onClick={() => {
                        setPinInput(pin);
                        setPincode(pin);
                        setPinStatus(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-[10px] font-semibold text-slate-700"
                    >
                      {pin} ({area})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Autocomplete Search */}
        <div ref={searchRef} className="relative flex-1 max-w-xl hidden md:block">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Royal Canin, Farmina, cat litter, bird food, vet diets..."
              className={`w-full pl-10 pr-24 rounded-full bg-slate-100/90 border border-slate-200 focus:bg-white focus:border-brand-green focus:outline-none text-sm transition-all ${
                scrolled ? 'py-1.5' : 'py-2.5'
              }`}
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-1 rounded-full bg-brand-green hover:bg-brand-green-dark text-white text-xs font-semibold transition"
            >
              Search
            </button>
          </form>

          {suggestions && (suggestions.products?.length > 0 || suggestions.brands?.length > 0) && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 max-h-96 overflow-y-auto">
              {suggestions.products?.map((p: any) => (
                <Link
                  key={p.id}
                  href={`/product/${p.slug}`}
                  onClick={() => setSuggestions(null)}
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition"
                >
                  <img
                    src={(Array.isArray(p.images) && p.images[0]) || FALLBACK_LOGO}
                    alt={p.name}
                    className="w-10 h-10 object-contain rounded-lg bg-slate-50"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.brand_name}</div>
                  </div>
                  <div className="text-sm font-bold text-brand-green">{formatINR(p.sale_price ?? p.selling_price)}</div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <Link href="/compare" className="hidden sm:inline-flex relative p-2 rounded-xl hover:bg-slate-100 text-slate-700" title="Compare">
            <Scale className="w-5 h-5" />
            {compareIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-brand-blue text-white text-[10px] font-bold grid place-items-center">
                {compareIds.length}
              </span>
            )}
          </Link>

          <Link href="/wishlist" className="relative p-2 rounded-xl hover:bg-slate-100 text-slate-700" title="Wishlist">
            <Heart className="w-5 h-5" />
            {wishlist.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold grid place-items-center">
                {wishlist.length}
              </span>
            )}
          </Link>

          <Link href="/account" className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 text-slate-700 text-sm font-medium">
            <User className="w-4 h-4" />
            <span>{session ? session.user.fullName.split(' ')[0] : 'Account'}</span>
          </Link>

          <Link
            href="/cart"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-brand-orange hover:bg-brand-orange-dark text-white text-sm font-semibold shadow-sm transition"
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-xs font-bold">{cartCount}</span>
          </Link>
        </div>
      </div>

      {/* Mobile & Tablet Native-App Search + Quick Swipe Pills */}
      <div className={`md:hidden border-t border-slate-100 px-4 bg-white transition-all ${scrolled ? 'py-1.5 space-y-1.5' : 'py-2.5 space-y-2'}`}>
        <form onSubmit={handleSearch} className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Royal Canin, cat food, bird seeds..."
            className="w-full pl-10 pr-20 py-2 rounded-full bg-slate-100 border border-slate-200/80 text-sm focus:bg-white focus:border-brand-green focus:outline-none"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3.5 py-1 rounded-full bg-brand-green text-white text-xs font-bold"
          >
            Go
          </button>
        </form>
        {!scrolled && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-brand-green text-white border-brand-green'
                      : item.highlight
                      ? 'bg-brand-orange text-white border-brand-orange'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Category nav bar with Dogs & Cats dropdowns (Desktop & Tablet Landscape) */}
      <nav className="hidden lg:block border-t border-slate-100 bg-slate-50/70">
        <div className={`max-w-7xl mx-auto px-4 flex items-center justify-between gap-4 transition-all duration-200 ${scrolled ? 'py-1.5' : 'py-2.5'}`}>
          <div className="flex items-center gap-1.5">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              const hasDropdown = Boolean(item.dropdown?.length);

              return (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => hasDropdown && setOpenDropdown(item.label)}
                  onMouseLeave={() => hasDropdown && setOpenDropdown(null)}
                >
                  <Link
                    href={item.href}
                    className={`inline-flex items-center gap-2 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green/40 ${
                      scrolled ? 'py-1.5' : 'py-2'
                    } ${
                      isActive
                        ? 'bg-brand-green text-white shadow-sm'
                        : item.highlight
                        ? 'bg-brand-orange text-white shadow-sm hover:bg-brand-orange-dark'
                        : 'text-slate-700 hover:bg-sky-100/90 hover:text-brand-blue hover:shadow-sm'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                    {hasDropdown && <ChevronDown className="w-3.5 h-3.5 opacity-70" />}
                  </Link>

                  {hasDropdown && openDropdown === item.label && (
                    <div className="absolute left-0 top-full pt-1.5 z-50">
                      <div
                        className={`bg-white rounded-2xl shadow-xl border border-slate-200 p-2.5 max-h-[72vh] overflow-y-auto ${
                          item.dropdown!.length > 6 ? 'w-[480px] grid grid-cols-2 gap-1' : 'w-64 space-y-0.5'
                        }`}
                      >
                        {item.dropdown!.map((sub) => (
                          <Link
                            key={sub.href + sub.label}
                            href={sub.href}
                            onClick={() => setOpenDropdown(null)}
                            className="block px-3 py-2 rounded-xl hover:bg-sky-50 transition group"
                          >
                            <div className="text-xs font-bold text-slate-800 group-hover:text-brand-blue">{sub.label}</div>
                            {sub.sub && <div className="text-[11px] text-slate-500">{sub.sub}</div>}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden xl:flex items-center gap-2 text-[11px] font-semibold text-brand-green-dark bg-emerald-50 border border-emerald-200/70 px-3 py-1 rounded-full shrink-0">
            <Truck className="w-3.5 h-3.5" />
            <span>Free Delivery ₹999+</span>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 max-h-[75vh] overflow-y-auto">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pet food, treats, vet diets..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-100 text-sm"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`px-3 py-2 rounded-xl text-sm font-semibold ${
                  item.highlight ? 'bg-brand-orange-soft text-brand-orange-dark' : 'bg-slate-50 text-slate-800'
                }`}
              >
                {item.label}
              </Link>
            ))}
            {isStaff && (
              <>
                <Link href="/pos" onClick={() => setMenuOpen(false)} className="px-3 py-2 rounded-xl bg-brand-green-soft text-sm font-semibold text-brand-green-dark">
                  Retail POS
                </Link>
                <Link href="/inventory" onClick={() => setMenuOpen(false)} className="px-3 py-2 rounded-xl bg-amber-50 text-sm font-semibold text-amber-800">
                  Inventory
                </Link>
                <Link href="/admin" onClick={() => setMenuOpen(false)} className="px-3 py-2 rounded-xl bg-brand-blue-soft text-sm font-semibold text-brand-blue">
                  Admin CMS
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
