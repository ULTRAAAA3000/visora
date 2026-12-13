/**
 * Base URL of the render Worker (no trailing slash).
 *
 * Used to come straight from VITE_RENDER_API_URL in every component, each
 * with its own "not configured" branch — so a Pages deploy that forgot the
 * env var silently broke the template preview, bulk generation, the
 * contact form, watermark settings and self-hosted analytics all at once.
 * Falling back to the production API domain keeps all of that working;
 * the env var still wins when set (e.g. a staging Worker).
 *
 * Payments (src/lib/payments.ts) intentionally still read the env var on
 * their own and are not routed through this.
 */
export const RENDER_API_BASE: string = (
  import.meta.env.VITE_RENDER_API_URL || 'https://api.visor-a.com'
).replace(/\/$/, '');
