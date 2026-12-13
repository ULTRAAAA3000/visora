// Single source of truth for public-page SEO copy.
//
// Imported by BOTH the React app (usePageMeta, use-case pages) and the
// Cloudflare Pages middleware (functions/_middleware.ts), which bakes the
// same title/description/canonical into the HTML before any JS runs. Keep
// this file dependency-free: it is bundled into the Pages Function too.

export const SITE_URL = 'https://visor-a.com';
export const SITE_NAME = 'Visora';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

export interface RouteMeta {
  /** Full <title>, already including the brand. */
  title: string;
  description: string;
}

/** Use-case landing pages — each one targets a specific non-brand search. */
export interface UseCase {
  slug: string;
  /** Short label for nav/footer links. */
  label: string;
  meta: RouteMeta;
  eyebrow: string;
  h1: string;
  intro: string;
  sections: { heading: string; paragraphs: string[]; bullets?: string[] }[];
  steps: { title: string; text: string }[];
  code?: string;
  faq: { q: string; a: string }[];
  ctaLabel: string;
}

const RENDER_EXAMPLE = `curl -X POST https://api.visor-a.com/api/v1/render \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "template_id": "YOUR_TEMPLATE_ID",
    "format": "png",
    "data": { "title": "Hello from Visora" }
  }'

# → { "success": true, "data": { "url": "https://api.visor-a.com/renders/…png", "width": 1200, "height": 630 } }`;

