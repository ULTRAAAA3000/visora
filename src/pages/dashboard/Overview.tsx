import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, RefreshCw, Webhook, Send, Lock, Coins, Zap, Sparkles } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { generateApiKey, generateWebhookSecret } from '../../lib/apiKey';
import BuyCreditsModal from '../../components/dashboard/BuyCreditsModal';
import WatermarkSettings from '../../components/dashboard/WatermarkSettings';
import { RENDER_API_BASE } from '../../lib/apiBase';

const PLAN_LABEL: Record<string, string> = { free: 'Free', growth: 'Growth', scale: 'Scale' };
const WEBHOOK_PLANS = new Set(['growth', 'scale']);

export default function Overview() {
  const { profile, refreshProfile } = useAuth();
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [webhookUrlInput, setWebhookUrlInput] = useState('');
  const [webhookSaving, setWebhookSaving] = useState(false);
  const [webhookSaved, setWebhookSaved] = useState(false);
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<'ok' | 'error' | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [buyCreditsOpen, setBuyCreditsOpen] = useState(false);
  const [buyCreditsCategory, setBuyCreditsCategory] = useState<'plan' | 'addon' | 'category'>('category');

  // The profile is loaded once per session, so without this the credit
  // balance would keep showing its sign-in value after renders.
  useEffect(() => {
    void refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setWebhookUrlInput(profile?.webhook_url ?? '');
  }, [profile?.webhook_url]);

  // Someone who picked Growth/Scale on the landing page before having an
  // account gets sent to sign up first (see PricingSection.tsx); once
  // their profile exists here, pick the Buy Credits modal back up
  // automatically instead of losing that intent.
  const openBuyCredits = (category: 'plan' | 'addon' | 'category' = 'category') => {
    setBuyCreditsCategory(category);
    setBuyCreditsOpen(true);
  };

  useEffect(() => {
    if (!profile) return;
    const pending = localStorage.getItem('visora_pending_plan');
    if (pending !== 'growth' && pending !== 'scale') return;
    localStorage.removeItem('visora_pending_plan');
    openBuyCredits('plan');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  if (!profile) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <p className="text-gray-400 text-sm">Loading your account…</p>
      </div>
    );
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(profile.api_key);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerate = async () => {
    if (!confirm('Regenerating your API key immediately invalidates the old one. Continue?')) return;

    setRegenerating(true);
    setError(null);

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ api_key: generateApiKey() })
      .eq('id', profile.id);

    setRegenerating(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await refreshProfile();
  };

  const handleSaveWebhook = async () => {
    setWebhookSaving(true);
    setWebhookError(null);
    setTestResult(null);

    const trimmed = webhookUrlInput.trim();
    if (trimmed && !/^https:\/\/.+/.test(trimmed)) {
      setWebhookSaving(false);
      setWebhookError('Webhook URL must start with https://');
      return;
    }

    const update: { webhook_url: string | null; webhook_secret?: string } = { webhook_url: trimmed || null };
    if (trimmed && !profile.webhook_secret) {
      update.webhook_secret = generateWebhookSecret();
    }

    const { error: updateError } = await supabase.from('profiles').update(update).eq('id', profile.id);

    setWebhookSaving(false);
    if (updateError) {
      setWebhookError(updateError.message);
      return;
    }
    setWebhookSaved(true);
    setTimeout(() => setWebhookSaved(false), 2000);
    await refreshProfile();
  };

  const handleCopySecret = async () => {
    if (!profile.webhook_secret) return;
    await navigator.clipboard.writeText(profile.webhook_secret);
    setSecretCopied(true);
    setTimeout(() => setSecretCopied(false), 2000);
  };

  const handleChangePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordChanged(false);

    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords don't match.");
      return;
    }

    setChangingPassword(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPassword(false);

    if (updateError) {
      setPasswordError(updateError.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPasswordChanged(true);
    setTimeout(() => setPasswordChanged(false), 3000);
  };

  const handleSendTestWebhook = async () => {
    const apiBase = RENDER_API_BASE;

    setTestSending(true);
    setTestResult(null);
    try {
      const res = await fetch(`${apiBase.replace(/\/$/, '')}/api/v1/webhooks/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${profile.api_key}` },
      });
      setTestResult(res.ok ? 'ok' : 'error');
    } catch {
      setTestResult('error');
    }
    setTestSending(false);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl">
      <h1 className="text-2xl font-medium mb-1">Overview</h1>
      <p className="text-gray-400 text-sm mb-8">
        Plan: <span className="text-white">{PLAN_LABEL[profile.subscription_plan] ?? profile.subscription_plan}</span>
      </p>

      <Link
        to="/dashboard/templates"
        className="flex items-center gap-4 rounded-2xl border border-white/15 bg-gradient-to-r from-white/[0.07] to-transparent p-5 mb-6 hover:from-white/[0.11] transition-colors"
      >
        <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
        <div>
          <p className="font-medium">Create a template with AI</p>
          <p className="text-sm text-gray-400">Describe a certificate, banner or OG image in a sentence — then render it in bulk.</p>
        </div>
      </Link>

      <section data-tour="api-key" className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mb-6">
        <h2 className="text-sm font-medium text-gray-300 mb-3">API Key</h2>
        <div className="flex items-center gap-2">
          <code className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm font-mono truncate">
            {profile.api_key}
          </code>
          <button
            onClick={handleCopy}
            className="shrink-0 flex items-center justify-center w-10 h-10 rounded-lg liquid-glass hover:bg-white/10 transition-colors"
            aria-label="Copy API key"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>

        <button
          onClick={handleRegenerate}
          disabled={regenerating}
          className="mt-4 flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
          Regenerate key
        </button>
        {error && <p className="text-sm text-red-400 mt-2">{error}</p>}
      </section>

      <section data-tour="usage" className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mb-6">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-medium text-gray-300">Credits</h2>
          <span className="text-xs text-white">{PLAN_LABEL[profile.subscription_plan] ?? profile.subscription_plan} plan</span>
        </div>

        <div className="flex items-baseline gap-2 mt-3 mb-1">
          <Coins className="w-4 h-4 text-amber-300/70" />
          <span className="text-2xl font-medium">{profile.credits.toLocaleString('en-US')}</span>
          <span className="text-sm text-gray-400">credits remaining</span>
        </div>

        {profile.subscription_plan === 'free' ? (
          <p className="text-xs text-gray-500 mt-3">Free plan — 500 credits, no expiration. Subscribe to Growth or Scale for more.</p>
        ) : profile.prepaid_status === 'expired' ? (
          <p className="text-xs text-amber-400/80 mt-3">Your plan has expired and reset to Free. Renew to get your credits back.</p>
        ) : (
          profile.credits_reset_at && (
            <p className="text-xs text-gray-500 mt-3">
              Renew by {new Date(profile.credits_reset_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} to
              avoid a gap — there's no auto-renewal, this is a prepaid 30-day period.
            </p>
          )
        )}

        <div className="flex flex-wrap gap-3 mt-5 pt-5 border-t border-white/10">
          <button
            onClick={() => openBuyCredits('plan')}
            className="flex items-center gap-2 bg-white text-black rounded-lg font-medium px-4 py-2 text-sm hover:bg-gray-200 transition-colors"
          >
            <Zap className="w-3.5 h-3.5" />
            {profile.subscription_plan === 'free' ? 'Subscribe to a plan' : 'Renew plan'}
          </button>
          <button
            onClick={() => openBuyCredits('addon')}
            className="flex items-center gap-2 liquid-glass rounded-lg font-medium px-4 py-2 text-sm hover:bg-white/10 transition-colors"
          >
            Buy a credit pack
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mt-6">
        <div className="flex items-center gap-2 mb-1">
          <Webhook className="w-4 h-4 text-gray-300" />
          <h2 className="text-sm font-medium text-gray-300">Webhooks</h2>
        </div>

        {!WEBHOOK_PLANS.has(profile.subscription_plan) ? (
          <p className="text-xs text-gray-500">
            Get notified the moment a render finishes instead of polling — available on Growth and Scale.
          </p>
        ) : (
          <>
            <p className="text-xs text-gray-500 mb-4">
              We'll POST a <code className="text-gray-400">render.completed</code> event here every time a render
              finishes, signed with your secret below.
            </p>

            <div className="flex flex-col sm:flex-row gap-2 mb-2">
              <input
                type="url"
                value={webhookUrlInput}
                onChange={(e) => setWebhookUrlInput(e.target.value)}
                placeholder="https://your-app.com/webhooks/visora"
                className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm font-mono placeholder:text-gray-600 focus:outline-none focus:border-white/30"
              />
              <button
                onClick={handleSaveWebhook}
                disabled={webhookSaving || webhookUrlInput.trim() === (profile.webhook_url ?? '')}
                className="shrink-0 flex items-center justify-center gap-2 bg-white text-black rounded-lg font-medium px-4 py-2.5 text-sm hover:bg-gray-200 transition-colors disabled:opacity-40"
              >
                {webhookSaved ? <Check className="w-4 h-4" /> : webhookSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
            {webhookError && <p className="text-sm text-red-400 mb-2">{webhookError}</p>}

            {profile.webhook_secret && (
              <div className="flex items-center gap-2 mt-3">
                <code className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm font-mono truncate text-gray-400">
                  {profile.webhook_secret}
                </code>
                <button
                  onClick={handleCopySecret}
                  className="shrink-0 flex items-center justify-center w-10 h-10 rounded-lg liquid-glass hover:bg-white/10 transition-colors"
                  aria-label="Copy webhook secret"
                >
                  {secretCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            )}

            {profile.webhook_url && profile.webhook_secret && (
              <div className="mt-4">
                <button
                  onClick={handleSendTestWebhook}
                  disabled={testSending}
                  className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors disabled:opacity-50"
                >
                  <Send className={`w-3.5 h-3.5 ${testSending ? 'animate-pulse' : ''}`} />
                  {testSending ? 'Sending…' : 'Send test event'}
                </button>
                {testResult === 'ok' && <p className="text-xs text-emerald-400/80 mt-2">Sent — check your endpoint.</p>}
                {testResult === 'error' && (
                  <p className="text-xs text-red-400/80 mt-2">Couldn't reach that URL, or it returned an error.</p>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <WatermarkSettings />

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mt-6">
        <div className="flex items-center gap-2 mb-4">
          <Lock className="w-4 h-4 text-gray-300" />
          <h2 className="text-sm font-medium text-gray-300">Account security</h2>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-3 max-w-sm">
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">New password</label>
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-white/30"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1.5">Confirm new password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-white/30"
            />
          </div>

          {passwordError && <p className="text-sm text-red-400">{passwordError}</p>}
          {passwordChanged && <p className="text-sm text-emerald-400/80">Password updated.</p>}

          <button
            type="submit"
            disabled={changingPassword || !newPassword}
            className="bg-white text-black rounded-lg font-medium px-4 py-2 text-sm hover:bg-gray-200 transition-colors disabled:opacity-40"
          >
            {changingPassword ? 'Saving…' : 'Update password'}
          </button>
        </form>
      </section>

      <BuyCreditsModal open={buyCreditsOpen} onClose={() => setBuyCreditsOpen(false)} initialCategory={buyCreditsCategory} />
    </div>
  );
}
