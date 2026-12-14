'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { LogOut, PawPrint, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function AccountPage() {
  const { session, setSession } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('customer@drvenkyspetstore.com');
  const [password, setPassword] = useState('Venky@2026');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const body = mode === 'login' ? { email, password } : { email, password, fullName, phone };
      const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body) });
      setSession({ token: res.accessToken, user: res.user });
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    }
  };

  if (!session) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 p-7 space-y-5 shadow-sm">
          <div className="flex items-center gap-2">
            <User className="w-6 h-6 text-brand-green" />
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h1>
          </div>
          <div className="flex gap-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
            <button onClick={() => setMode('login')} className={`flex-1 py-2 rounded-lg ${mode === 'login' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Sign In</button>
            <button onClick={() => setMode('register')} className={`flex-1 py-2 rounded-lg ${mode === 'register' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Register</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {mode === 'register' && (
              <>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
              </>
            )}
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
            {error && <div className="text-xs text-rose-600 font-semibold">{error}</div>}
            <button type="submit" className="w-full py-3 rounded-full bg-brand-green text-white font-bold text-sm">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">Demo Accounts (Password: Venky@2026):</div>
            <div>• Owner/Admin: <code>admin@drvenkyspetstore.com</code></div>
            <div>• POS Cashier: <code>cashier@drvenkyspetstore.com</code></div>
            <div>• Customer: <code>customer@drvenkyspetstore.com</code></div>
          </div>
        </div>
      </div>
    );
  }

  const isStaff = session.user.roles.some((r) => r !== 'customer');

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">Welcome, {session.user.fullName}</h1>
          <p className="text-xs text-slate-500">{session.user.email} • Roles: {session.user.roles.join(', ')}</p>
        </div>
        <div className="flex items-center gap-2">
          {isStaff && (
            <>
              <Link href="/pos" className="px-4 py-2 rounded-full bg-brand-green text-white text-xs font-bold">Open Retail POS</Link>
              <Link href="/admin" className="px-4 py-2 rounded-full bg-brand-blue text-white text-xs font-bold">Open Admin CMS</Link>
            </>
          )}
          <button onClick={() => setSession(null)} className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-700">
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
        <div className="flex items-center gap-2 font-display font-bold text-lg text-slate-900">
          <PawPrint className="w-5 h-5 text-brand-orange" /> Pet Profiles &amp; Personalisation
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-brand-green" /> Pet profile preferences are used solely to personalise shopping suggestions with your consent and never provide medical diagnoses.
        </p>
      </div>
    </div>
  );
}
