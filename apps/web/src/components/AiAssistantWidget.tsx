'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { MessageCircle, PawPrint, Send, ShoppingBag, X } from 'lucide-react';
import { apiFetch, formatINR } from '@/lib/api';
import { useStore } from '@/lib/store';

const QUICK_PROMPTS = [
  'Best dog food for Labrador',
  'Compare Royal Canin & Farmina',
  'Same-day Hyderabad delivery?',
  'Active coupon codes',
];

export function AiAssistantWidget() {
  const pathname = usePathname();
  const { addToCart } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      salesNudge?: string;
      products?: any[];
      ragSources?: Array<{ type: string; title: string; href: string }>;
      whatsappUrl?: string;
    }>
  >([
    {
      role: 'assistant',
      text: "Hi! I'm Dr. Venky's RAG-powered Pet Sales & Nutrition Assistant. Ask me to compare foods, check ingredients, find vet diets, or add bestsellers straight to your cart!",
    },
  ]);

  if (
    pathname?.startsWith('/pos') ||
    pathname?.startsWith('/inventory') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/cart') ||
    pathname?.startsWith('/checkout')
  ) {
    return null;
  }

  const ask = async (msgText: string) => {
    const msg = msgText.trim();
    if (!msg || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: msg }]);
    setLoading(true);
    try {
      const res = await apiFetch('/api/v1/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: msg }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          salesNudge: res.salesNudge,
          products: res.products,
          ragSources: res.ragSources,
          whatsappUrl: res.whatsappUrl,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Our assistant is temporarily offline. Chat with our Hyderabad store team on WhatsApp (+91 73860 90707).',
          whatsappUrl: 'https://wa.me/917386090707',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 no-print flex flex-col items-end gap-2">
      {open && (
        <div className="w-[340px] sm:w-[390px] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[520px]">
          <div className="bg-gradient-to-r from-[#0B6B44] to-brand-blue text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PawPrint className="w-4 h-4 text-[#FACC15]" />
              <div>
                <div className="text-sm font-bold flex items-center gap-1.5">
                  Dr. Venky&apos;s Pet AI
                  <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-extrabold uppercase">RAG</span>
                </div>
                <div className="text-[11px] text-white/80">Grounded in Live Store Catalog &amp; Guides</div>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-white/20">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-slate-50">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => ask(qp)}
                  className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-[#0B6B44] text-[10px] font-semibold text-slate-700 transition"
                >
                  {qp}
                </button>
              ))}
            </div>

            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user' ? 'bg-[#0B6B44] text-white' : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>

                {m.ragSources && m.ragSources.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {m.ragSources.slice(0, 3).map((src, sIdx) => (
                      <Link
                        key={sIdx}
                        href={src.href}
                        className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10px] font-semibold text-brand-blue hover:underline"
                      >
                        {src.type}: {src.title.slice(0, 22)}
                      </Link>
                    ))}
                  </div>
                )}

                {m.products && m.products.length > 0 && (
                  <div className="mt-2 space-y-1.5 w-full">
                    {m.products.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-2 hover:border-[#0B6B44] transition"
                      >
                        <Link href={`/product/${p.slug}`} className="flex items-center gap-2 flex-1 min-w-0">
                          <img src={p.images?.[0]} alt={p.name} className="w-9 h-9 object-contain rounded" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{p.name}</div>
                            <div className="text-[11px] font-bold text-[#0B6B44]">{formatINR(p.sale_price ?? p.selling_price)}</div>
                          </div>
                        </Link>
                        {p.default_variant_id && (
                          <button
                            type="button"
                            onClick={() =>
                              addToCart({
                                productId: p.id,
                                variantId: p.default_variant_id,
                                slug: p.slug,
                                name: p.name,
                                variantName: p.default_variant_name || 'Standard',
                                sku: p.sku,
                                price: Number(p.sale_price ?? p.selling_price),
                                mrp: Number(p.selling_price),
                                image: p.images?.[0] || '',
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-brand-orange hover:bg-brand-orange-dark text-white text-[10px] font-bold shrink-0 inline-flex items-center gap-1"
                          >
                            <ShoppingBag className="w-3 h-3" /> Add
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {m.salesNudge && (
                  <div className="mt-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-900">
                    {m.salesNudge}
                  </div>
                )}
                {m.whatsappUrl && (
                  <a
                    href={m.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Chat on WhatsApp (+91 73860 90707)
                  </a>
                )}
              </div>
            ))}
            {loading && <div className="text-xs text-slate-400">Retrieving grounded store data...</div>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Compare foods, check nutrition, delivery..."
              className="flex-1 text-xs px-3 py-2 rounded-full bg-slate-100 focus:outline-none"
            />
            <button type="submit" className="p-2 rounded-full bg-[#0B6B44] text-white hover:bg-emerald-800">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <div className="flex items-center gap-2">
        <a
          href="https://wa.me/917386090707"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#25D366] text-white text-xs font-bold shadow-lg hover:scale-105 transition"
        >
          <MessageCircle className="w-4 h-4" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-brand-ink text-white text-xs font-bold shadow-lg hover:bg-slate-800 transition"
        >
          <PawPrint className="w-4 h-4 text-brand-orange" />
          <span>Pet AI</span>
        </button>
      </div>
    </div>
  );
}
