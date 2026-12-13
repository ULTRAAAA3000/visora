import { isBotRequest } from './_lib/bots';
import { SNAPSHOTS, esc, jsonLd } from './_lib/snapshots';
import { ROUTE_META, NOINDEX_PREFIXES, USE_CASES, SITE_URL, DEFAULT_OG_IMAGE } from '../src/content/seo';
import { breadcrumbJsonLd } from '../src/content/structuredData';

// What this middleware does for every HTML request:
//
// 1. Per-page <head> for EVERYONE. The SPA shell (index.html) used to ship
//    the homepage's title, description and `canonical=/` on every route,
//    so until JS ran every page claimed to be a duplicate of the homepage.
//    Now title/description/canonical/OG/Twitter tags come from
//    src/content/seo.ts and are written into the HTML on the edge, for
//    browsers and crawlers alike.
//
// 2. Static snapshots for crawlers. Many AI crawlers and link unfurlers
//    don't run JS, so known bots get a server-rendered snapshot of the
//    page's real content (functions/_lib/snapshots.ts) with the same head
//    and a site-wide link list for internal linking.
//
// 3. Correct status codes. Unknown URLs used to return the SPA with 200
//    ("soft 404" in Search Console). They now return 404 + noindex while
//    still rendering the app's NotFound page. Private/auth routes get
//    `X-Robots-Tag: noindex`, and `/docs/` style trailing slashes 301 to
//    the canonical path.

const PUBLIC_EXTRA = ['/login', '/forgot-password', '/reset-password', '/connect'];

function isPrivate(path: string): boolean {
  return NOINDEX_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

function isKnownRoute(path: string): boolean {
  return path in ROUTE_META || PUBLIC_EXTRA.includes(path) || isPrivate(path);
}

function looksLikeAsset(path: string): boolean {
  const last = path.split('/').pop() ?? '';
  return last.includes('.') || path.startsWith('/assets/');
}

const SITE_LINKS = [
  ['/', 'Visora home'],
  ...USE_CASES.map((uc) => [`/${uc.slug}`, uc.label]),
  ['/templates', 'Template gallery'],
  ['/docs', 'API documentation'],
  ['/guide', 'Getting started guide'],
  ['/about', 'About'],
  ['/changelog', 'Changelog'],
  ['/contact', 'Contact'],
  ['/signup', 'Sign up free'],
] as const;

const SITE_NAV_HTML = `<nav aria-label="Site"><ul>${SITE_LINKS.map(
  ([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`
).join('')}</ul></nav>`;

function headTags(path: string): string {
  const meta = ROUTE_META[path];
  const url = `${SITE_URL}${path === '/' ? '/' : path}`;
  const tags = [
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${DEFAULT_OG_IMAGE}" />`,
  ];
  if (path !== '/') {
    const name = meta.title.split(/ [·|—] /)[0];
    tags.push(jsonLd(breadcrumbJsonLd(path, name)));
  }
  return tags.join('\n    ');
}

const REPLACED_SELECTORS = [
  'meta[name="description"]',
  'link[rel="canonical"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
  'meta[name="twitter:card"]',
  'meta[name="twitter:title"]',
  'meta[name="twitter:description"]',
  'meta[name="twitter:image"]',
];

function withPageHead(response: Response, path: string, isSnapshot: boolean): Response {
  const meta = ROUTE_META[path];
  let rewriter = new HTMLRewriter().on('title', {
    element(el) {
      el.setInnerContent(meta.title);
    },
  });
  for (const selector of REPLACED_SELECTORS) {
    rewriter = rewriter.on(selector, {
      element(el) {
        el.remove();
      },
    });
  }
  rewriter = rewriter.on('head', {
    element(el) {
      el.append(headTags(path), { html: true });
    },
  });
  if (isSnapshot) {
    rewriter = rewriter.on('body', {
      element(el) {
        el.append(SITE_NAV_HTML, { html: true });
      },
    });
  }
  // The shell's ETag is shared by every route and doesn't change when
  // seo.ts does, so drop it to avoid browsers revalidating into stale meta.
  const headers = new Headers(response.headers);
  headers.delete('etag');
  return rewriter.transform(new Response(response.body, { status: response.status, headers }));
}

function withHeader(response: Response, name: string, value: string, status?: number): Response {
  const headers = new Headers(response.headers);
  headers.set(name, value);
  return new Response(response.body, { status: status ?? response.status, statusText: response.statusText, headers });
}

export const onRequest: PagesFunction = async (context) => {
  const { request } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') return context.next();

  const url = new URL(request.url);
  const path = url.pathname;

  if (looksLikeAsset(path)) return context.next();

  if (path.length > 1 && path.endsWith('/')) {
    url.pathname = path.replace(/\/+$/, '') || '/';
    return Response.redirect(url.toString(), 301);
  }

  if (path in ROUTE_META) {
    const snapshot = SNAPSHOTS[path];
    if (snapshot && isBotRequest(request.headers.get('user-agent'))) {
      const res = new Response(snapshot(), {
        headers: {
          'content-type': 'text/html; charset=UTF-8',
          'cache-control': 'public, max-age=3600',
        },
      });
      return withPageHead(res, path, true);
    }
    return withPageHead(await context.next(), path, false);
  }

  const res = await context.next();

  if (isPrivate(path) || PUBLIC_EXTRA.includes(path)) {
    return withHeader(res, 'X-Robots-Tag', 'noindex');
  }

  if (!isKnownRoute(path) && (res.headers.get('content-type') ?? '').includes('text/html')) {
    return withHeader(res, 'X-Robots-Tag', 'noindex', 404);
  }

  return res;
};
