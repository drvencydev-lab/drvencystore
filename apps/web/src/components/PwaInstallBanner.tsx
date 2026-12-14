'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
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

  if (!deferredPrompt || dismissed) return null;

  const install = async () => {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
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
        <button onClick={() => setDismissed(true)} aria-label="Dismiss" className="p-1 text-slate-500">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