export const USE_CASES: UseCase[] = [
  {
    slug: 'ai-template-generator',
    label: 'AI Template Generator',
    meta: {
      title: 'AI Template Generator for Certificates, Banners & OG Images | Visora',
      description:
        'Describe the image you need in one sentence and get an editable template with fields. Then render it pixel-perfect, in bulk from Excel/CSV, or via API. Free to try.',
    },
    eyebrow: 'AI template generator',
    h1: 'Describe the image. Get a template you can render a thousand times.',
    intro:
      'Tell Visora what you need, for example "certificate for a Python course, navy and gold" or "sale banner with price and discount badge". AI designs an editable template with ready-made fields. After that, every render is exact and repeatable, because it is plain Chromium, not an image model.',
    sections: [
      {
        heading: 'AI where it helps, precision where it matters',
        paragraphs: [
          'Image-generation models are good at one-off pictures but cannot put a name in exactly the same spot on 500 certificates. Visora uses AI only for the design step: it chooses a layout, colours, fonts and the wording of the static text. The result is a normal HTML template that renders identically every time.',
          'Because the template is created once and reused, generating a thousand images costs no AI at all, so the free plan can stay generous.',
        ],
      },
      {
        heading: 'What you can create',
        paragraphs: [],
        bullets: [
          'Certificates and diplomas with name, course, date and signer fields',
          'Open Graph images with title, subtitle and author',
          'Product banners with photo, price, old price and discount badge',
          'Quote and announcement cards for Instagram and Telegram',
        ],
      },
      {
        heading: 'You stay in control',
        paragraphs: [
          'The generated template opens in the editor with a live preview. Change any text or colour, edit the HTML, add your own fields, then use it from the dashboard, a spreadsheet upload or the API. You can write the request in English, Ukrainian or Russian.',
          'If the AI is busy, Visora falls back to a built-in layout chosen from your description, so you always get a usable template.',
        ],
      },
    ],
    steps: [
      { title: 'Describe it', text: 'One or two sentences: what it is, the colours, the mood.' },
      { title: 'Edit the result', text: 'Adjust text and colours with a live preview.' },
      { title: 'Render at scale', text: 'One click, a spreadsheet of rows, or an API call.' },
    ],
    faq: [
      {
        q: 'Is the AI generator free?',
        a: 'Yes. The Free plan includes 5 AI generations per day, Growth 30 and Scale 100. Generating a template does not use render credits.',
      },
      {
        q: 'Does AI generate every image?',
        a: 'No. AI only designs the template once. Every image after that is rendered by a real browser from your data, so results are exact and consistent.',
      },
      {
        q: 'What languages can I write in?',
        a: 'English, Ukrainian and Russian work well. The caption text on the template follows the language of your description.',
      },
      {
        q: 'Can I change the result?',
        a: 'Yes. Every generated template is a normal template in your account with a live-preview editor.',
      },
    ],
    ctaLabel: 'Try the AI generator free',
  },
  {
    slug: 'html-to-image-api',
    label: 'HTML to Image API',
    meta: {
      title: 'HTML to Image API — Render HTML & CSS to PNG or JPEG | Visora',
      description:
        'Convert HTML, CSS and Tailwind templates to PNG or JPEG with one REST call. Real headless Chromium, cached image URLs, free plan with 500 renders.',
    },
    eyebrow: 'HTML to image API',
    h1: 'Turn HTML and CSS into images with one API call',
    intro:
      'Visora renders your HTML and Tailwind CSS in a real headless Chromium browser and returns a hosted PNG or JPEG URL. Whatever your browser can display, Visora can turn into an image: custom fonts, gradients, flexbox, grid, SVG.',
    sections: [
      {
        heading: 'Why render HTML instead of drawing images in code',
        paragraphs: [
          'Canvas libraries and image SDKs make you position every element by hand. HTML and CSS already solve layout, text wrapping and fonts, and your team already knows them. Write the design once as a template, then send only the data that changes.',
          'Because Visora uses a real browser rather than an AI image model, the output is exact and repeatable: the same template with the same data always produces the same pixels.',
        ],
      },
      {
        heading: 'What you get',
        paragraphs: [],
        bullets: [
          'A REST endpoint: POST a template ID and a JSON object, get an image URL back.',
          'Templates with {{variables}}, written in plain HTML or Tailwind CSS in the built-in editor with live preview.',
          'PNG or JPEG output, served from a CDN-backed URL you can store and reuse.',
          'Automatic caching: identical requests return the stored image instead of rendering again.',
          'Webhooks when a render finishes (Growth and Scale plans).',
          'No-code options: bulk generation from CSV or Excel, a WordPress shortcode, a Make.com app and a Telegram bot.',
        ],
      },
    ],
    steps: [
      { title: 'Create a free account', text: 'You get an API key right away, no card required.' },
      { title: 'Pick or write a template', text: 'Start from a preset or paste your own HTML/Tailwind and mark dynamic parts as {{variables}}.' },
      { title: 'Call the API', text: 'Send the template ID and your data. The response contains the image URL.' },
    ],
    code: RENDER_EXAMPLE,
    faq: [
      {
        q: 'Which CSS features are supported?',
        a: 'Everything a current Chromium browser supports, including flexbox, grid, web fonts, gradients, SVG and Tailwind utility classes. Visora screenshots a real browser page, so there is no CSS subset to learn.',
      },
      {
        q: 'Can I use it for free?',
        a: 'Yes. The Free plan includes 500 renders every 30 days and one API key. Free renders carry a small Visora badge; paid plans remove it.',
      },
      {
        q: 'What image formats can I get?',
        a: 'PNG (default) or JPEG. Free renders go up to 1200×630; paid plans support up to 4K.',
      },
      {
        q: 'Do I need to host anything?',
        a: 'No. Rendering runs on Visora, and the returned image URL is hosted for you.',
      },
    ],
    ctaLabel: 'Get a free API key',
  },
  {
    slug: 'og-image-generator',
    label: 'OG Image Generator',
    meta: {
      title: 'Dynamic OG Image Generator API for Every Page | Visora',
      description:
        'Generate Open Graph images for every blog post, product and page automatically. Design the og:image once in HTML, fill it with data via API. Free plan available.',
    },
    eyebrow: 'Open Graph image generator',
    h1: 'Automatic OG images for every page you publish',
    intro:
      'A good og:image decides whether a link gets clicked on X, LinkedIn, Slack, Telegram or Facebook. Visora generates a branded 1200×630 social preview for every page from a single HTML template, so you never design share images by hand again.',
    sections: [
      {
        heading: 'How it works',
        paragraphs: [
          'Design your OG image once as an HTML template with variables such as {{title}}, {{author}} or {{price}}. When a page is published, call the Visora API with that page\'s data and put the returned URL into your og:image and twitter:image meta tags.',
          'Repeat requests with the same data come back from cache, so you can safely call the API at build time or on every request.',
        ],
      },
      {
        heading: 'Works with any stack',
        paragraphs: [
          'Visora is a plain HTTPS API, so it works from Next.js, Nuxt, Astro, Gatsby, Hugo, Laravel, Django, Rails, Shopify apps or a simple script. WordPress sites can use the Visora plugin and its [visora_render] shortcode without writing code.',
        ],
        bullets: [
          'Blog posts and documentation pages',
          'Product and listing pages in online stores',
          'Event, job and real-estate listings',
          'User profiles and shareable results pages',
        ],
      },
    ],
    steps: [
      { title: 'Choose an OG template', text: 'Start from an OG preset in the template gallery or write your own 1200×630 HTML.' },
      { title: 'Render per page', text: 'Call the API with the page title and any other fields when the page is built or published.' },
      { title: 'Set the meta tags', text: 'Use the returned URL as og:image and twitter:image.' },
    ],
    code: RENDER_EXAMPLE,
    faq: [
      {
        q: 'What size should an OG image be?',
        a: '1200×630 pixels is the standard size used by Facebook, LinkedIn, X and most messengers. Visora templates default to it.',
      },
      {
        q: 'Will the image URL change?',
        a: 'No, not while the template and data stay the same. The URL is stable, so you can store it in your CMS or database.',
      },
      {
        q: 'Is there a free plan?',
        a: 'Yes, 500 renders every 30 days. That is enough for most blogs and small sites.',
      },
    ],
    ctaLabel: 'Start generating OG images',
  },
  {
    slug: 'certificate-generator',
    label: 'Bulk Certificate Generator',
    meta: {
      title: 'Bulk Certificate Generator from Excel or CSV | Visora',
      description:
        'Create hundreds of personalised certificates from an Excel or CSV list in minutes. Upload the spreadsheet, map the columns, download a ZIP of PNG certificates. No code needed.',
    },
    eyebrow: 'Bulk certificate generator',
    h1: 'Generate certificates in bulk from a spreadsheet',
    intro:
      'Course completions, webinar attendance, awards, employee recognition: upload an Excel or CSV list of names and Visora creates a personalised certificate for every row. Download them all as a ZIP, or automate it through the API.',
    sections: [
      {
        heading: 'No design skills or code required',
        paragraphs: [
          'Pick a certificate template from the gallery, change the text and colours in the editor, and mark the parts that change per person: name, course, date, score, certificate number. Then upload your spreadsheet in the Bulk tab and match each column to a field.',
          'Visora renders up to 500 rows per batch and packs the images into one ZIP file. Every certificate is rendered from the same template, so names never shift position and fonts never fall back.',
        ],
      },
      {
        heading: 'Good for',
        paragraphs: [],
        bullets: [
          'Online schools and course creators',
          'Webinars, conferences and hackathons',
          'HR teams: training, onboarding and recognition',
          'Clubs, competitions and volunteer programmes',
        ],
      },
      {
        heading: 'Automate it when you outgrow spreadsheets',
        paragraphs: [
          'The same template can be called from the API, a Make.com scenario or a webhook, so certificates can be issued the moment a student finishes a course.',
        ],
      },
    ],
    steps: [
      { title: 'Choose a certificate template', text: 'Use a preset or design your own in HTML.' },
      { title: 'Upload Excel or CSV', text: 'One row per recipient. Match columns such as Name and Date to template fields.' },
      { title: 'Download the ZIP', text: 'Get a PNG certificate for every row, ready to email or print.' },
    ],
    faq: [
      {
        q: 'Which file formats can I upload?',
        a: 'CSV and Excel (.xlsx, .xls). The first row should contain the column names.',
      },
      {
        q: 'How many certificates can I make at once?',
        a: 'Up to 500 rows per batch. Each certificate uses one render from your plan; the Free plan includes 500 renders every 30 days.',
      },
      {
        q: 'Is there a watermark?',
        a: 'Free renders include a small Visora badge. Growth and Scale plans remove it.',
      },
      {
        q: 'Can I use my own design?',
        a: 'Yes. Any HTML/CSS layout works, including your logo, fonts and signature images.',
      },
    ],
    ctaLabel: 'Create certificates free',
  },
  {
    slug: 'product-banner-generator',
    label: 'Product Banner Generator',
    meta: {
      title: 'Product Banner Generator from CSV for E-commerce | Visora',
      description:
        'Create on-brand product banners, sale cards and price tags for your whole catalogue from a CSV, Excel file or API. Same layout every time, no designer needed.',
    },
    eyebrow: 'Product banner generator',
    h1: 'Product banners for your whole catalogue, generated automatically',
    intro:
      'Sales, new arrivals, price drops: when you have hundreds of products, making banners by hand does not scale. Design one template, then let Visora fill in the product name, photo, price and discount for every item.',
    sections: [
      {
        heading: 'From product feed to finished creatives',
        paragraphs: [
          'Export your products to CSV or Excel, upload the file in the Bulk tab and map columns like title, image_url, price and old_price to the template. Visora renders a banner for each product and gives you a ZIP.',
          'For stores that change prices often, call the API from your backend or a Make.com scenario so banners update together with your catalogue.',
        ],
      },
      {
        heading: 'Use the banners for',
        paragraphs: [],
        bullets: [
          'Marketplace and store listings',
          'Instagram, Facebook and Telegram posts',
          'Email campaigns and promo blocks',
          'Price-drop and discount announcements',
        ],
      },
    ],
    steps: [
      { title: 'Pick a banner template', text: 'Start from an e-commerce preset or bring your own HTML.' },
      { title: 'Upload your product list', text: 'CSV or Excel with one product per row.' },
      { title: 'Download or automate', text: 'Get a ZIP now, or call the API whenever products change.' },
    ],
    code: RENDER_EXAMPLE,
    faq: [
      {
        q: 'Can banners include product photos?',
        a: 'Yes. Put the photo URL in a column or API field and use it in an <img> tag in the template.',
      },
      {
        q: 'Which sizes can I make?',
        a: 'Any size you set on the template: square posts, stories, wide banners. Free renders go up to 1200×630, paid plans up to 4K.',
      },
      {
        q: 'Do I need a developer?',
        a: 'No. Bulk generation from a spreadsheet works entirely in the dashboard. The API is there when you want full automation.',
      },
    ],
    ctaLabel: 'Generate product banners',
  },
];

