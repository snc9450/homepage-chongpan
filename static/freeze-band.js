/* 겨울 '동파 접수' 띠 (NIGHT_QUEUE W1, 12/9 대표님: 겨울 동파 접수 많음)
   첫 화면 맨 위 <div id="fz-band" data-from="1215" data-to="210" hidden> 를 서울 날짜로 켜고 끔.
   기간: 12월 15일 ~ 2월 10일 (해를 넘김). 미리 보기: 주소 뒤 ?freeze=1 (켜기) / ?freeze=0 (끄기).
   자바스크립트가 꺼져 있으면 띠는 계속 숨어 있음(안전한 쪽).
   기간은 /static/site-settings.json(원본 content/site-settings.json 의 freeze_band)에서 읽고, 못 읽으면 <div> 의 data-from·data-to 로 동작(F50).
   원본: sites/chongpan/static/freeze-band.js — tools/build_freeze.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요. */
(function () {
  var b = document.getElementById("fz-band");
  if (!b) return;
  function run(from, to) {
    // 서울 시각(UTC+9) 기준 월·일
    var k = new Date(Date.now() + 9 * 3600 * 1000);
    var md = (k.getUTCMonth() + 1) * 100 + k.getUTCDate();
    var on = from > to ? (md >= from || md <= to) : (md >= from && md <= to);
    var q = "";
    try { q = new URLSearchParams(location.search).get("freeze") || ""; } catch (e) { /* 옛 브라우저 */ }
    if (q === "1") on = true;
    if (q === "0") on = false;
    b.hidden = !on;
  }
  var from = parseInt(b.getAttribute("data-from") || "1215", 10);
  var to = parseInt(b.getAttribute("data-to") || "210", 10);
  run(from, to); // 설정을 못 읽어도 바로 이전 값으로 동작
  try {
    fetch("/static/site-settings.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var f = j && j.freeze_band, a = f && parseInt(f.from, 10), z = f && parseInt(f.to, 10);
      if (a > 0 && z > 0 && (a !== from || z !== to)) run(a, z);
    }).catch(function () { /* 이전 값 유지 */ });
  } catch (e) { /* fetch 없는 옛 브라우저 */ }
})();
