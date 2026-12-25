// 홈페이지 블로그 글 그리기 — 글 표(blog_posts)의 글을 홈페이지 쪽 모양으로 바꿉니다.
// 원본은 sites/_shared/blog/blog-render.js 하나. 복사본(각 사이트 functions/_blog/, 앱 js/)은 tools/blog_shell.py 가 만듦 — 복사본을 직접 고치지 않기.
// 쓰는 곳: 홈페이지 주소 함수(functions/blog/[[path]].js)와 앱 글쓰기 화면의 '미리 보기'. tools/enhance.py 의 md_to_html 과 같은 규칙.
// 화면(DOM)·외부 도구를 쓰지 않아 node 로 시험합니다(tools/qa/blog_publish_test.mjs).
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const SLUG_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;

// 링크·사진 주소: https·전화·같은 사이트 주소만. 그 밖(javascript: 등)은 빈 값 → 글자만 남김
export function safeUrl(u) {
  const s = String(u || '').trim();
  if (/[\s"'<>\\]/.test(s)) return '';
  return /^(https?:\/\/|tel:|\/(?!\/)|#)/i.test(s) ? s : '';
}
function inline(t) {
  let s = esc(t);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+?)\]\(([^)\s]+)\)/g, (m, txt, u) => {
    const ok = safeUrl(u.replace(/&amp;/g, '&'));
    return ok ? `<a href="${esc(ok)}">${txt}</a>` : txt;
  });
  return s;
}
export const plain = s => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/!?\[(.*?)\]\((.+?)\)/g, '$1').replace(/`/g, '');

function table(rows) {
  const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  const body = rows.filter(r => !/^\|[\s:|-]+\|$/.test(r.trim()));
  if (!body.length) return '';
  const head = cells(body[0]);
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="표 (${esc(plain(head[0]))} …)"><table class="tbl"><thead><tr>${head.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.slice(1).map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const cap = t => `<figcaption class="label" style="text-transform:none;letter-spacing:0">${esc(t)}</figcaption>`;
export function mdToHtml(md, media = u => u) {
  const out = []; let lst = null, tbl = [];
  const close = () => { if (lst) { out.push(`</${lst}>`); lst = null; } };
  for (const line of [...String(md || '').replace(/\r\n?/g, '\n').split('\n'), '']) {
    const t = line.replace(/\s+$/, ''); let m;
    if (t.length > 1 && t.startsWith('|') && t.endsWith('|')) { close(); tbl.push(t); continue; }
    if (tbl.length) { out.push(table(tbl)); tbl = []; }
    if ((m = t.match(/^[-*] (.*)/))) { if (lst !== 'ul') { close(); out.push('<ul>'); lst = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = t.match(/^\d+\. (.*)/))) { if (lst !== 'ol') { close(); out.push('<ol>'); lst = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    close();
    if (!t) continue;
    if ((m = t.match(/^(#{2,3}) (.*)/))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if ((m = t.match(/^!\[(.*?)\]\((\S+?)\)/))) {
      const u = safeUrl(m[2]); if (!u) continue;
      if (/\.mp4$/i.test(u)) out.push(`<figure><video controls playsinline muted preload="none" poster="${esc(media(u.replace(/mp4$/i, 'jpg')))}" width="1080" height="1080" aria-label="${esc(m[1])}" style="width:100%;height:auto;border-radius:.75rem"><source src="${esc(media(u))}" type="video/mp4"></video>${cap(m[1])}</figure>`);
      else out.push(`<figure><img src="${esc(media(u))}" alt="${esc(m[1])}" loading="lazy" style="max-width:100%;height:auto;border-radius:.75rem">${cap(m[1])}</figure>`);
      continue;
    }
    if (t.startsWith('> ')) { out.push(`<p class="card" style="padding:1rem 1.25rem">${inline(t.slice(2))}</p>`); continue; }
    out.push(`<p>${inline(t)}</p>`);
  }
  close();
  return out.join('\n');
}

// 맨 위 '지금 전화' 상자 (enhance.py URGENT_BAND 와 같은 문구 — 시험이 비교함)
export const URGENT = {
  water: ['지금 배관이 얼어 물이 안 나오거나 터졌나요?', '수도 밸브부터 잠그고 바로 전화 주세요. 아래 설명은 그다음에 읽으셔도 됩니다.', '', '지금 전화 {phone}'],
  leak: ['지금 물이 새고 있거나 아랫집에 번졌나요?', '수도·난방 밸브부터 잠그고 바로 전화 주세요. 확인 순서는 그다음에 읽으셔도 됩니다.', '', '지금 전화 {phone}'],
  boiler: ['녹여도 다시 멈추거나, 호스에 손이 닿지 않나요?', '보일러 본체에서 물이 샐 때도 거기서 멈추고 바로 전화 주세요. 가스 냄새가 나거나 머리가 아프면 창문을 열고 밖으로 나가 119나 도시가스사에 먼저 연락하세요.', '', '지금 전화 {phone}'],
  gas: ['지금 가스 냄새가 나고 있나요? 이 글보다 먼저', '가스 콕·중간밸브를 잠그고, 창문을 열고, 전기 스위치는 건드리지 말고 집 밖으로 나가 119 또는 가스 공급처에 연락하세요. 안전 확인 뒤 보일러 점검은 {phone}으로 접수합니다.', '119', '지금 119 신고']
};
function band(kind, phone) {
  const b = Object.hasOwn(URGENT, kind || '') ? URGENT[kind] : null; if (!b) return '';
  const f = t => esc(t.replace('{phone}', phone));
  return `<div class="geo-urgent" role="note" style="border:2px solid #b3261e;border-radius:.75rem;padding:1rem;display:grid;gap:.6rem"><strong style="font-size:1.1rem">${f(b[0])}</strong><p style="margin:0">${f(b[1])}</p><a class="btn" style="background:#b3261e;color:#fff;width:100%;min-height:56px;font-size:18px;text-align:center;white-space:normal" href="tel:${b[2] || phone}">${f(b[3])}</a></div>`;
}

// 글 중간 '전화 상담' 자리 — tools/blog_calls.py 와 같은 규칙·문구(시험이 비교). 새 글에도 저절로 들어감
const END = /참고한 곳|상담 접수/, ASK = /증상|신호|의심|소리|번호|확인|나눠|구분|가르기|어디가|언 건지|볼 것|볼 곳|달라지/, COST = /비용|견적|금액|수리비/;
export const CALLS = {
  1: ['읽어 봐도 우리 집이 어떤 경우인지 헷갈리면 전화로 물어보세요.', '전화로 물어보기'],
  2: ['궁금한 점이 남았다면 전화로 편하게 물어보세요.', '전화 상담'],
  3: ['견적은 집마다 다릅니다. 지금 쓰는 제품과 상황을 전화로 말씀해 주세요.', '견적 전화']
};
// 고객에게 보일 본문: '참고한 곳' 묶음과 바깥 출처 링크를 뺌(12/25 대표님) — blog_calls.py public_md 와 같은 규칙
export const publicMd = md => String(md || '').replace(/\r\n?/g, '\n').replace(/^## 참고한 곳[\s\S]*?(?=^## |$(?![\s\S]))/gm, '').replace(/(?<IMG>!?)\[([^\]]+)\]\(https?:\/\/(?!(?:chn-heating|chn-boiler|chn-group|yoon-snc)\.pages\.dev)[^)]+\)/g, (m, i, t) => i ? m : t).trim();
export function placeCalls(md) {
  const heads = [...String(md || '').matchAll(/^## (.+)$/gm)].map(m => m[1]), body = heads.map((h, i) => i).filter(i => !END.test(heads[i]));
  if (/가스 냄새가 나면|냄새가 나면 바로/.test(heads.join(' '))) { const i = body.find(i => heads[i].includes('안전 확인을 받은')); return i === undefined ? [] : [[i, '2']]; }
  if (body.length < 3) return body.length ? [[body[body.length - 1], '2']] : [];
  const one = body.slice(1, 4).find(i => ASK.test(heads[i])) ?? body[1], late = body.filter(i => i >= one + 2);
  for (const [rx, k] of [[COST, '3'], [/상담 전/, '2'], [/자주 묻는/, '2'], [/^/, '2']]) { const two = late.find(i => rx.test(heads[i])); if (two !== undefined) return [[one, '1'], [two, k]]; }
  return [[one, '1']];
}
export function markCalls(md) {
  const parts = String(md || '').replace(/\r\n?/g, '\n').split(/^(?=## )/m), lead = parts[0].startsWith('## ') ? 0 : 1;
  for (const [i, k] of placeCalls(md)) parts[i + lead] = parts[i + lead].replace(/\n+$/, '') + `\n\n@@CALL${k}@@\n\n`;
  return parts.join('');
}
const callBox = (k, phone) => `<aside class="call-in" aria-label="전화 상담" style="border:1px solid var(--accent);border-radius:.75rem;padding:1rem;display:grid;gap:.75rem"><p style="margin:0">${esc(CALLS[k][0])}</p><a class="btn btn-primary" style="width:100%;min-height:56px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:18px" href="tel:${phone}">${CALLS[k][1]} ${phone}</a></aside>`;
// 단추가 없는 네이버용: 번호가 들어간 한 문장
const TEXT = { 1: '읽어 봐도 우리 집이 어떤 경우인지 헷갈리면 {}으로 전화해 물어보세요.', 2: '궁금한 점이 남았다면 {}으로 편하게 전화 주세요.', 3: '견적은 집마다 다릅니다. {}으로 전화해 지금 쓰는 제품과 상황을 말씀해 주세요.' };
export const callText = (k, phone) => TEXT[k].replace('{}', phone);

// 글 쪽 가운데(main 안). cfg = static/blog.json 의 { url, name, phone, menu, cta }
export function postMain(p, cfg, media) {
  return `<nav class="wrap label crumb" aria-label="경로" style="text-transform:none;letter-spacing:0;padding-bottom:.5rem"><a href="/">홈</a> / <a href="/blog/">${esc(cfg.menu)}</a> / <span aria-current="page">${esc(p.title)}</span></nav>
<article class="wrap stack post" style="gap:1.25rem;max-width:44rem;padding-block:2rem">
  <p class="label">${esc(p.post_date)} · ${esc(p.area)}</p>
  ${band(p.urgent, cfg.phone)}
  <h1>${esc(p.title)}</h1>
  ${p.summary ? `<p class="card lead" style="padding:1.25rem 1.5rem">${inline(p.summary)}</p>` : ''}
  ${mdToHtml(markCalls(publicMd(p.body_md)), media).replace(/<p>@@CALL(\d)@@<\/p>/g, (m, k) => callBox(k, esc(cfg.phone)))}
  <div class="row"><a class="btn btn-primary" href="tel:${esc(cfg.phone)}">전화 ${esc(cfg.phone)}</a> <a class="btn ghost btn-ghost" href="${esc(cfg.cta[0])}">${esc(cfg.cta[1])}</a></div>
</article>`;
}
// 목록 한 칸. pic = 그 글의 목록 그림(blog/img/<글>/thumb.jpg)이 저장소에 있으면 true — 정적 목록(tools/enhance.py list_item)과 같은 모양
export const listItem = (p, pic) => `<li class="card" style="padding:1.25rem;display:grid;grid-template-columns:${pic ? '5.5rem ' : ''}minmax(0,1fr);gap:.75rem 1rem;align-items:center">${pic ? `<img src="/blog/img/${esc(p.slug)}/thumb.jpg" alt="" width="88" height="88" loading="lazy" style="width:5.5rem;height:5.5rem;border-radius:.75rem">` : ''}<div><a href="/blog/${esc(p.slug)}/"><strong>${esc(p.title)}</strong></a><br><span class="label" style="text-transform:none;letter-spacing:0">${esc(p.post_date)} · ${esc(p.area)}</span></div><p style="margin:0;grid-column:1/-1">${esc(p.description)}</p></li>`;

const abs = (u, base) => /^https?:/i.test(u) ? u : base + u;
export function ogImage(p, cfg) {
  if ((cfg.covers || []).includes(p.slug)) return `${cfg.url}/blog/img/${p.slug}/cover.jpg`;   // 공유 그림(1200x630)이 있으면 그것부터
  const m = String(p.body_md || '').match(/^!\[.*?\]\((\S+?\.(?:jpe?g|png|webp))\)/im);
  return m && safeUrl(m[1]) ? abs(m[1], cfg.url) : cfg.og;
}
export function jsonLd(p, cfg) {
  const url = `${cfg.url}/blog/${p.slug}/`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.post_date, ...(p.live_at ? { dateModified: String(p.live_at).slice(0, 10) } : {}), description: p.description || '', author: { '@type': 'Organization', name: cfg.name }, mainEntityOfPage: url, url, image: ogImage(p, cfg) }];
  const faq = [...String(p.body_md || '').matchAll(/^### (.+\?)\n+(.+)$/gm)];
  if (faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(m => ({ '@type': 'Question', name: plain(m[1]), acceptedAnswer: { '@type': 'Answer', text: plain(m[2]) } })) });
  for (const m of String(p.body_md || '').matchAll(/^!\[(.*?)\]\((\S+?\.mp4)\)/gm)) if (safeUrl(m[2])) ld.push({ '@context': 'https://schema.org', '@type': 'VideoObject', name: p.title, description: m[1], thumbnailUrl: abs(m[2].replace(/mp4$/, 'jpg'), cfg.url), contentUrl: abs(m[2], cfg.url), uploadDate: `${p.post_date}T00:00:00+09:00` });
  ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['홈', '/'], [cfg.menu, '/blog/'], [p.title, `/blog/${p.slug}/`]].map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x[0], item: cfg.url + x[1] })) });
  return ld;
}
// 틀(static/blog.json 의 shell)에 글을 채워 한 쪽을 만듦
export function fullPage(p, cfg) {
  const v = {
    TITLE: esc(p.title), DESC: esc(p.description || p.title), SLUG: esc(p.slug), IMG: esc(ogImage(p, cfg)),
    LD: `<script type="application/ld+json">${JSON.stringify(jsonLd(p, cfg)).replace(/</g, '\\u003c')}</script>`, MAIN: postMain(p, cfg)
  };
  return cfg.shell.replace(/%%(TITLE|DESC|SLUG|IMG|LD|MAIN)%%/g, (m, k) => v[k]);
}