/** Meta for every public route. Policy pages mirror their existing copy. */
export const ROUTE_META: Record<string, RouteMeta> = {
  '/': {
    title: 'Visora — AI Template Generator & Bulk Image API (Free Beta)',
    description:
      'Describe a certificate, banner or OG image and get an editable template. Render it pixel-perfect via API or in bulk from Excel/CSV with real Chromium. Free plan, open beta.',
  },
  '/docs': {
    title: 'API Documentation — Render HTML Templates to PNG/JPEG · Visora',
    description:
      'Visora REST API reference: authentication, the render endpoint, request and response shapes, caching, error codes, rate limits and webhooks.',
  },
  '/guide': {
    title: 'How to Generate Images from HTML Templates · Visora Guide',
    description:
      'Plain-language guide to creating OG images, banners and certificates with Visora: pick a template, fill in data, render via dashboard, spreadsheet or API.',
  },
  '/templates': {
    title: 'Free OG Image, Banner & Certificate Templates · Visora',
    description:
      '30+ ready-made HTML templates for OG images, product banners, certificates and social cards. Use them by template_id — no HTML or CSS writing required.',
  },
  '/about': {
    title: 'About · Visora',
    description:
      'Why Visora exists, how it actually renders images, and who builds it — a small, API-first tool for developers who need brand-accurate images at scale.',
  },
  '/changelog': {
    title: 'Changelog · Visora',
    description: "What's shipped in Visora, in order — new templates, API features, integrations, and fixes.",
  },
  '/contact': {
    title: 'Contact · Visora',
    description: 'Questions, bug reports, feature requests, or partnership inquiries — reach the Visora team directly.',
  },
  '/signup': {
    title: 'Sign Up Free · Visora',
    description: 'Create a free Visora account — 500 renders every 30 days, no credit card required.',
  },
  '/privacy': {
    title: 'Privacy Policy · Visora',
    description:
      'What data Visora collects, which third parties process it (Supabase, Cloudflare, Monobank), and how to exercise your rights.',
  },
  '/terms': {
    title: 'Terms of Service · Visora',
    description: "The terms covering your use of Visora's API, dashboard, and rendering service.",
  },
  '/refund': {
    title: 'Refund Policy · Visora',
    description: '14-day money-back guarantee on your first plan purchase for Visora Growth or Scale, no questions asked.',
  },
  ...Object.fromEntries(USE_CASES.map((uc) => [`/${uc.slug}`, uc.meta])),
};

/** Routes that exist in the app but must never be indexed. */
export const NOINDEX_PREFIXES = ['/login', '/forgot-password', '/reset-password', '/connect', '/dashboard', '/admin'];
