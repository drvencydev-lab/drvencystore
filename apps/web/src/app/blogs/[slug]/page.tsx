'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function BlogDetailPage() {
  const params = useParams<{ slug: string }>();
  const [blog, setBlog] = useState<any>(null);

  useEffect(() => {
    if (params?.slug) {
      apiFetch(`/api/v1/cms/blogs/${params.slug}`).then((r) => setBlog(r.blog)).catch(() => {});
    }
  }, [params?.slug]);

  if (!blog) return <div className="max-w-3xl mx-auto px-4 py-12 text-center text-slate-500">Loading article...</div>;

  return (
    <article className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-5">
        <Link href="/blogs" className="text-xs font-bold text-brand-blue hover:underline">← All Pet Care Guides</Link>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="px-2.5 py-0.5 rounded-full bg-brand-green-soft text-brand-green-dark font-bold uppercase">{blog.pet_type}</span>
          {blog.is_vet_reviewed && <span className="inline-flex items-center gap-1 text-brand-green font-semibold"><ShieldCheck className="w-4 h-4" /> Vet-Reviewed</span>}
          <span>By {blog.author_name}</span>
        </div>
        <h1 className="font-display text-3xl font-extrabold text-slate-900">{blog.title}</h1>
        <div className="prose prose-slate max-w-none text-sm leading-relaxed whitespace-pre-line text-slate-700">
          {blog.content_markdown}
        </div>
      </div>
    </article>
  );
}
