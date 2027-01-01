'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { AiAssistantWidget } from '@/components/AiAssistantWidget';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';

const ISOLATED_ERP_PREFIXES = ['/admin', '/pos', '/inventory'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const isErpRoute = ISOLATED_ERP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isErpRoute) {
    return <main className="min-h-screen flex-1">{children}</main>;
  }

  return (
    <>
      <PwaInstallBanner />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <MobileBottomNav />
      <AiAssistantWidget />
    </>
  );
}
