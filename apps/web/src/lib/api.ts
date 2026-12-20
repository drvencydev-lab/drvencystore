export const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export const LOGO_FULL_SRC = '/brand/logo-full.jpg';
export const FAVICON_MARK_SRC = '/brand/favicon-mark.png';
export const FALLBACK_LOGO = 'https://pixlclients.b-cdn.net/drvenkys/logo.png';

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export async function apiFetch<T = any>(path: string, options: RequestInit & { token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: options.cache || 'no-store',
  });
  if (!res.ok) {
    if (res.status === 401 && options.token && typeof window !== 'undefined' && !path.includes('/auth/login')) {
      try {
        localStorage.removeItem('dv_auth');
        window.dispatchEvent(new Event('dv_auth_expired'));
      } catch {}
    }
    let msg = `API error ${res.status}`;
    try {
      const err = await res.json();
      msg = err.message || msg;
    } catch {}
    throw new Error(Array.isArray(msg) ? msg.join(', ') : msg);
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return res.json();
  return res.text() as unknown as T;
}

export function trackEvent(eventName: string, params: Record<string, any> = {}) {
  if (typeof window === 'undefined') return;
  try {
    (window as any).dataLayer = (window as any).dataLayer || [];
    (window as any).dataLayer.push({ event: eventName, ...params });
    if (typeof (window as any).gtag === 'function') {
      (window as any).gtag('event', eventName, params);
    }
    if (typeof (window as any).fbq === 'function') {
      (window as any).fbq('trackCustom', eventName, params);
    }
  } catch {}
}
