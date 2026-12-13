import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SiteHeader from '../../components/landing/SiteHeader';
import Footer from '../../components/landing/Footer';
import { usePageMeta } from '../../lib/usePageMeta';
import { useAuth } from '../../lib/AuthContext';
import { USE_CASES, type UseCase } from '../../content/seo';
import { faqJsonLd } from '../../content/structuredData';

/**
 * Search-targeted landing page for one use case (see USE_CASES in
 * src/content/seo.ts). The same copy is served as static HTML to crawlers
 * by functions/_lib/snapshots.ts, so edit the data, not this layout.
 */
export default function UseCasePage({ useCase }: { useCase: UseCase }) {
  usePageMeta({ title: useCase.meta.title, description: useCase.meta.description, path: `/${useCase.slug}`, suffix: false });
  const navigate = useNavigate();
  const { session } = useAuth();
  const others = USE_CASES.filter((uc) => uc.slug !== useCase.slug);

  const cta = (
    <button
      onClick={() => navigate(session ? '/dashboard' : '/signup')}
      className="bg-white text-black rounded-full font-medium px-6 sm:px-8 py-2.5 sm:py-3 inline-flex items-center gap-2 hover:bg-gray-200 transition-colors cursor-pointer"
    >
      <span>{session ? 'Go to dashboard' : useCase.ctaLabel}</span>
      <ArrowRight className="w-[18px] h-[18px]" />
    </button>
  );

  return (
    <div className="bg-black min-h-screen">
      <SiteHeader transparentAtTop={false} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(useCase)) }} />

      <article className="max-w-3xl mx-auto px-5 sm:px-8 md:px-10 pt-36 pb-24 text-[#D7E2EA]/80 leading-relaxed">
        <p className="text-xs uppercase tracking-widest text-white/40 mb-3">{useCase.eyebrow}</p>
        <h1 className="text-4xl sm:text-5xl font-bold text-white mb-6">{useCase.h1}</h1>
        <p className="text-lg mb-8">{useCase.intro}</p>
        <div className="flex flex-wrap items-center gap-3 mb-16">
          {cta}
          <Link to="/templates" className="rounded-full font-medium liquid-glass px-6 py-2.5 sm:py-3 text-white hover:bg-white/10 transition-colors">
            Browse templates
          </Link>
        </div>

        <section className="mb-14">
          <h2 className="text-2xl font-semibold text-white mb-6">How it works</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {useCase.steps.map((step, i) => (
              <li key={step.title} className="liquid-glass rounded-2xl p-5">
                <p className="text-xs text-white/40 mb-2">Step {i + 1}</p>
                <p className="text-white font-medium mb-1">{step.title}</p>
                <p className="text-sm">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {useCase.sections.map((section) => (
          <section key={section.heading} className="mb-14">
            <h2 className="text-2xl font-semibold text-white mb-5">{section.heading}</h2>
            <div className="space-y-4">
              {section.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {section.bullets && (
                <ul className="list-disc list-inside space-y-2">
                  {section.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        ))}

        {useCase.code && (
          <section className="mb-14">
            <h2 className="text-2xl font-semibold text-white mb-5">Example request</h2>
            <pre className="bg-white/[0.04] border border-white/10 rounded-xl p-5 overflow-x-auto text-sm font-mono text-[#D7E2EA] leading-relaxed">
              <code>{useCase.code}</code>
            </pre>
            <p className="mt-4">
              Full reference in the{' '}
              <Link to="/docs" className="text-white underline underline-offset-2">
                API documentation
              </Link>
              .
            </p>
          </section>
        )}

        <section className="mb-14">
          <h2 className="text-2xl font-semibold text-white mb-5">Frequently asked questions</h2>
          <div className="space-y-6">
            {useCase.faq.map((item) => (
              <div key={item.q}>
                <h3 className="text-white font-medium mb-1">{item.q}</h3>
                <p>{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-14 text-center liquid-glass rounded-3xl p-8">
          <p className="text-white text-xl font-medium mb-2">Visora is in open beta</p>
          <p className="mb-6">Free plan, no credit card. Tell us what you build and what is missing.</p>
          {cta}
        </section>

        <nav aria-label="Other use cases">
          <p className="text-xs uppercase tracking-widest text-white/40 mb-3">More with Visora</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {others.map((uc) => (
              <li key={uc.slug}>
                <Link to={`/${uc.slug}`} className="text-white underline underline-offset-2">
                  {uc.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/guide" className="text-white underline underline-offset-2">
                Getting started guide
              </Link>
            </li>
          </ul>
        </nav>
      </article>

      <Footer />
    </div>
  );
}
