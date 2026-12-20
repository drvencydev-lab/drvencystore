'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, LogOut, PawPrint, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useStore } from '@/lib/store';

export default function AccountPage() {
  const { session, setSession } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { email: email.trim(), password, fullName: fullName.trim(), phone: phone.trim() || undefined };
      const res = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(body) });
      setSession({ token: res.accessToken, user: res.user });
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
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
            <button type="button" onClick={() => { setMode('login'); setError(''); }} className={`flex-1 py-2 rounded-lg ${mode === 'login' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Sign In</button>
            <button type="button" onClick={() => { setMode('register'); setError(''); }} className={`flex-1 py-2 rounded-lg ${mode === 'register' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Register</button>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {mode === 'register' && (
              <>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91...)" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
              </>
            )}
            <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm" />
            <div className="relative">
              <input
                required
                minLength={mode === 'register' ? 6 : undefined}
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Password (min 6 characters)' : 'Password'}
                className="w-full px-4 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">{error}</div>}
            <button disabled={loading} type="submit" className="w-full py-3 rounded-full bg-brand-green text-white font-bold text-sm disabled:opacity-50">
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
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
        <div className="flex flex-wrap items-center gap-2">
          {isStaff && (
            <>
              {session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager', 'cashier'].includes(r)) && (
                <Link href="/pos" className="px-4 py-2 rounded-full bg-brand-green text-white text-xs font-bold">Open Retail POS</Link>
              )}
              {session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager', 'inventory_manager', 'purchase_manager'].includes(r)) && (
                <Link href="/inventory" className="px-4 py-2 rounded-full bg-brand-orange text-white text-xs font-bold">Open Inventory</Link>
              )}
              {session.user.roles.some((r) => ['super_admin', 'business_owner', 'store_manager'].includes(r)) && (
                <Link href="/admin" className="px-4 py-2 rounded-full bg-brand-blue text-white text-xs font-bold">Open Admin CMS</Link>
              )}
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
