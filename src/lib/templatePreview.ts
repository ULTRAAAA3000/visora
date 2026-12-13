import { RENDER_API_BASE } from './apiBase';

/**
 * Stable, self-healing preview-image URL for a preset template. Served
 * by the render Worker's /preview/:id.png route (see worker/src/index.ts
 * handlePreview), which re-derives the render on demand — so unlike a
 * one-off URL stored in `templates.preview_image_url`, this never goes
 * stale when the API domain changes or a preset's html_body is edited.
 */
export function templatePreviewUrl(templateId: string): string | undefined {
  return `${RENDER_API_BASE}/preview/${templateId}.png`;
}
