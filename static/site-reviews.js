/* F79 — 사이트 '고객 후기' 칸 (총판 원본 → tools/build_site_reviews.py 가 본사로 복사)
   - 대표가 확인하고, 고객이 게시에 동의한 후기만 Supabase 공개 함수 public_reviews 로 읽어 보여 줌
     (db/schema_site_reviews.sql — 별점·받은 작업·한 줄 후기·가린 이름·연월만 나옴).
   - 0건·설정 빈칸·오류·느린 연결이면 칸은 숨긴 채 그대로(지어내지 않음, 콘솔에도 아무것도 안 찍음).
   - 글은 textContent 로만 넣음(고객 글이 화면 코드가 되지 않게).
   - 바닥글의 네이버 플레이스·구글 후기 단추는 config.js 의 naverPlaceReviewUrl·googleReviewUrl 이 https 일 때만 보임. */
(function () {
  "use strict";
  var MAIN_CFG = "https://chn-heating.pages.dev/static/config.js";
  var box = document.querySelector("[data-reviews]");
  var links = document.querySelectorAll("[data-rv-cfg]");
  if (!box && !links.length) return;

  function cfg() { return window.ONLOOP || {}; }
  function ok(c) { return c && /^https:\/\//.test(c.url || "") && (c.anon || "").length > 10; }
  function addScript(src, done) {
    var s = document.createElement("script");
    s.src = src; s.onload = done; s.onerror = function () { done(); };
    document.head.appendChild(s);
  }
  function withCfg(go) {
    if (ok(cfg())) return go();
    var own = document.querySelector('script[src*="static/config.js"]');
    var next = function () { if (ok(cfg())) go(); else addScript(MAIN_CFG, function () { if (ok(cfg())) go(); else go(true); }); };
    if (own && !window.ONLOOP) { own.addEventListener("load", next); own.addEventListener("error", next); return; }
    if (!window.ONLOOP) return addScript("/static/config.js", next);
    next();
  }

  function cfgLinks() {
    var c = cfg();
    for (var i = 0; i < links.length; i++) {
      var a = links[i], v = (c[a.getAttribute("data-rv-cfg")] || "").trim();
      if (/^https:\/\/[^\s"'<>]+$/.test(v)) { a.href = v; a.hidden = false; }
    }
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render(rows) {
    var list = box.querySelector(".rvw-list");
    if (!list) return;
    list.textContent = "";
    var n = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i] || {};
      var stars = parseInt(r.rating, 10);
      var body = typeof r.body === "string" ? r.body.trim() : "";
      if (!(stars >= 1 && stars <= 5) || !body) continue;
      var li = el("li", "rvw-card");
      var st = el("p", "rvw-stars");
      var on = el("span", null, new Array(stars + 1).join("★")); on.setAttribute("aria-hidden", "true");
      var off = el("span", "rvw-off", new Array(6 - stars).join("★")); off.setAttribute("aria-hidden", "true");
      st.appendChild(on); st.appendChild(off);
      st.appendChild(el("span", "rvw-sr", "별점 5점 중 " + stars + "점"));
      li.appendChild(st);
      li.appendChild(el("p", "rvw-body", body));
      var meta = [String(r.name_shown || "고객").slice(0, 12)];
      if (r.work) meta.push(String(r.work).slice(0, 40));
      if (/^\d{4}-\d{2}$/.test(r.work_month || "")) meta.push(r.work_month.replace("-", "년 ") + "월");
      li.appendChild(el("p", "rvw-meta", meta.join(" · ")));
      list.appendChild(li);
      n++;
    }
    if (n > 0) box.hidden = false;
  }

  function load(noCfg) {
    cfgLinks();
    if (!box || noCfg) return;
    var c = cfg(), site = box.getAttribute("data-reviews");
    if (!window.fetch || !/^(bonsa|chongpan)$/.test(site || "")) return;
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    fetch(c.url.replace(/\/$/, "") + "/rest/v1/rpc/public_reviews", {
      method: "POST",
      headers: { apikey: c.anon, "Content-Type": "application/json" },
      body: JSON.stringify({ p_site: site, p_limit: 6 }),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) { clearTimeout(t); return res.ok ? res.json() : []; })
      .then(function (rows) { if (Array.isArray(rows) && rows.length) render(rows); })
      .catch(function () { clearTimeout(t); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { withCfg(load); });
  else withCfg(load);
})();
