/* 디자인 시스템 v2 공통 동작 — 창문 격자 그래픽 · 헤더 · 메뉴 · 등장 효과
   원본: tools/v2/v2-graphics.js (tools/build_v2.py 가 네 사이트 static/ 으로 복사)
   사용법:
     <div class="v2-grid" data-v2-grid data-lit="4" data-buildings="3" data-pipe="1" aria-hidden="true"></div>
     <script src="/static/v2-graphics.js" defer></script>
   움직임 줄이기(prefers-reduced-motion) 설정이면 불 켜진 창이 바뀌지 않고 멈춰 있다. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');
  var NS = 'http://www.w3.org/2000/svg';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  // 같은 모양이 나오도록 고정 씨앗 난수
  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; };
  }

  // 건물 모양: [가로 칸, 세로 칸] — 가운데가 가장 높음
  var SHAPES = {
    1: [[5, 8]],
    2: [[4, 9], [3, 6]],
    3: [[3, 6], [5, 10], [3, 7]]
  };

  function drawGrid(host) {
    var n = Math.min(3, Math.max(1, parseInt(host.getAttribute('data-buildings') || '3', 10)));
    var litCount = parseInt(host.getAttribute('data-lit') || '4', 10);
    var pipe = host.getAttribute('data-pipe') === '1';
    var rand = rng(parseInt(host.getAttribute('data-seed') || '7', 10));
    var W = 34, H = 26, GX = 10, GY = 12, PAD = 18, GAP = 22;
    var shapes = SHAPES[n];
    var tallest = 0, totalW = 0;
    shapes.forEach(function (s, i) {
      tallest = Math.max(tallest, s[1]);
      totalW += PAD * 2 + s[0] * W + (s[0] - 1) * GX + (i ? GAP : 0);
    });
    var bodyH = function (rows) { return PAD * 2 + rows * H + (rows - 1) * GY; };
    var groundY = bodyH(tallest) + 20;
    var vbH = groundY + (pipe ? 44 : 12);
    var svg = el('svg', { viewBox: '-4 -4 ' + (totalW + 8) + ' ' + (vbH + 8), role: 'img', 'aria-hidden': 'true', focusable: 'false' });
    var wins = [];
    var x = 0;
    shapes.forEach(function (s, i) {
      if (i) x += GAP;
      var w = PAD * 2 + s[0] * W + (s[0] - 1) * GX, h = bodyH(s[1]);
      var top = groundY - h;
      el('rect', { x: x, y: top, width: w, height: h, class: 'bld' }, svg);
      // 옥상 난간
      el('line', { x1: x + 8, y1: top - 8, x2: x + w - 8, y2: top - 8, class: 'bld' }, svg);
      el('line', { x1: x + 8, y1: top - 8, x2: x + 8, y2: top, class: 'bld' }, svg);
      el('line', { x1: x + w - 8, y1: top - 8, x2: x + w - 8, y2: top, class: 'bld' }, svg);
      for (var r = 0; r < s[1]; r++) {
        for (var c = 0; c < s[0]; c++) {
          // 1층 가운데는 출입문
          if (r === s[1] - 1 && c === Math.floor(s[0] / 2)) {
            el('rect', { x: x + PAD + c * (W + GX) + 4, y: top + PAD + r * (H + GY) - 6, width: W - 8, height: H + 6 + PAD, class: 'bld' }, svg);
            continue;
          }
          wins.push(el('rect', { x: x + PAD + c * (W + GX), y: top + PAD + r * (H + GY), width: W, height: H, rx: 2, class: 'win' }, svg));
        }
      }
      x += w;
    });
    el('line', { x1: -4, y1: groundY, x2: totalW + 4, y2: groundY, class: 'ground' }, svg);
    if (pipe) {
      // 배관 흐름 선: 땅 아래로 건물들을 잇는 선
      var py = groundY + 26;
      el('path', { d: 'M 0 ' + py + ' H ' + totalW, class: 'pipe' }, svg);
    }
    host.textContent = '';
    host.appendChild(svg);

    // 불 켜진 창 고르기
    function pick(k) {
      var idx = [], pool = wins.map(function (_, i) { return i; });
      while (idx.length < k && pool.length) idx.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
      return idx;
    }
    var lit = pick(Math.min(litCount, wins.length));
    lit.forEach(function (i) { wins[i].classList.add('on'); });

    if (reduce && reduce.matches) return;
    // 3초마다 하나 끄고 다른 하나 켬 → 창 하나당 약 6초 주기
    var timer = setInterval(function () {
      if (!document.body.contains(host)) return clearInterval(timer);
      if (document.hidden) return;
      var off = lit.shift();
      wins[off].classList.remove('on');
      var cand;
      do { cand = Math.floor(rand() * wins.length); } while (lit.indexOf(cand) !== -1 || cand === off);
      wins[cand].classList.add('on');
      lit.push(cand);
    }, 3000);
    if (reduce && reduce.addEventListener) reduce.addEventListener('change', function (e) { if (e.matches) clearInterval(timer); });
  }

  function initHeader() {
    var hdr = document.querySelector('.hdr');
    if (!hdr) return;
    var onScroll = function () { hdr.classList.toggle('is-scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    var btn = hdr.querySelector('.hdr-menu');
    var drawer = document.getElementById(btn ? btn.getAttribute('aria-controls') : '');
    if (btn && drawer) {
      // 열림/닫힘에 따라 아이콘(☰ ↔ ✕)과 읽어 주는 이름도 함께 바꿈
      var use = btn.querySelector('use');
      var setState = function (open) {
        drawer.classList.toggle('open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
        if (use) { var h = (use.getAttribute('href') || '').replace(/#i-(menu|close)$/, open ? '#i-close' : '#i-menu'); use.setAttribute('href', h); }
        document.body.style.overflow = open ? 'hidden' : '';
      };
      btn.addEventListener('click', function () { setState(!drawer.classList.contains('open')); });
      drawer.addEventListener('click', function (e) { if (e.target.closest('a')) setState(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) { setState(false); btn.focus(); } });
    }
  }

  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || (reduce && reduce.matches)) {
      items.forEach(function (n) { n.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (n) { io.observe(n); });
  }

  function init() {
    document.querySelectorAll('[data-v2-grid]').forEach(drawGrid);
    initHeader();
    initReveal();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.V2 = { drawGrid: drawGrid };
})();
