'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, X } from 'lucide-react';

const PWA_DISABLED_KEY = 'dv_pwa_disabled';

export function PwaInstallBanner() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const isDisabled = localStorage.getItem(PWA_DISABLED_KEY) === '1';
      setDismissed(isDisabled);
    } catch {
      setDismissed(false);
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (pathname?.startsWith('/pos') || !deferredPrompt || dismissed) return null;

  const install = async () => {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const disableBanner = () => {
    setDismissed(true);
    try {
      localStorage.setItem(PWA_DISABLED_KEY, '1');
    } catch {}
  };

  return (
    <div className="bg-brand-green-soft border-b border-brand-green/20 px-4 py-2 text-xs flex items-center justify-between gap-3 no-print">
      <div className="flex items-center gap-2 text-brand-ink font-medium">
        <Download className="w-4 h-4 text-brand-green shrink-0" />
        <span>Install <strong>Dr. Venky&apos;s Pet Store</strong> app for 1-tap reordering &amp; faster checkout.</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button onClick={install} className="px-3 py-1 rounded-full bg-brand-green text-white font-semibold">
          Install App
        </button>
        <button
          onClick={disableBanner}
          className="px-2.5 py-1 rounded-full border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 font-semibold"
        >
          Disable
        </button>
        <button onClick={disableBanner} aria-label="Dismiss" className="p-1 text-slate-500 hover:text-slate-700">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
