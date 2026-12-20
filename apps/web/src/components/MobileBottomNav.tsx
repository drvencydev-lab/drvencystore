'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Boxes, Grid, Heart, Home, LayoutDashboard, Search, Store, User } from 'lucide-react';
import { useStore } from '@/lib/store';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { wishlist } = useStore();

  if (pathname?.startsWith('/pos')) return null;

  const isStaffRoute =
    pathname?.startsWith('/pos') ||
    pathname?.startsWith('/inventory') ||
    pathname?.startsWith('/admin');

  const tabs = isStaffRoute
    ? [
        { href: '/', label: 'Store', icon: Home },
        { href: '/pos', label: 'POS', icon: Store },
        { href: '/inventory', label: 'Inventory', icon: Boxes },
        { href: '/admin', label: 'Admin', icon: LayoutDashboard },
        { href: '/account', label: 'Account', icon: User },
      ]
    : [
        { href: '/', label: 'Home', icon: Home },
        { href: '/shop', label: 'Categories', icon: Grid },
        { href: '/shop?focus=search', label: 'Search', icon: Search },
        { href: '/wishlist', label: 'Wishlist', icon: Heart, badge: wishlist.length },
        { href: '/account', label: 'Account', icon: User },
      ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_20px_rgba(0,0,0,0.06)] no-print">
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = pathname === t.href;
        return (
          <Link
            key={t.label}
            href={t.href}
            className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold transition ${
              active ? 'text-[#0B6B44] bg-emerald-50/80' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span>{t.label}</span>
            {'badge' in t && t.badge ? (
              <span className="absolute top-0.5 right-2 w-4 h-4 rounded-full bg-brand-orange text-white text-[9px] font-bold grid place-items-center">
                {t.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
