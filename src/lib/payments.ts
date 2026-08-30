import { supabase } from './supabase';
import type { CreditPackage, SubscriptionPlan } from './database.types';

/**
 * Client-side glue for the hybrid payment infrastructure (worker/src/lib/
 * crypto-payments.ts + bank-payments.ts). Packages and plans are read
 * straight from Supabase (public SELECT policy, same as template_gallery)
 * — everything that actually moves money or credits goes through the
 * Worker's API, same split as paddle.ts vs. the rest of the dashboard.
 *
 * Uses the same VITE_RENDER_API_URL as the rest of the dashboard (see
 * Overview.tsx's webhook test button) — no new env var needed.
 */

export type CryptoNetwork = 'trc20' | 'bep20';

export interface PaymentConfig {
  usdt_trc20_wallet: string;
  usdt_bep20_wallet: string;
}

export interface PurchaseDetails {
  reference_code: string;
  amount_usd: number;
  credits: number;
  beneficiary: string;
  iban: string;
  swift: string;
  bank_address: string;
  tax_id: string;
}

// A purchase is either a one-time add-on pack, or a 30-day Growth/Scale
// plan — exactly one of these two, matching the Worker's resolveProduct().
export type PurchaseTarget = { package_id: string } | { plan_id: 'growth' | 'scale' };

function apiBase(): string | null {
  const base = import.meta.env.VITE_RENDER_API_URL;
  return base ? base.replace(/\/$/, '') : null;
}

export async function fetchCreditPackages(): Promise<CreditPackage[]> {
  const { data, error } = await supabase
    .from('credit_packages')
    .select('id, name, credits, price_usd, is_active')
    .eq('is_active', true)
    .order('price_usd', { ascending: true });

  if (error) throw error;
  return data ?? [];
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('id, name, credits, price_usd, duration_days')
    .in('id', ['growth', 'scale'])
    .order('price_usd', { ascending: true });

  if (error) throw error;
  return (data ?? []) as SubscriptionPlan[];
}

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  const base = apiBase();
  if (!base) throw new Error('Payments are not configured yet — VITE_RENDER_API_URL is missing.');

  const res = await fetch(`${base}/api/v1/payments/config`);
  const body = (await res.json()) as { success: boolean; data?: PaymentConfig; error?: string };
  if (!res.ok || !body.success || !body.data) {
    throw new Error(body.error ?? 'Could not load payment configuration.');
  }
  return body.data;
}

/**
 * Submits a claimed on-chain payment for verification. Throws with a
 * human-readable message on any failure — the modal shows it directly,
 * it's already written to be shown to the person (see onchain.ts).
 */
export async function verifyCryptoPayment(
  apiKey: string,
  target: PurchaseTarget,
  params: { network: CryptoNetwork; tx_hash: string }
): Promise<{ product_type: 'addon' | 'plan'; credits: number }> {
  const base = apiBase();
  if (!base) throw new Error('Payments are not configured yet — VITE_RENDER_API_URL is missing.');

  const res = await fetch(`${base}/api/v1/payments/crypto/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ ...target, ...params }),
  });
  const body = (await res.json()) as {
    success: boolean;
    data?: { product_type: 'addon' | 'plan'; credits: number };
    error?: string;
  };
  if (!res.ok || !body.success || !body.data) {
    throw new Error(body.error ?? 'Could not verify this transaction.');
  }
  return body.data;
}

export async function requestBankInvoice(
  apiKey: string,
  target: PurchaseTarget,
  params: { billing_name: string; billing_email: string }
): Promise<PurchaseDetails> {
  const base = apiBase();
  if (!base) throw new Error('Payments are not configured yet — VITE_RENDER_API_URL is missing.');

  const res = await fetch(`${base}/api/v1/payments/bank/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ ...target, ...params }),
  });
  const body = (await res.json()) as { success: boolean; data?: PurchaseDetails; error?: string };
  if (!res.ok || !body.success || !body.data) {
    throw new Error(body.error ?? 'Could not create the invoice.');
  }
  return body.data;
}
