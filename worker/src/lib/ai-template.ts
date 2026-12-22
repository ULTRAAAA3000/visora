import type { SupabaseClient } from '@supabase/supabase-js';
import { json } from './auth';
import type { Env } from '../env';

/**
 * "Describe it, get a template."
 *
 * Cost design — the model never writes HTML. It only picks one of a few
 * hand-built layouts and returns a ~150-token JSON spec (layout, colours,
 * font, a few lines of copy). The HTML is generated in code from that
 * spec, so a generation costs a fraction of a cent, the output can't be
 * broken markup, and every render afterwards is plain Chromium with zero
 * tokens. When the model is unavailable, over a limit, or returns junk,
 * a keyword heuristic produces a spec instead, so the feature degrades
 * to "slightly less smart" rather than to an error.
 *
 * Guards: per-user daily limit by plan, a global daily ceiling on model
 * calls (AI_DAILY_CAP), a prompt-hash cache, tiny max_tokens.
 */

const MODEL = '@cf/meta/llama-3.1-8b-instruct-fp8-fast';
const MAX_PROMPT_CHARS = 400;
const DEFAULT_GLOBAL_CAP = 300;
const CACHE_DAYS = 30;
const MODEL_TIMEOUT_MS = 12_000;

const USER_DAILY_LIMIT: Record<string, number> = { free: 5, growth: 30, scale: 100 };

type LayoutId = 'certificate' | 'og_image' | 'product_banner' | 'social_card';
type FontKey = 'serif' | 'sans' | 'display' | 'mono';

interface Palette {
  bg: string;
  text: string;
  accent: string;
  muted: string;
}

export interface TemplateSpec {
  layout: LayoutId;
  title: string;
  palette: Palette;
  font: FontKey;
  brand: string;
  eyebrow: string;
  intro: string;
  body: string;
}

