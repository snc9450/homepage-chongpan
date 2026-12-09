/* 겨울 '동파 접수' 띠 (NIGHT_QUEUE W1, 12/9 대표님: 겨울 동파 접수 많음)
   첫 화면 맨 위 <div id="fz-band" data-from="1215" data-to="210" hidden> 를 서울 날짜로 켜고 끔.
   기간: 12월 15일 ~ 2월 10일 (해를 넘김). 미리 보기: 주소 뒤 ?freeze=1 (켜기) / ?freeze=0 (끄기).
   자바스크립트가 꺼져 있으면 띠는 계속 숨어 있음(안전한 쪽).
   원본: sites/chongpan/static/freeze-band.js — tools/build_freeze.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요. */
(function () {
  var b = document.getElementById("fz-band");
  if (!b) return;
  // 서울 시각(UTC+9) 기준 월·일
  var k = new Date(Date.now() + 9 * 3600 * 1000);
  var md = (k.getUTCMonth() + 1) * 100 + k.getUTCDate();
  var from = parseInt(b.getAttribute("data-from") || "1215", 10);
  var to = parseInt(b.getAttribute("data-to") || "210", 10);
  var on = from > to ? (md >= from || md <= to) : (md >= from && md <= to);
  var q = "";
  try { q = new URLSearchParams(location.search).get("freeze") || ""; } catch (e) { /* 옛 브라우저 */ }
  if (q === "1") on = true;
  if (q === "0") on = false;
  if (on) b.hidden = false;
})();
