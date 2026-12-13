// schema.org JSON-LD builders shared by the React app and the Pages
// middleware snapshots. Dependency-free for the same reason as seo.ts.
import { SITE_URL, SITE_NAME, type UseCase } from './seo';

export const ORGANIZATION_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/apple-touch-icon.png`,
  email: 'visora.image@gmail.com',
};

// alternateName helps Google tell this Visora apart from the many other
// products with the same name (GSC shows "visora ai", "visora company"…).
export const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  alternateName: ['Visora HTML to Image API', 'visor-a.com'],
  url: `${SITE_URL}/`,
};

// Prices mirror PricingSection.tsx (prepaid 30-day periods). Marketing
// copy only — billing logic lives elsewhere and is not driven by this.
export const SOFTWARE_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  description:
    'AI template generator and bulk image API: describe a certificate, banner or OG image, get an editable template, then render it pixel-perfect with real headless Chromium via API or from a spreadsheet.',
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Web',
  offers: [
    { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'USD', description: '500 credits per 30 days, 1 API key' },
    { '@type': 'Offer', name: 'Growth', price: '20', priceCurrency: 'USD', description: '10,000 credits per 30 days, 5 API keys, 4K output, webhooks, no watermark' },
    { '@type': 'Offer', name: 'Scale', price: '50', priceCurrency: 'USD', description: '30,000 credits per 30 days, unlimited API keys, priority queue, Scale-exclusive templates' },
  ],
};

export function faqJsonLd(useCase: UseCase) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: useCase.faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function breadcrumbJsonLd(path: string, name: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name, item: `${SITE_URL}${path}` },
    ],
  };
}
