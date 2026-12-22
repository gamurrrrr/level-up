/**
 * Gets a recipe from a website link, straight from your phone.
 * Browsers stop one website from reading another unless that site allows it. Many food blogs run on WordPress,
 * which has an official public door for reading posts, so we ask there. If a site says no, we say so and never go around it.
 */
import { fromData, fromHtml, playerFor, webLink, type RecipeDraft } from "./read";

export type WebAnswer = { ok: true; draft: RecipeDraft } | { ok: false; why: "video" | "blocked" | "none" | "offline" | "link" };
const LIMIT = 4_000_000;

async function get(url: string, get_: typeof fetch): Promise<string | null> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12_000);
  try {
    // No cookies and no "came from" address: the site only sees a normal visitor.
    const r = await get_(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: stop.signal });
    if (!r.ok) return null;
    const t = await r.text();
    return t.length > LIMIT ? null : t;
  } catch { return null; } finally { clearTimeout(timer); }
}
export async function fromLink(link: string, get_: typeof fetch = fetch): Promise<WebAnswer> {
  const href = webLink(link);
  if (!href) return { ok: false, why: "link" };
  if (playerFor(href) || /(^|\.)(instagram|tiktok|facebook|pinterest)\.com$/.test(new URL(href).hostname)) return { ok: false, why: "video" };
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { ok: false, why: "offline" };
  const u = new URL(href.replace(/^http:/, "https:")), slug = u.pathname.split("/").filter(Boolean).at(-1);
  let reached = false;
  if (slug) {
    const post = await get(`${u.origin}/wp-json/wp/v2/posts?slug=${encodeURIComponent(decodeURIComponent(slug))}`, get_);
    if (post) {
      reached = true;
      const draft = fromPost(post, href);
      if (draft) return { ok: true, draft };
    }
  }
  const page = await get(u.href, get_);
  if (page) { reached = true; const draft = fromHtml(page, href); if (draft) return { ok: true, draft }; }
  return { ok: false, why: reached ? "none" : "blocked" };
}
/** A WordPress answer: some sites add Google's recipe data (yoast), and nearly all include the article itself. */
export function fromPost(json: string, url: string): RecipeDraft | null {
  try {
    const post = (JSON.parse(json) as { title?: { rendered?: string }; content?: { rendered?: string }; yoast_head_json?: unknown }[])[0];
    if (!post) return null;
    const page = post.content?.rendered ? fromHtml(post.content.rendered, url) : null;
    const data = post.yoast_head_json ? fromData(post.yoast_head_json, url) : null;
    const best = data?.ingredients.length && data.steps.length ? { ...data, ...(data.video || !page?.video ? {} : { video: page.video }) } : page ?? data;
    return best ? { ...best, name: best.name || new DOMParser().parseFromString(post.title?.rendered ?? "", "text/html").body.textContent?.trim() || "" } : null;
  } catch { return null; }
}