// ---------------------------------------------------------------- helpers

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Static copy must never introduce {{placeholders}} or markup of its own. */
function cleanCopy(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[{}<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const HEX = /^#[0-9a-f]{6}$/i;

function hexOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX.test(value.trim()) ? value.trim().toLowerCase() : fallback;
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Models like to produce pretty but unreadable palettes; enforce legibility in code. */
function legiblePalette(p: Palette): Palette {
  const readable = luminance(p.bg) > 0.4 ? '#111827' : '#f8fafc';
  const text = contrast(p.bg, p.text) >= 4.5 ? p.text : readable;
  const muted = contrast(p.bg, p.muted) >= 3 ? p.muted : text;
  const accent = contrast(p.bg, p.accent) >= 3 ? p.accent : text;
  return { bg: p.bg, text, muted, accent };
}

const DEFAULT_PALETTE: Palette = { bg: '#0f172a', text: '#f8fafc', accent: '#38bdf8', muted: '#94a3b8' };

const FONTS: Record<FontKey, { url: string; display: string; body: string }> = {
  serif: {
    url: 'family=Fraunces:ital,wght@0,600;1,600&family=Inter:wght@400;500;600',
    display: "'Fraunces', Georgia, serif",
    body: "'Inter', sans-serif",
  },
  sans: {
    url: 'family=Inter:wght@400;500;600;800',
    display: "'Inter', sans-serif",
    body: "'Inter', sans-serif",
  },
  display: {
    url: 'family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500',
    display: "'Space Grotesk', 'Inter', sans-serif",
    body: "'Inter', sans-serif",
  },
  mono: {
    url: 'family=JetBrains+Mono:wght@500;800&family=Inter:wght@400;500',
    display: "'JetBrains Mono', monospace",
    body: "'Inter', sans-serif",
  },
};

function head(spec: TemplateSpec, width: number, height: number, extraCss: string): string {
  const f = FONTS[spec.font];
  const p = spec.palette;
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    @import url('https://fonts.googleapis.com/css2?${f.url}&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: ${width}px; height: ${height}px; position: relative; overflow: hidden;
           background: ${p.bg}; color: ${p.text}; font-family: ${f.body}; }
    .display { font-family: ${f.display}; }
    .clamp { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; }
${extraCss}
  </style>
</head>
`;
}

// ---------------------------------------------------------------- layouts

interface LayoutDef {
  category: string;
  width: number;
  height: number;
  /** variable key -> sample value shown in the editor/preview */
  variables: Record<string, string>;
  defaults: { eyebrow: string; intro: string; body: string };
  build: (spec: TemplateSpec) => string;
}

const PLACEHOLDER_IMG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Crect width='600' height='600' rx='40' fill='%23888888' fill-opacity='.25'/%3E%3Ccircle cx='300' cy='260' r='90' fill='%23888888' fill-opacity='.4'/%3E%3C/svg%3E";

const LAYOUTS: Record<LayoutId, LayoutDef> = {
  og_image: {
    category: 'og_image',
    width: 1200,
    height: 630,
    variables: {
      title: 'How we cut our build time in half',
      subtitle: 'Lessons from migrating a monorepo to incremental builds',
      author: 'Alex Morgan',
    },
    defaults: { eyebrow: '', intro: '', body: '' },
    build(s) {
      const p = s.palette;
      return (
        head(
          s,
          1200,
          630,
          `    .bar { position:absolute; left:0; top:0; bottom:0; width:16px; background:${p.accent}; }
    .orb { position:absolute; right:-140px; top:-140px; width:460px; height:460px; border-radius:50%; background:${p.accent}; opacity:.14; }
    .wrap { position:absolute; inset:0; padding:64px 80px 56px 88px; display:flex; flex-direction:column; justify-content:space-between; }
    .brand { font-size:26px; letter-spacing:.14em; text-transform:uppercase; color:${p.accent}; font-weight:600; }
    h1 { font-size:68px; line-height:1.08; letter-spacing:-.02em; -webkit-line-clamp:3; }
    .sub { margin-top:22px; font-size:30px; line-height:1.3; color:${p.muted}; -webkit-line-clamp:2; }
    .foot { display:flex; justify-content:space-between; align-items:center; font-size:26px; color:${p.muted}; }`
        ) +
        `<body>
  <div class="bar"></div><div class="orb"></div>
  <div class="wrap">
    <div class="brand">${esc(s.brand)}</div>
    <div>
      <h1 class="display clamp">{{title}}</h1>
      <p class="sub clamp">{{subtitle}}</p>
    </div>
    <div class="foot"><span>{{author}}</span></div>
  </div>
</body>
</html>`
      );
    },
  },

  certificate: {
    category: 'certificate',
    width: 1600,
    height: 1131,
    variables: {
      recipient_name: 'Anna Kovalenko',
      course_name: 'Python for Beginners',
      date: 'December 13, 2026',
      signer: 'Ivan Petrenko',
    },
    defaults: {
      eyebrow: 'Certificate of Completion',
      intro: 'This certifies that',
      body: 'has successfully completed the course',
    },
    build(s) {
      const p = s.palette;
      return (
        head(
          s,
          1600,
          1131,
          `    .f1 { position:absolute; inset:36px; border:3px solid ${p.accent}; }
    .f2 { position:absolute; inset:50px; border:1px solid ${p.muted}; }
    .center { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:0 170px 90px; }
    .eyebrow { font-size:24px; letter-spacing:.5em; text-transform:uppercase; color:${p.accent}; margin-bottom:44px; }
    .intro { font-size:30px; color:${p.muted}; margin-bottom:18px; }
    .name { font-size:92px; line-height:1.1; margin-bottom:34px; padding:0 40px 18px; border-bottom:2px solid ${p.accent}; -webkit-line-clamp:2; }
    .body { font-size:28px; color:${p.muted}; margin-bottom:16px; }
    .course { font-size:52px; color:${p.accent}; -webkit-line-clamp:2; }
    .bottom { position:absolute; left:150px; right:150px; bottom:110px; display:flex; justify-content:space-between; align-items:flex-end; font-size:24px; color:${p.muted}; }
    .sig { text-align:center; min-width:300px; }
    .sig .line { border-top:2px solid ${p.muted}; margin-bottom:10px; }
    .sig .who { font-size:30px; color:${p.text}; }
    .brand { font-size:22px; letter-spacing:.3em; text-transform:uppercase; color:${p.accent}; }`
        ) +
        `<body>
  <div class="f1"></div><div class="f2"></div>
  <div class="center">
    <p class="eyebrow">${esc(s.eyebrow)}</p>
    <p class="intro">${esc(s.intro)}</p>
    <h1 class="name display clamp">{{recipient_name}}</h1>
    <p class="body">${esc(s.body)}</p>
    <p class="course display clamp">{{course_name}}</p>
  </div>
  <div class="bottom">
    <div class="sig"><div class="who">{{date}}</div></div>
    <div class="brand">${esc(s.brand)}</div>
    <div class="sig"><div class="line"></div><div class="who">{{signer}}</div></div>
  </div>
</body>
</html>`
      );
    },
  },

  product_banner: {
    category: 'banner',
    width: 1080,
    height: 1080,
    variables: {
      product_name: 'Wireless Headphones Pro',
      price: '$129',
      old_price: '$189',
      badge: '-30%',
      image_url: PLACEHOLDER_IMG,
    },
    defaults: { eyebrow: '', intro: '', body: '' },
    build(s) {
      const p = s.palette;
      return (
        head(
          s,
          1080,
          1080,
          `    .card { position:absolute; left:60px; right:60px; top:60px; height:600px; border-radius:36px; background:${p.accent}; opacity:1; overflow:hidden; display:flex; align-items:center; justify-content:center; }
    .card::before { content:''; position:absolute; inset:0; background:${p.bg}; opacity:.78; }
    .card img { position:relative; max-width:82%; max-height:82%; object-fit:contain; }
    .badge { position:absolute; left:92px; top:92px; z-index:2; background:${p.accent}; color:${p.bg}; font-weight:800; font-size:38px; padding:12px 28px; border-radius:999px; }
    .info { position:absolute; left:60px; right:60px; top:700px; }
    h1 { font-size:66px; line-height:1.08; letter-spacing:-.02em; -webkit-line-clamp:2; }
    .prices { margin-top:26px; display:flex; align-items:baseline; gap:28px; }
    .price { font-size:96px; font-weight:800; color:${p.accent}; line-height:1; }
    .old { font-size:46px; color:${p.muted}; text-decoration:line-through; }
    .brand { position:absolute; left:60px; bottom:44px; font-size:24px; letter-spacing:.2em; text-transform:uppercase; color:${p.muted}; }`
        ) +
        `<body>
  <div class="card"><img src="{{image_url}}" alt="" /></div>
  <div class="badge">{{badge}}</div>
  <div class="info">
    <h1 class="display clamp">{{product_name}}</h1>
    <div class="prices"><span class="price display">{{price}}</span><span class="old">{{old_price}}</span></div>
  </div>
  <div class="brand">${esc(s.brand)}</div>
</body>
</html>`
      );
    },
  },

  social_card: {
    category: 'social',
    width: 1080,
    height: 1350,
    variables: {
      quote: 'Good design is as little design as possible.',
      author: 'Dieter Rams',
      handle: '@visora',
    },
    defaults: { eyebrow: '', intro: '', body: '' },
    build(s) {
      const p = s.palette;
      return (
        head(
          s,
          1080,
          1350,
          `    .mark { position:absolute; left:80px; top:70px; font-size:260px; line-height:1; color:${p.accent}; opacity:.9; }
    .qwrap { position:absolute; left:90px; right:90px; top:300px; bottom:320px; display:flex; align-items:center; }
    .q { font-size:72px; line-height:1.18; letter-spacing:-.01em; -webkit-line-clamp:8; }
    .rule { position:absolute; left:90px; top:1090px; width:120px; height:6px; background:${p.accent}; }
    .who { position:absolute; left:90px; right:90px; top:1130px; font-size:40px; font-weight:600; }
    .handle { position:absolute; left:90px; right:90px; top:1190px; font-size:30px; color:${p.muted}; }
    .brand { position:absolute; right:90px; bottom:60px; font-size:22px; letter-spacing:.2em; text-transform:uppercase; color:${p.muted}; }`
        ) +
        `<body>
  <div class="mark display">&ldquo;</div>
  <div class="qwrap"><p class="q display clamp">{{quote}}</p></div>
  <div class="rule"></div>
  <p class="who">{{author}}</p>
  <p class="handle">{{handle}}</p>
  <div class="brand">${esc(s.brand)}</div>
</body>
</html>`
      );
    },
  },
};

// -------------------------------------------------------- spec: validate / fallback

const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];
const FONT_KEYS: FontKey[] = ['serif', 'sans', 'display', 'mono'];

function normalizeSpec(raw: unknown): TemplateSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.layout !== 'string' || !LAYOUT_IDS.includes(r.layout as LayoutId)) return null;
  const layout = r.layout as LayoutId;
  const def = LAYOUTS[layout];
  const pal = (r.palette && typeof r.palette === 'object' ? r.palette : {}) as Record<string, unknown>;
  return {
    layout,
    title: cleanCopy(r.title, 60) || 'AI template',
    palette: legiblePalette({
      bg: hexOr(pal.bg, DEFAULT_PALETTE.bg),
      text: hexOr(pal.text, DEFAULT_PALETTE.text),
      accent: hexOr(pal.accent, DEFAULT_PALETTE.accent),
      muted: hexOr(pal.muted, DEFAULT_PALETTE.muted),
    }),
    font: FONT_KEYS.includes(r.font as FontKey) ? (r.font as FontKey) : 'sans',
    brand: cleanCopy(r.brand, 28),
    eyebrow: cleanCopy(r.eyebrow, 50) || def.defaults.eyebrow,
    intro: cleanCopy(r.intro, 50) || def.defaults.intro,
    body: cleanCopy(r.body, 70) || def.defaults.body,
  };
}

const PALETTES: { match: RegExp; palette: Palette }[] = [
  { match: /(green|зел[её]н|зелен|emerald|forest)/i, palette: { bg: '#0f2a22', text: '#f4f1e8', accent: '#d4af37', muted: '#9bb5a8' } },
  { match: /(red|красн|червон|crimson)/i, palette: { bg: '#1c0a0a', text: '#fff5f5', accent: '#ef4444', muted: '#d19a9a' } },
  { match: /(purple|violet|фиолет|фіолет|пурпур)/i, palette: { bg: '#1e1033', text: '#f5f3ff', accent: '#a78bfa', muted: '#b4a7d6' } },
  { match: /(orange|оранж|помаранч)/i, palette: { bg: '#1f1209', text: '#fff7ed', accent: '#fb923c', muted: '#d6b79b' } },
  { match: /(light|white|светл|світл|біл|бел|minimal|минимал|мінімал)/i, palette: { bg: '#fafaf9', text: '#1c1917', accent: '#2563eb', muted: '#6b7280' } },
  { match: /(blue|син|блакит|голуб)/i, palette: { bg: '#0b1b3a', text: '#f1f5f9', accent: '#38bdf8', muted: '#94a3b8' } },
];

/** Used when the model is unavailable or over budget: no tokens, still a usable template. */
export function heuristicSpec(prompt: string): TemplateSpec {
  let layout: LayoutId = 'og_image';
  if (/(certificate|diploma|сертификат|сертифікат|диплом|award|грамот)/i.test(prompt)) layout = 'certificate';
  else if (/(product|price|sale|discount|banner|товар|цен|ціна|скидк|знижк|акци|баннер|каталог)/i.test(prompt)) layout = 'product_banner';
  else if (/(quote|цитат|instagram|story|stories|post|пост)/i.test(prompt)) layout = 'social_card';

  const palette = PALETTES.find((x) => x.match.test(prompt))?.palette ?? DEFAULT_PALETTE;
  const font: FontKey = layout === 'certificate' ? 'serif' : /(code|dev|tech|разработ|розроб)/i.test(prompt) ? 'mono' : 'display';
  const def = LAYOUTS[layout];
  return {
    layout,
    title: cleanCopy(prompt, 40) || 'New template',
    palette: legiblePalette(palette),
    font,
    brand: '',
    eyebrow: def.defaults.eyebrow,
    intro: def.defaults.intro,
    body: def.defaults.body,
  };
}

export function buildTemplate(spec: TemplateSpec) {
  const def = LAYOUTS[spec.layout];
  return {
    title: spec.title,
    category: def.category,
    width: def.width,
    height: def.height,
    html_body: def.build(spec),
    default_variables: def.variables,
  };
}

// ---------------------------------------------------------------- model call

const SYSTEM_PROMPT = `You design image templates. Reply with ONE JSON object and nothing else.
Keys: "layout" one of certificate|og_image|product_banner|social_card; "title" short template name; "palette" {"bg","text","accent","muted"} as #RRGGBB (text must contrast strongly with bg); "font" one of serif|sans|display|mono; "brand" short brand name or ""; "eyebrow","intro","body" short static captions (only used by certificate: eyebrow=heading like "Certificate of Completion", intro="This certifies that", body="has successfully completed the course"; otherwise ""). Write captions and title in the language of the request.`;

async function askModel(env: Env, prompt: string): Promise<TemplateSpec | null> {
  if (!env.AI) return null;
  try {
    const result = await Promise.race([
      env.AI.run(MODEL, {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        max_tokens: 300,
        temperature: 0.3,
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), MODEL_TIMEOUT_MS)),
    ]);
    const response = (result as { response?: unknown } | null)?.response;
    if (response && typeof response === 'object') return normalizeSpec(response);
    if (typeof response !== 'string') return null;
    const start = response.indexOf('{');
    const end = response.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    return normalizeSpec(JSON.parse(response.slice(start, end + 1)));
  } catch (err) {
    console.error('AI template generation failed', err);
    return null;
  }
}

// ---------------------------------------------------------------- handler

function todayStartIso(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function authenticateForAi(request: Request, supabase: SupabaseClient) {
  const [scheme, token] = (request.headers.get('Authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return { error: json({ success: false, error: 'Missing or malformed Authorization header. Expected: Bearer <api_key>' }, 401) };
  }
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, subscription_plan, prepaid_status')
    .eq('api_key', token)
    .single();
  if (error || !profile) return { error: json({ success: false, error: 'Invalid API key.' }, 401) };
  const plan = profile.prepaid_status === 'expired' ? 'free' : profile.subscription_plan;
  return { profile: { id: profile.id as string, limit: USER_DAILY_LIMIT[plan] ?? USER_DAILY_LIMIT.free } };
}

/**
 * Rows since 00:00 UTC, or null when the count is unknown. Callers must
 * treat null as "refuse", never as zero: a HEAD count against a missing
 * table comes back from supabase-js as `count: null` with *no* error, so
 * `count ?? 0` silently turned every limit off.
 */
async function countSince(
  supabase: SupabaseClient,
  filter: { userId?: string; usedAi?: boolean; upToId?: number }
): Promise<number | null> {
  let query = supabase.from('ai_generations').select('id', { count: 'exact', head: true }).gte('created_at', todayStartIso());
  if (filter.userId) query = query.eq('user_id', filter.userId);
  if (filter.usedAi) query = query.eq('used_ai', true);
  if (filter.upToId !== undefined) query = query.lte('id', filter.upToId);
  const { count, error } = await query;
  if (error || typeof count !== 'number') {
    console.error('Could not count ai_generations (is migration 0038 applied?)', error);
    return null;
  }
  return count;
}

function limitsUnavailable(): Response {
  return json({ success: false, error: 'AI generation is temporarily unavailable. Please try again later or pick a preset template.' }, 503);
}

/** GET /api/v1/ai/template — how many generations are left today. */
export async function handleAiStatus(request: Request, supabase: SupabaseClient): Promise<Response> {
  const auth = await authenticateForAi(request, supabase);
  if (auth.error) return auth.error;
  const used = await countSince(supabase, { userId: auth.profile.id });
  if (used === null) return limitsUnavailable();
  return json({ success: true, data: { limit: auth.profile.limit, remaining: Math.max(0, auth.profile.limit - used) } });
}

/** POST /api/v1/ai/template { prompt } — returns a ready-to-insert template. */
export async function handleAiTemplate(request: Request, env: Env, supabase: SupabaseClient): Promise<Response> {
  const auth = await authenticateForAi(request, supabase);
  if (auth.error) return auth.error;
  const { id: userId, limit } = auth.profile;

  let body: { prompt?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: 'Body must be JSON: { "prompt": "..." }' }, 400);
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.replace(/\s+/g, ' ').trim() : '';
  if (prompt.length < 3) return json({ success: false, error: 'Describe the template in a few words.' }, 400);
  if (prompt.length > MAX_PROMPT_CHARS) {
    return json({ success: false, error: `Keep the description under ${MAX_PROMPT_CHARS} characters.` }, 400);
  }

  const promptHash = await sha256Hex(prompt.toLowerCase());

  // Take a slot *before* doing any work, then check its position among
  // today's rows. Checking first and logging afterwards let parallel
  // requests all see the same count and slip past the limit. If the slot
  // can't be recorded, nothing is generated.
  const { data: slot, error: slotError } = await supabase
    .from('ai_generations')
    .insert({ user_id: userId, prompt_hash: promptHash })
    .select('id')
    .single();
  if (slotError || !slot) {
    console.error('Could not record AI generation (is migration 0038 applied?)', slotError);
    return limitsUnavailable();
  }
  const releaseSlot = async () => {
    const { error } = await supabase.from('ai_generations').delete().eq('id', slot.id);
    if (error) console.error('Could not release AI generation slot', error);
  };

  const used = await countSince(supabase, { userId, upToId: slot.id });
  if (used === null) {
    await releaseSlot();
    return limitsUnavailable();
  }
  if (used > limit) {
    await releaseSlot();
    return json(
      { success: false, error: `Daily AI limit reached (${limit}). It resets at 00:00 UTC — or pick a preset template.`, limit, remaining: 0 },
      429
    );
  }

  let spec: TemplateSpec | null = null;
  let usedAi = false;
  let source: 'cache' | 'ai' | 'fallback' = 'fallback';

  // Same description asked before (by anyone): reuse it, no model call.
  const since = new Date(Date.now() - CACHE_DAYS * 86_400_000).toISOString();
  const { data: cached } = await supabase
    .from('ai_generations')
    .select('spec')
    .eq('prompt_hash', promptHash)
    .not('spec', 'is', null)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1);
  if (cached?.[0]?.spec) {
    spec = normalizeSpec(cached[0].spec);
    if (spec) source = 'cache';
  }

  if (!spec) {
    const cap = Number.parseInt(env.AI_DAILY_CAP ?? '', 10) || DEFAULT_GLOBAL_CAP;
    const globalUsed = await countSince(supabase, { usedAi: true });
    if (env.AI && globalUsed !== null && globalUsed < cap) {
      usedAi = true;
      spec = await askModel(env, prompt);
      if (spec) source = 'ai';
    }
  }
  if (!spec) spec = heuristicSpec(prompt);

  const { error: updateError } = await supabase
    .from('ai_generations')
    .update({ spec, used_ai: usedAi })
    .eq('id', slot.id);
  if (updateError) console.error('Failed to store AI generation result', updateError);

  return json({
    success: true,
    data: {
      ...buildTemplate(spec),
      source,
      limit,
      remaining: Math.max(0, limit - used),
    },
  });
}
