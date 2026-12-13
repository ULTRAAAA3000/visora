import { Check, Minus, Crown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/AuthContext';
import FadeIn from './FadeIn';
import { GhostButton } from './Buttons';

/**
 * Feature-comparison pricing table. There's no card auto-billing —
 * Growth/Scale are prepaid 30-day periods paid by crypto or bank
 * transfer (see BuyCreditsModal.tsx), renewed manually. Tiers mirror
 * the real `subscription_plan` values templates are gated on
 * ('free' | 'growth' | 'scale') — keep prices/credits in sync with
 * subscription_plans in Supabase (migration 0027).
 */

type Cell = { type: 'check' } | { type: 'dash' } | { type: 'text'; value: string };

interface FeatureRow {
  name: string;
  free: Cell;
  growth: Cell;
  scale: Cell;
}

interface FeatureGroup {
  title: string;
  rows: FeatureRow[];
}

const GROUPS: FeatureGroup[] = [
  {
    title: 'Usage',
    rows: [
      { name: 'Credits / 30 days', free: { type: 'text', value: '500' }, growth: { type: 'text', value: '10,000' }, scale: { type: 'text', value: '30,000' } },
      { name: 'API keys', free: { type: 'text', value: '1' }, growth: { type: 'text', value: '5' }, scale: { type: 'text', value: 'Unlimited' } },
      { name: 'AI template generations / day', free: { type: 'text', value: '5' }, growth: { type: 'text', value: '30' }, scale: { type: 'text', value: '100' } },
      { name: 'Concurrent renders', free: { type: 'text', value: '1' }, growth: { type: 'text', value: '5' }, scale: { type: 'text', value: '20' } },
      { name: 'Team seats', free: { type: 'text', value: '1' }, growth: { type: 'text', value: '3' }, scale: { type: 'text', value: 'Unlimited' } },
    ],
  },
  {
    title: 'Rendering & templates',
    rows: [
      { name: 'Real Chromium rendering', free: { type: 'check' }, growth: { type: 'check' }, scale: { type: 'check' } },
      { name: 'Custom HTML/Tailwind templates', free: { type: 'check' }, growth: { type: 'check' }, scale: { type: 'check' } },
      { name: 'Preset template library', free: { type: 'text', value: 'Free presets' }, growth: { type: 'text', value: 'Free + Growth' }, scale: { type: 'text', value: 'All presets' } },
      { name: 'Scale-exclusive templates', free: { type: 'dash' }, growth: { type: 'dash' }, scale: { type: 'check' } },
      { name: 'Max resolution', free: { type: 'text', value: '1200×630' }, growth: { type: 'text', value: '4K' }, scale: { type: 'text', value: '4K' } },
      { name: 'Custom font uploads', free: { type: 'dash' }, growth: { type: 'check' }, scale: { type: 'check' } },
      { name: 'Output watermark', free: { type: 'text', value: 'Visora badge' }, growth: { type: 'text', value: 'None' }, scale: { type: 'text', value: 'None' } },
      { name: 'Webhook delivery', free: { type: 'dash' }, growth: { type: 'check' }, scale: { type: 'check' } },
      { name: 'Priority render queue', free: { type: 'dash' }, growth: { type: 'dash' }, scale: { type: 'check' } },
      { name: 'Support', free: { type: 'text', value: 'Community' }, growth: { type: 'text', value: 'Email' }, scale: { type: 'text', value: 'Priority + Slack' } },
    ],
  },
];

const Cell = ({ cell }: { cell: Cell }) => {
  if (cell.type === 'check') {
    return (
      <div className="flex justify-center">
        <div className="rounded-full border border-white/40 p-1">
          <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
        </div>
      </div>
    );
  }
  if (cell.type === 'dash') {
    return (
      <div className="flex justify-center">
        <Minus className="w-3.5 h-3.5 text-white/35" strokeWidth={2.5} />
      </div>
    );
  }
  return <div className="text-center text-sm text-[#D7E2EA] font-medium">{cell.value}</div>;
};

interface PlanColumn {
  key: 'free' | 'growth' | 'scale';
  name: string;
  price: string;
  cadence: string;
  cta: string;
  featured?: boolean;
}

const PLANS: PlanColumn[] = [
  { key: 'free', name: 'Free', price: '$0', cadence: 'forever', cta: 'Get your API key' },
  { key: 'growth', name: 'Growth', price: '$20', cadence: '/ 30 days', cta: 'Start on Growth', featured: true },
  { key: 'scale', name: 'Scale', price: '$50', cadence: '/ 30 days', cta: 'Start on Scale' },
];

export default function PricingSection() {
  const navigate = useNavigate();
  const { session } = useAuth();

  const handleSelect = (plan: PlanColumn['key']) => {
    if (plan === 'free') {
      navigate(session ? '/dashboard' : '/signup');
      return;
    }

    // No card checkout — Growth/Scale are paid by crypto or bank
    // transfer, picked from the dashboard's Buy Credits modal. Not
    // logged in yet gets a flag Overview.tsx picks up once the fresh
    // profile exists, so the modal opens right where they left off.
    localStorage.setItem('visora_pending_plan', plan);
    navigate(session ? '/dashboard' : '/signup');
  };

  return (
    <section id="pricing" className="relative bg-black px-5 sm:px-8 md:px-10 py-20 sm:py-24 md:py-32 z-10">
      <FadeIn>
        <h2
          className="font-black uppercase text-center leading-none tracking-tight bg-gradient-to-b from-[#8a8f98] to-white bg-clip-text text-transparent mb-4 sm:mb-6"
          style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}
        >
          Pricing
        </h2>
      </FadeIn>
      <FadeIn delay={0.1}>
        <p className="text-center text-[#D7E2EA]/80 font-medium mb-16 sm:mb-20 max-w-lg mx-auto" style={{ fontSize: 'clamp(0.9rem, 1.6vw, 1.1rem)' }}>
          Start free, scale to a plan that matches your render volume. Prepaid, no auto-renewal — pay by crypto or bank transfer, renew whenever you want.
        </p>
      </FadeIn>

      <div className="max-w-6xl mx-auto overflow-x-auto pt-5">
        <div className="min-w-[820px]">
          {/* Plan header row */}
          <div className="grid grid-cols-[280px_1fr_1fr_1fr] gap-4 items-end mb-8 px-4">
            <div />
            {PLANS.map((plan) => (
              <FadeIn key={plan.key} delay={0.05}>
                <div className="relative">
                  {plan.featured && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 text-[10px] uppercase tracking-widest bg-white text-black rounded-full px-3 py-1 font-semibold whitespace-nowrap">
                      Most popular
                    </span>
                  )}
                  <div
                    className={`relative flex flex-col items-center gap-4 rounded-3xl px-4 py-8 liquid-glass ${
                      plan.featured ? 'bg-white/[0.04] border border-white/20' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {plan.key === 'scale' && <Crown className="w-4 h-4 text-white/80" />}
                      <span className="text-base font-semibold text-white">{plan.name}</span>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-black text-white">{plan.price}</span>
                      <span className="text-xs text-[#D7E2EA]/70">{plan.cadence}</span>
                    </div>
                    <GhostButton onClick={() => handleSelect(plan.key)} className="w-full text-xs sm:text-sm justify-center">
                      {plan.cta}
                    </GhostButton>
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>

          {/* Feature groups */}
          <div className="flex flex-col gap-10">
            {GROUPS.map((group) => (
              <div key={group.title}>
                <h3 className="text-xs uppercase tracking-widest text-white/55 mb-4 px-4">{group.title}</h3>
                <div className="flex flex-col rounded-2xl overflow-hidden border border-white/10">
                  {group.rows.map((row, i) => (
                    <div
                      key={row.name}
                      className={`grid grid-cols-[280px_1fr_1fr_1fr] gap-4 py-4 px-4 items-center transition-colors hover:bg-white/[0.03] ${
                        i % 2 === 0 ? 'bg-white/[0.015]' : 'bg-transparent'
                      }`}
                    >
                      <span className="text-sm text-[#D7E2EA]/95 font-medium pr-4">{row.name}</span>
                      <Cell cell={row.free} />
                      <Cell cell={row.growth} />
                      <Cell cell={row.scale} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
