/* 폼 오류 안내 보강(FORM-오류안내, 12/11) — 네 사이트 공통, 같은 파일을 각 사이트 static/ 에 둔다.
   각 폼의 원래 검사(빈칸이면 '…해 주세요' 글 + 틀린 칸으로 커서)는 그대로 두고, 그 뒤에:
   ① 틀린 칸 바로 아래에 같은 오류 글을 한 줄 더 보여 준다(휴대폰에서 커서가 위 칸으로 튀면 '보내기' 옆 글이 화면 밖이라 안 보였음)
   ② 그 칸(라디오·체크 무리는 묶음)에 aria-invalid="true", aria-describedby 로 그 글을 이어 화면 읽기 프로그램이 칸에서 바로 읽게 한다
   ③ 칸을 고치면(입력·선택) 바로 지운다. 고객 정보는 읽지도 보내지도 않는다. */
(function () {
  if (window.__formErr) return; window.__formErr = 1;
  var css = '.fe-inline{margin:.35rem 0 .2rem;font-size:.95rem;line-height:1.45;font-weight:600;color:#b3261e}' +
    '.fe-inline.fe-dk{color:#ffb4ab}' +
    '@media (forced-colors:active){.fe-inline{color:CanvasText;text-decoration:underline}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var n = 0;
  function isField(el) { return el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'hidden'; }
  function clear(form) {
    [].forEach.call(form.querySelectorAll('.fe-inline'), function (p) { p.remove(); });
    [].forEach.call(form.querySelectorAll('[data-fe]'), function (el) {
      el.removeAttribute('aria-invalid'); el.removeAttribute('data-fe');
      var d = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (x) { return x && x.indexOf('fe-') !== 0; }).join(' ');
      if (d) el.setAttribute('aria-describedby', d); else el.removeAttribute('aria-describedby');
    });
  }
  function msgOf(form) {
    var c = [].slice.call(form.querySelectorAll('[aria-live],[role=alert],[role=status],.msg'));
    for (var i = 0; i < c.length; i++) { var t = c[i].textContent.trim(); if (t && /주세요|확인해/.test(t) && !c[i].classList.contains('fe-inline')) return t; }
    return '';
  }
  function mark(el, t) {
    var grp = (el.type === 'radio' || el.type === 'checkbox') && el.name && form_(el).querySelectorAll('input[name="' + el.name + '"]').length > 1
      ? el.closest('fieldset,[role=group],[role=radiogroup]') : null;
    var tgt = grp || el, id = 'fe-' + (++n);
    var p = document.createElement('p'); p.className = 'fe-inline'; p.id = id; p.textContent = t;
    if (grp) { var lg = grp.querySelector('legend'); if (lg && lg.nextSibling) grp.insertBefore(p, lg.nextSibling); else grp.insertBefore(p, grp.firstChild); }
    else { var w = el.closest('label'); (w && w.contains(el) ? w : el).insertAdjacentElement('afterend', p); }
    if (darkBg(p.parentElement)) p.classList.add('fe-dk');
    (tgt === el ? [el] : [tgt, el]).forEach(function (x) { // 같은 칸에 두 번 붙이지 않음(1호기 검사 12/11)
      x.setAttribute('aria-invalid', 'true'); x.setAttribute('data-fe', '1');
      var d = (x.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); d.unshift(id); x.setAttribute('aria-describedby', d.join(' '));
    });
    var r = p.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 0) { try { p.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  }
  // 실제로 칠해진 배경이 어두운지 본다(사이트마다 어두운 모드 유무가 달라 색 설정만 믿지 않음)
  function darkBg(el) {
    for (var x = el; x && x.nodeType === 1; x = x.parentElement) {
      var m = getComputedStyle(x).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || +m[3] > 0.5)) return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) < 110;
    }
    return false;
  }
  function form_(el) { return el.form || el.closest('form'); }
  // 각 폼의 원래 검사(폼에 붙은 submit)가 먼저 돈 뒤 문서까지 올라온 submit 에서 본다
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || f.tagName !== 'FORM') return;
    clear(f);
    var a = document.activeElement, t = msgOf(f);
    if (t && isField(a) && f.contains(a)) mark(a, t);
  });
  function off(e) { var el = e.target; if (!isField(el)) return; var f = form_(el); if (f && f.querySelector('.fe-inline')) clear(f); }
  document.addEventListener('input', off); document.addEventListener('change', off);
})();
