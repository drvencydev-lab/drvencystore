'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function BlogsPage() {
  const [blogs, setBlogs] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/api/v1/cms/bootstrap').then((r) => setBlogs(r.blogs || [])).catch(() => {});
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6">
        <div className="flex items-center gap-2 text-brand-green text-xs font-bold uppercase tracking-wider mb-1">
          <BookOpen className="w-4 h-4" /> Vet-Reviewed Guides
        </div>
        <h1 className="font-display text-3xl font-extrabold text-slate-900">Pet Care &amp; Nutrition Guides</h1>
        <p className="text-sm text-slate-500 mt-1">Evidence-based buying guides for Indian pet parents by Dr. Venky&apos;s Pet Store.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {blogs.map((b) => (
          <Link key={b.id} href={`/blogs/${b.slug}`} className="bg-white rounded-3xl border border-slate-200 p-6 hover:border-brand-green hover:shadow-md transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-brand-blue-soft text-brand-blue uppercase">{b.pet_type}</span>
                {b.is_vet_reviewed && <span className="inline-flex items-center gap-1 text-brand-green"><ShieldCheck className="w-3.5 h-3.5" /> Vet-Reviewed</span>}
              </div>
              <h2 className="font-display font-bold text-lg text-slate-900">{b.title}</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{b.excerpt}</p>
            </div>
            <div className="text-xs font-bold text-brand-green mt-4">Read full guide →</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
