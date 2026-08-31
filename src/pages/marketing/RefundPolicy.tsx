import SiteHeader from '../../components/landing/SiteHeader';
import Footer from '../../components/landing/Footer';
import type { ReactNode } from 'react';
import { usePageMeta } from '../../lib/usePageMeta';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="text-xl font-semibold text-white mb-4">{title}</h2>
      <div className="space-y-3 text-[#D7E2EA]/75 leading-relaxed text-[15px]">{children}</div>
    </section>
  );
}

export default function RefundPolicy() {
  usePageMeta({
    title: 'Refund Policy',
    description: '14-day money-back guarantee on your first plan purchase for Visora Growth or Scale, no questions asked.',
    path: '/refund',
  });

  return (
    <div className="bg-black min-h-screen">
      <SiteHeader transparentAtTop={false} />

      <div className="max-w-2xl mx-auto px-5 sm:px-8 md:px-10 pt-36 pb-24">
        <p className="text-xs uppercase tracking-widest text-white/40 mb-3">Legal</p>
        <h1 className="text-4xl font-bold text-white mb-3">Refund Policy</h1>
        <p className="text-sm text-[#D7E2EA]/50 mb-14">Last updated: August 30, 2026. Applies to Visora Growth and Scale plan purchases.</p>

        <Section title="14-day money-back guarantee">
          <p>
            If you're not satisfied with Visora within 14 days of your first Growth or Scale purchase, contact us
            at{' '}
            <a href="mailto:visora.image@gmail.com" className="text-white underline underline-offset-2">
              visora.image@gmail.com
            </a>{' '}
            or through our{' '}
            <a href="/contact" className="text-white underline underline-offset-2">
              contact page
            </a>{' '}
            for a full refund. No questions asked.
          </p>
        </Section>

        <Section title="How it works">
          <ul className="list-disc pl-5 space-y-2">
            <li>The guarantee covers your first purchase of a paid plan.</li>
            <li>Request it within 14 days of that payment — we'll refund it in full.</li>
            <li>
              Refunds are sent back the same way you paid: a bank transfer to the account it came from, or USDT
              to the wallet address it was sent from. There's no card processor in the loop, so how quickly it
              lands depends on your bank or the network — typically same-day for crypto, a few business days for
              bank transfers.
            </li>
          </ul>
        </Section>

        <Section title="Plan renewals">
          <p>
            Visora's paid plans are prepaid, not auto-billed — there's no card on file and nothing renews on its
            own. A plan simply lasts 30 days from purchase; if you don't renew, it reverts to the Free plan on its
            own with no charge and nothing to cancel. Because there's no recurring charge, later renewal payments
            aren't covered by the guarantee above, but there's also nothing to remember to cancel.
          </p>
        </Section>

        <Section title="Free plan">
          <p>Visora's Free plan doesn't require payment, so there's nothing to refund on it.</p>
        </Section>

        <Section title="Who processes your refund">
          <p>
            Visora handles payments and refunds directly — bank transfer and USDT (TRC20/BEP20), verified and
            processed by us, with no third-party payment processor or merchant of record in between.
          </p>
        </Section>

        <Section title="Contact">
          <p>
            Questions about a payment or a refund request:{' '}
            <a href="mailto:visora.image@gmail.com" className="text-white underline underline-offset-2">
              visora.image@gmail.com
            </a>
            .
          </p>
        </Section>
      </div>

      <Footer />
    </div>
  );
}
