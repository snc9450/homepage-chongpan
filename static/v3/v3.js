/* 디자인 시스템 v3 공통 동작 (docs/디자인_시스템_v3.md) — 원본: sites/_shared/v3/v3.js
   tools/build_v3.py --install <사이트> 가 sites/<사이트>/static/v3/v3.js 로 복사한다.
   하는 일(전부 '있으면 더 좋은' 것 — 이 파일이 없어도 글·숫자·전화 버튼은 모두 보인다):
   1) .v3-hero[data-heat]  : CSS 스크롤 연동을 못 하는 브라우저에서 스크롤 위치로 --heat(0~1)를 채움
   2) .v3-stats [data-count]: 화면에 들어오면 0 → 숫자까지 올라감(숫자는 HTML 에 이미 적혀 있음)
   3) .v3-gumap · .v3-flow · .v3-stats · .v3-reveal : 화면에 들어오면 is-on (차례로 켜짐)
   움직임 줄이기 설정이면 1~3 모두 바로 마지막 모습. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mq && mq.matches);
  var scrollTimeline = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));

  function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }

  // 2) 숫자 올라가기
  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    if (!isFinite(target)) return;
    if (reduce) { el.textContent = fmt(target); return; }
    var t0 = null, dur = 1400;
    function step(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * e);
      if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(target);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  function turnOn(el) {
    if (el.classList.contains('is-on')) return;
    el.classList.add('is-on');
    if (el.classList.contains('v3-stats')) {
      var nums = el.querySelectorAll('[data-count]');
      for (var i = 0; i < nums.length; i++) countUp(nums[i]);
    }
  }

  // 3) 화면에 들어오면 켜기
  var targets = document.querySelectorAll('.v3-gumap, .v3-flow, .v3-stats, .v3-reveal');
  if (reduce || !('IntersectionObserver' in window)) {
    for (var i = 0; i < targets.length; i++) {
      targets[i].classList.add('is-on');
      // 움직임 줄이기: 숫자는 HTML 에 적힌 그대로 둠
    }
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { turnOn(en.target); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.2 });
    for (var j = 0; j < targets.length; j++) io.observe(targets[j]);
  }

  // 1) 스크롤로 데우기 (CSS 가 못 할 때만)
  var heros = document.querySelectorAll('.v3-hero[data-heat]');
  if (!heros.length || (scrollTimeline && !reduce)) return; // CSS 가 직접 함
  function heatOf(h) {
    if (reduce) return 1;
    var r = h.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    // 히어로 위쪽이 화면 맨 위에서 히어로 높이의 60% 만큼 올라갈 때까지 0.08 → 1
    var p = (-r.top + vh * 0.15) / (r.height * 0.6 + vh * 0.15);
    return Math.max(0.08, Math.min(1, p));
  }
  var ticking = false;
  function paint() {
    ticking = false;
    for (var k = 0; k < heros.length; k++) {
      heros[k].style.setProperty('--heat', heatOf(heros[k]).toFixed(3));
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }
  paint();
  if (!reduce) { window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll); }
})();
