// /sitemap-blog.xml — 앱에서 등록한 글의 검색용 지도(robots.txt 에 적혀 있음). 저장소 글은 원래 sitemap.xml 그대로.
import { esc, SLUG_RE } from './_blog/blog-render.js';
import { conf, rpc } from './_blog/blog-api.js';
export async function onRequestGet(ctx) {
  let rows = [], c = { url: new URL(ctx.request.url).origin };
  try { c = await conf(ctx); rows = await rpc(c, 'blog_live', { p_site: c.site }); }
  catch (e) { return new Response('', { status: 503, headers: { 'Retry-After': '600' } }); }
  const u = rows.filter(r => SLUG_RE.test(r.slug)).map(r => `  <url><loc>${esc(c.url)}/blog/${esc(r.slug)}/</loc><lastmod>${esc(String(r.live_at || r.post_date).slice(0, 10))}</lastmod></url>`);
  u.unshift(`  <url><loc>${esc(c.url)}/blog/</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${u.join('\n')}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}
