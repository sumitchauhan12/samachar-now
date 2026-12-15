/**
 * Fetch a publisher article page and pull out the real article text + lead image.
 * Order of preference: JSON-LD NewsArticle.articleBody → og:description + <p> text.
 */
import { htmlToPlain } from './rss';

export interface Extracted {
  body: string;      // plain text, trimmed to ~2500 chars
  imageUrl?: string;
}

const UA = 'Mozilla/5.0 (compatible; SamacharGramBot/2.0; +https://sumitchauhan12.github.io/samachar-now/)';

function meta(html: string, prop: string): string | undefined {
  const a = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
  const b = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
  return html.match(a)?.[1] ?? html.match(b)?.[1];
}

function findArticleNode(node: unknown): { articleBody?: string; image?: unknown } | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = findArticleNode(n);
      if (hit) return hit;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj.articleBody === 'string' && obj.articleBody.length > 0) {
    return obj as { articleBody?: string; image?: unknown };
  }
  if (obj['@graph']) return findArticleNode(obj['@graph']);
  return null;
}

function imageFromLd(img: unknown): string | undefined {
  if (!img) return undefined;
  if (typeof img === 'string') return img;
  if (Array.isArray(img)) return imageFromLd(img[0]);
  if (typeof img === 'object' && typeof (img as { url?: unknown }).url === 'string') {
    return (img as { url: string }).url;
  }
  return undefined;
}

export function extractFromHtml(html: string): Extracted {
  let body = '';
  let imageUrl: string | undefined;

  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const node = findArticleNode(JSON.parse(m[1].trim()));
      if (node?.articleBody) {
        body = htmlToPlain(node.articleBody);
        imageUrl = imageFromLd(node.image);
        break;
      }
    } catch { /* malformed JSON-LD — try the next block */ }
  }

  if (body.length < 300) {
    const paras = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((p) => htmlToPlain(p[1]))
      .filter((t) => t.length > 60 && !/ई-पेपर|सब्सक्राइब|subscribe|cookie/i.test(t));
    const ogDesc = htmlToPlain(meta(html, 'og:description') ?? '');
    const fallback = [ogDesc, ...paras].filter(Boolean).join(' ');
    if (fallback.length > body.length) body = fallback;
  }

  imageUrl = imageUrl ?? meta(html, 'og:image');
  return {
    body: body.slice(0, 5000), // briefs use the first ~1800 chars; in-depth reads use more
    imageUrl: imageUrl?.startsWith('http') ? imageUrl : undefined,
  };
}

export async function fetchArticle(url: string): Promise<Extracted | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    return extractFromHtml(html);
  } catch {
    return null;
  }
}
