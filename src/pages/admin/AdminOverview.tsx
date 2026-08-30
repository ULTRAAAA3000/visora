import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Image, TrendingUp, Crown, DollarSign, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Profile } from '../../lib/database.types';

// Live prices from PricingSection/subscription_plans — keep in sync if
// pricing changes. These are prepaid 30-day periods, not recurring
// subscriptions, so "revenue" below is an estimate of what's currently
// active, not a monthly-recurring figure in the traditional sense.
const PLAN_PRICE_USD: Record<'growth' | 'scale', number> = { growth: 20, scale: 50 };

type CheckStatus = 'checking' | 'up' | 'down';

function useHealthCheck(url: string): CheckStatus {
  const [status, setStatus] = useState<CheckStatus>('checking');
  useEffect(() => {
    let cancelled = false;
    fetch(url, { method: 'GET', mode: 'no-cors' })
      .then(() => !cancelled && setStatus('up'))
      .catch(() => !cancelled && setStatus('down'));
    return () => {
      cancelled = true;
    };
  }, [url]);
  return status;
}

function StatusRow({ label, status }: { label: string; status: CheckStatus }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-400">{label}</span>
      {status === 'checking' && <span className="text-xs text-gray-600">Checking…</span>}
      {status === 'up' && (
        <span className="flex items-center gap-1.5 text-emerald-400 text-xs">
          <CheckCircle2 className="w-3.5 h-3.5" /> Up
        </span>
      )}
      {status === 'down' && (
        <span className="flex items-center gap-1.5 text-red-400 text-xs">
          <XCircle className="w-3.5 h-3.5" /> Unreachable
        </span>
      )}
    </div>
  );
}

interface Stats {
  totalUsers: number;
  byPlan: Record<Profile['subscription_plan'], number>;
  rendersThisMonth: number;
  rendersTotal: number;
}

export default function AdminOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Pick<Profile, 'id' | 'email' | 'subscription_plan' | 'created_at'>[]>([]);
  const [loading, setLoading] = useState(true);
  const siteStatus = useHealthCheck('https://visor-a.com/');
  const apiStatus = useHealthCheck('https://api.visor-a.com/');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const [
        { count: totalUsers },
        { count: free },
        { count: growth },
        { count: scale },
        { count: rendersThisMonth },
        { count: rendersTotal },
        { data: recentUsers },
      ] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('subscription_plan', 'free'),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('subscription_plan', 'growth')
          .eq('prepaid_status', 'active'),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('subscription_plan', 'scale')
          .eq('prepaid_status', 'active'),
        supabase
          .from('render_logs')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', startOfMonth.toISOString()),
        supabase.from('render_logs').select('id', { count: 'exact', head: true }),
        supabase
          .from('profiles')
          .select('id, email, subscription_plan, created_at')
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      if (cancelled) return;

      setStats({
        totalUsers: totalUsers ?? 0,
        byPlan: { free: free ?? 0, growth: growth ?? 0, scale: scale ?? 0 },
        rendersThisMonth: rendersThisMonth ?? 0,
        rendersTotal: rendersTotal ?? 0,
      });
      setRecent(recentUsers ?? []);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || !stats) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <p className="text-gray-400 text-sm">Loading…</p>
      </div>
    );
  }

  const paidUsers = stats.byPlan.growth + stats.byPlan.scale;
  const estimatedActiveRevenue = stats.byPlan.growth * PLAN_PRICE_USD.growth + stats.byPlan.scale * PLAN_PRICE_USD.scale;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl">
      <h1 className="text-2xl font-medium mb-1">Overview</h1>
      <p className="text-gray-400 text-sm mb-8">Account-wide stats across all users.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-2">
        <StatCard icon={Users} label="Total users" value={stats.totalUsers} />
        <StatCard icon={Crown} label="Paid users" value={paidUsers} />
        <StatCard icon={DollarSign} label="Active plan value" value={estimatedActiveRevenue} prefix="$" />
        <StatCard icon={Image} label="Renders this month" value={stats.rendersThisMonth} />
        <StatCard icon={TrendingUp} label="Renders all-time" value={stats.rendersTotal} />
      </div>
      <p className="text-xs text-gray-600 mb-8">
        Active plan value is active Growth/Scale subscribers × list price (Growth ${PLAN_PRICE_USD.growth}, Scale $
        {PLAN_PRICE_USD.scale}) — not a monthly-recurring figure, since plans are prepaid 30-day periods with no
        auto-renewal. It's what's currently active, not a run-rate.
      </p>

      <div className="grid sm:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-sm font-medium text-gray-300 mb-4">Users by plan</h2>
          <div className="space-y-3">
            {(['free', 'growth', 'scale'] as const).map((tier) => (
              <div key={tier} className="flex items-center justify-between text-sm">
                <span className="text-gray-400 capitalize">{tier}</span>
                <span className="text-white font-medium">{stats.byPlan[tier]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-gray-300">Recent signups</h2>
            <Link to="/admin/users" className="text-xs text-gray-500 hover:text-white transition-colors">
              View all →
            </Link>
          </div>
          <div className="space-y-3">
            {recent.map((u) => (
              <div key={u.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-300 truncate mr-2">{u.email}</span>
                <span className="text-xs text-gray-500 shrink-0 capitalize">{u.subscription_plan}</span>
              </div>
            ))}
            {recent.length === 0 && <p className="text-xs text-gray-600">No signups yet.</p>}
          </div>
        </section>
      </div>

      <div className="grid sm:grid-cols-2 gap-6 mt-6">
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-sm font-medium text-gray-300 mb-1">System status</h2>
          <p className="text-xs text-gray-600 mb-4">
            Live reachability check on page load — confirms the server responds, not that every feature works.
            No continuous monitoring or alerting is wired up yet.
          </p>
          <div className="space-y-3">
            <StatusRow label="Site (visor-a.com)" status={siteStatus} />
            <StatusRow label="Render API (api.visor-a.com)" status={apiStatus} />
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-sm font-medium text-gray-300 mb-1">Traffic &amp; search</h2>
          <p className="text-xs text-gray-600 mb-4">
            Not connected — these need OAuth setup with your own Google account, which has to be done from
            Google's side directly.
          </p>
          <div className="space-y-2">
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Google Search Console
            </a>
            <a
              href="https://analytics.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sm text-gray-300 hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Google Analytics
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  prefix,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  prefix?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <Icon className="w-4 h-4 text-gray-500 mb-3" />
      <p className="text-2xl font-medium">
        {prefix}
        {value.toLocaleString()}
      </p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  );
}
