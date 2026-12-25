// 블로그 주소 함수가 함께 쓰는 것: 사이트 설정(static/blog.json)과 '공개 글 보기' 부르기. 비밀 키 없음.
export async function conf(ctx) {
  const r = await ctx.env.ASSETS.fetch(new URL('/static/blog.json', ctx.request.url));
  if (!r.ok) throw new Error('blog.json');
  return r.json();
}
export async function rpc(c, name, args) {
  if (!c.api || !c.api.url || !c.api.anon) return [];
  const r = await fetch(`${c.api.url.replace(/\/$/, '')}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { apikey: c.api.anon, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(4000)
  });
  if (r.status === 404) return [];                       // 글 표를 아직 안 만든 때
  if (!r.ok) throw new Error(`rpc ${r.status}`);
  const d = await r.json();
  return Array.isArray(d) ? d : [];
}
