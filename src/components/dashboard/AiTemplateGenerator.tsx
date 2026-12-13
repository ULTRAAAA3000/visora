import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';
import { supabase } from '../../lib/supabase';
import { RENDER_API_BASE } from '../../lib/apiBase';
import { useToast } from '../ToastProvider';

const EXAMPLES = [
  'Certificate of completion for a Python course, dark green and gold',
  'Dark OG image for a tech blog with title and author',
  'Sale banner for a product with price and discount badge, orange',
  'Сертифікат про закінчення курсу, синій',
  'Light minimal quote card for Instagram',
];

interface GeneratedTemplate {
  title: string;
  category: string;
  width: number;
  height: number;
  html_body: string;
  default_variables: Record<string, string>;
  source: 'ai' | 'cache' | 'fallback';
  limit: number;
  remaining: number;
}

/**
 * "Describe it, get a template." Calls POST /api/v1/ai/template (the
 * Worker picks a layout/palette/copy — it never writes HTML, so this is
 * cheap), saves the result as one of the user's own templates and drops
 * them straight into the editor with a live preview. From there every
 * render, bulk run or API call costs no AI at all.
 */
export default function AiTemplateGenerator() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(null);

  useEffect(() => {
    if (!profile?.api_key) return;
    let cancelled = false;
    fetch(`${RENDER_API_BASE}/api/v1/ai/template`, { headers: { Authorization: `Bearer ${profile.api_key}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled || !body?.success) return;
        setRemaining(body.data.remaining);
        setLimit(body.data.limit);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profile?.api_key]);

  const handleGenerate = async () => {
    if (!profile || busy) return;
    const text = prompt.trim();
    if (text.length < 3) {
      setError('Describe the template in a few words.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${RENDER_API_BASE}/api/v1/ai/template`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${profile.api_key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: text }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        if (typeof body?.remaining === 'number') setRemaining(body.remaining);
        setError(body?.error ?? 'Could not generate a template. Please try again.');
        return;
      }

      const t = body.data as GeneratedTemplate;
      setRemaining(t.remaining);
      setLimit(t.limit);

      const { data, error: insertError } = await supabase
        .from('templates')
        .insert({
          user_id: profile.id,
          is_preset: false,
          title: t.title,
          category: t.category,
          html_body: t.html_body,
          default_variables: t.default_variables,
          width: t.width,
          height: t.height,
        })
        .select()
        .single();
      if (insertError || !data) {
        setError('Generated, but could not save the template. Please try again.');
        return;
      }

      showToast(
        t.source === 'fallback'
          ? 'Template created from a built-in layout (AI is busy right now) — tweak it in the editor.'
          : 'Template created — tweak the text and colors in the editor.',
        'success'
      );
      navigate(`/dashboard/templates/${data.id}`);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-tour="ai-generator" className="mb-12 rounded-2xl border border-white/15 bg-gradient-to-b from-white/[0.06] to-transparent p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-4 h-4 text-amber-300" />
        <h1 className="text-xl font-medium">Create a template with AI</h1>
      </div>
      <p className="text-gray-400 text-sm mb-4">
        Describe the image you need. You get an editable template with fields — then render it once, thousands of
        times from a spreadsheet, or via the API.
      </p>

      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        maxLength={400}
        rows={3}
        placeholder="e.g. Certificate of completion for a design course, navy and gold"
        className="w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 text-sm focus:outline-none focus:border-white/40 resize-none"
      />

      <div className="flex flex-wrap gap-2 mt-3">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setPrompt(ex)}
            className="text-xs text-gray-400 hover:text-white border border-white/10 hover:border-white/30 rounded-full px-3 py-1 transition-colors"
          >
            {ex}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-4 mt-5">
        <button
          onClick={handleGenerate}
          disabled={busy || (remaining !== null && remaining <= 0)}
          className="flex items-center gap-2 bg-white text-black rounded-lg font-medium px-5 py-2.5 text-sm hover:bg-gray-200 transition-colors disabled:opacity-50"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {busy ? 'Designing…' : 'Generate template'}
        </button>
        {remaining !== null && limit !== null && (
          <span className="text-xs text-gray-500">
            {remaining} of {limit} generations left today
          </span>
        )}
      </div>

      {error && <p className="text-sm text-red-400/90 mt-3">{error}</p>}
    </div>
  );
}
