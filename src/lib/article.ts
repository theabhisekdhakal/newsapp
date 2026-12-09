/** Article-body helpers shared by the reader and (later) the newsroom preview.
 * Mirrors the web's `ArticleBody` rules so both clients lay a story out the same way. */

/** The body as paragraphs: blank lines or single line breaks split it. */
export function toParagraphs(body: string | null | undefined): string[] {
  if (!body) return [];
  return body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Where photo `k` of `photoCount` goes: after paragraph `slots[k]` (0-based), spread
 * evenly through the story — e.g. 2 photos in 6 paragraphs land after the 2nd and 4th.
 * Same formula as `frontend/src/components/news/ArticleBody.tsx#photoSlots`.
 */
export function photoSlots(paragraphCount: number, photoCount: number): number[] {
  return Array.from({ length: photoCount }, (_, k) =>
    Math.min(paragraphCount - 1, Math.max(0, Math.round(((k + 1) * paragraphCount) / (photoCount + 1)) - 1)),
  );
}

/** Public web URL of an article — what the share sheet sends. */
export function articleWebUrl(webBaseUrl: string, edition: 'en' | 'ne', slug: string): string {
  return `${webBaseUrl}/${edition === 'ne' ? 'np' : 'en'}/news/${encodeURIComponent(slug)}`;
}
