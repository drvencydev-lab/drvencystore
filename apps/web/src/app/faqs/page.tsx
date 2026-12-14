'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function FaqsPage() {
  const [faqs, setFaqs] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/api/v1/cms/bootstrap').then((r) => setFaqs(r.faqs || [])).catch(() => {});
  }, []);

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <h1 className="font-display text-3xl font-extrabold text-slate-900">Frequently Asked Questions</h1>
      <div className="space-y-3">
        {faqs.map((f) => (
          <div key={f.id} className="bg-white rounded-2xl border border-slate-200 p-5">
            <span className="text-[11px] font-bold uppercase text-brand-green">{f.category}</span>
            <h2 className="font-display font-bold text-base text-slate-900 mt-1">{f.question}</h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{f.answer}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
