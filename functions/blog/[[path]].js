// /blog/ 주소 함수 (Cloudflare Pages Function) — 앱에서 대표님이 '등록하기'를 누른 글을 홈페이지에 바로 보여 줍니다.
//  · 저장소에 이미 있는 글(정적 쪽)은 그대로 먼저 보여 줌. 없는 주소만 글 표에서 '공개(live)' 글을 찾음.
//  · 글 표를 못 읽어도 원래 있던 글·목록은 그대로 나옴. 비밀 키를 쓰지 않음(공개 키로 '공개 글 보기' 함수만 부름).
// 원본: sites/_shared/functions/ — 각 사이트 복사본은 tools/blog_shell.py 가 만듦
import { fullPage, listItem, SLUG_RE } from '../_blog/blog-render.js';
import { conf, rpc } from '../_blog/blog-api.js';
import { COVERS } from '../_blog/covers.js';

const html = (body, status, cache) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' } });

export async function onRequestGet(ctx) {
  const parts = [].concat(ctx.params.path || []).filter(Boolean);
  if (parts[0] === 'img') return ctx.next();
  if (parts[parts.length - 1] === 'index.html') parts.pop();

  if (!parts.length) {                                   // 목록: 공개 글을 맨 위에 더함
    const res = await ctx.next();
    if (res.status !== 200) return res;
    try {
      const c = await conf(ctx);
      const rows = await rpc(c, 'blog_live', { p_site: c.site });
      if (!rows.length) return res;
      let s = await res.clone().text();
      const add = rows.filter(r => SLUG_RE.test(r.slug) && !s.includes(`${r.slug}/`)).map(r => listItem(r, COVERS.includes(r.slug))).join('\n');
      if (!add) return res;
      s = s.replace(/(<ul\b[^>]*\bdata-blog-list\b[^>]*>)/, (m) => m + add)
        .replace(/<!--blog-empty-->[\s\S]*?<!--\/blog-empty-->/, '').replace('<meta name="robots" content="noindex">', '');
      return html(s, 200, 'public, max-age=60');
    } catch (e) { return res; }
  }

  const res = await ctx.next();                          // 원래 있던 글
  if (res.status !== 404 || parts.length !== 1 || !SLUG_RE.test(parts[0])) return res;
  const url = new URL(ctx.request.url);
  if (url.pathname !== `/blog/${parts[0]}/`) return Response.redirect(`${url.origin}/blog/${parts[0]}/`, 301);
  try {
    const c = await conf(ctx);
    const rows = await rpc(c, 'blog_live_post', { p_site: c.site, p_slug: parts[0] });
    return rows[0] ? html(fullPage(rows[0], { ...c, covers: COVERS }), 200, 'public, max-age=60') : res;
  } catch (e) {
    return new Response('잠시 연결이 고르지 않습니다. 1분 뒤 다시 열어 주세요. 급하시면 1577-9450', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '60', 'Cache-Control': 'no-store' } });
  }
}
export const onRequestHead = onRequestGet;
