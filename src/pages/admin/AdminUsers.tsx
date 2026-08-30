import { useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/AuthContext';
import type { Profile } from '../../lib/database.types';

type Row = Pick<
  Profile,
  'id' | 'email' | 'subscription_plan' | 'credits' | 'prepaid_status' | 'credits_reset_at' | 'is_admin' | 'created_at'
>;

const PLANS: Profile['subscription_plan'][] = ['free', 'growth', 'scale'];

export default function AdminUsers() {
  const { profile: currentAdmin } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, subscription_plan, credits, prepaid_status, credits_reset_at, is_admin, created_at')
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Failed to load users', error);
      setLoadError(error.message);
    } else if (data) {
      setRows(data);
    }
    setLoading(false);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.email.toLowerCase().includes(q));
  }, [rows, query]);

  // Goes through admin_activate_subscription (migration 0030) rather
  // than a direct .update() — credits/subscription_plan/etc. are
  // column-privilege-locked against direct writes from `authenticated`
  // on purpose (see that migration), so every plan change has to flow
  // through the same audited path real payments use, logging to
  // credit_transactions instead of silently overwriting a number.
  async function changePlan(id: string, plan: Profile['subscription_plan']) {
    setSavingId(id);
    setPlanError(null);
    const { data, error } = await supabase.rpc('admin_activate_subscription', {
      p_user_id: id,
      p_plan: plan,
      p_duration_days: 30,
    });
    if (error) {
      console.error('admin_activate_subscription failed', error);
      setPlanError(error.message);
    } else {
      const result = Array.isArray(data) ? data[0] : data;
      setRows((rs) =>
        rs.map((r) =>
          r.id === id
            ? { ...r, subscription_plan: plan, credits: result.credits, prepaid_status: 'active', credits_reset_at: result.credits_reset_at }
            : r
        )
      );
    }
    setSavingId(null);
  }

  async function toggleAdmin(id: string, next: boolean) {
    if (id === currentAdmin?.id && !next) {
      if (!confirm("Remove your own admin access? You'll be redirected to the regular dashboard.")) return;
    }
    setSavingId(id);
    const { error } = await supabase.from('profiles').update({ is_admin: next }).eq('id', id);
    if (!error) setRows((rs) => rs.map((r) => (r.id === id ? { ...r, is_admin: next } : r)));
    setSavingId(null);
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <h1 className="text-2xl font-medium mb-1">Users</h1>
      <p className="text-gray-400 text-sm mb-6">{rows.length} total.</p>

      <div className="relative mb-6 max-w-sm">
        <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by email…"
          className="w-full rounded-lg bg-white/5 border border-white/10 pl-9 pr-3 py-2 text-sm outline-none focus:border-white/30 transition-colors"
        />
      </div>

      {loadError && <p className="text-sm text-red-400 mb-4">Couldn't load users: {loadError}</p>}
      {planError && <p className="text-sm text-red-400 mb-4">Couldn't change plan: {planError}</p>}

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-gray-500 text-xs uppercase tracking-wide">
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Credits</th>
                <th className="px-4 py-3 font-medium">Renews / status</th>
                <th className="px-4 py-3 font-medium">Admin</th>
                <th className="px-4 py-3 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-white/5 last:border-0">
                  <td className="px-4 py-3 text-gray-200 max-w-[220px] truncate">{r.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={r.subscription_plan}
                      disabled={savingId === r.id}
                      onChange={(e) => changePlan(r.id, e.target.value as Profile['subscription_plan'])}
                      className="bg-white/5 border border-white/10 rounded-md px-2 py-1 text-xs capitalize outline-none focus:border-white/30 disabled:opacity-50"
                    >
                      {PLANS.map((p) => (
                        <option key={p} value={p} className="bg-black">
                          {p}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-gray-600 mt-1">Grants a fresh 30-day period, effective now</p>
                  </td>
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{r.credits.toLocaleString('en-US')}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                    {r.subscription_plan === 'free'
                      ? '—'
                      : r.prepaid_status === 'expired'
                        ? 'Expired'
                        : r.credits_reset_at
                          ? new Date(r.credits_reset_at).toLocaleDateString()
                          : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleAdmin(r.id, !r.is_admin)}
                      disabled={savingId === r.id}
                      className={`flex items-center gap-1 text-xs rounded-md px-2 py-1 border transition-colors disabled:opacity-50 ${
                        r.is_admin
                          ? 'border-amber-400/30 text-amber-400 bg-amber-400/10'
                          : 'border-white/10 text-gray-500 hover:text-gray-300'
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {r.is_admin ? 'Admin' : 'Grant'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-600 text-sm">
                    No users match "{query}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
