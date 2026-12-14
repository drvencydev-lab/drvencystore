import React from 'react';

export function StaticContentPage({ title, subtitle, sections }: { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>
        <div className="space-y-5">
          {sections.map((s, idx) => (
            <section key={idx} className="space-y-1.5">
              <h2 className="font-display font-bold text-lg text-slate-900">{s.heading}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
