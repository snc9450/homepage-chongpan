/* 수리할까 교체할까 비교 도우미 — 금액 숫자 없이 '근거'만 나란히. 결과 아래 상담 접수(leads, payload.type 'repair_or_replace') */
(function () {
  "use strict";
  var root = document.getElementById("ror");
  if (!root) return;
  var out = document.getElementById("ror-out");
  var emerg = document.getElementById("ror-emerg");
  var form = document.getElementById("ror-lead");
  var msg = document.getElementById("ror-msg");

  var T = {
    age: { lt5: "5년 미만", "5to6": "5~6년", "7p": "7년 이상", unk: "모름" },
    part: { hotwater: "온수만 문제", error: "에러코드 반복", leak: "물이 샘", ignite: "소음·불붙음 불량", core: "열교환기 등 핵심 부품이라고 들음", unk: "잘 모르겠음" },
    fix: { "0": "없음", "1": "1번", "2p": "2번 이상" },
    stay: { lt1: "1년 미만", "1to3": "1~3년", "3p": "3년 이상" }
  };

  function val(name) { var c = root.querySelector('input[name="' + name + '"]:checked'); return c ? c.value : ""; }

  // 선택 조합 → 수리 쪽 근거 / 교체 쪽 근거 (금액·확률 숫자 없음)
  function judge(s) {
    var R = [], P = [];
    if (s.age === "lt5") R.push("사용 기간이 짧아 부품만 손보고 이어 쓰는 쪽을 먼저 볼 만합니다. 보증서로 무상 보증 기간 안인지도 확인하세요.");
    if (s.age === "5to6") { R.push("아직 한창 쓸 시기라 고장 부위만 고치면 되는 경우가 많습니다."); P.push("같은 부위가 반복해서 고장 난다면 교체 견적도 함께 받아 비교해 보세요."); }
    if (s.age === "7p") P.push("7년이 넘으면 부품을 구하기 어려워지거나, 하나를 고친 뒤 다른 부품이 이어서 고장 나는 경우가 생깁니다.");
    if (s.age === "unk") R.push("보일러 옆면 명판(이름표)의 제조 연월을 사진으로 보내 주시면 몇 년 된 보일러인지부터 확인해 드립니다.");

    if (s.part === "hotwater") R.push("온수만 문제라면 온수 쪽 부품이나 설정 문제인 경우가 있어 점검부터 해 볼 만합니다.");
    if (s.part === "error") R.push("에러코드는 원인이 간단한 경우도 있습니다. 먼저 에러코드 뜻을 확인해 보세요.");
    if (s.part === "leak") { R.push("배관 연결부에서 새는 정도라면 부분 수리로 끝나는 경우가 있습니다."); P.push("보일러 본체 안에서 물이 새고 그게 반복된다면 교체 쪽으로 기웁니다."); }
    if (s.part === "ignite") { R.push("소음·불붙음 불량은 팬·점화 쪽 부품 점검으로 해결되기도 합니다."); if (s.age === "7p") P.push("오래된 보일러의 점화 불량은 여러 부품이 함께 낡은 신호일 수 있습니다."); }
    if (s.part === "core") P.push("열교환기 같은 핵심 부품은 수리 부담이 커서, 교체 견적과 나란히 놓고 비교하는 편이 좋습니다.");
    if (s.part === "unk") R.push("어디가 문제인지 모를 때는 기사 점검으로 원인부터 확인하는 게 순서입니다.");

    if (s.fix === "0") R.push("최근 2년 동안 고친 적이 없다면 이번 한 번 수리로 충분할 가능성을 먼저 봅니다.");
    if (s.fix === "1") R.push("최근 수리가 한 번이라면 같은 부위인지 다른 부위인지에 따라 판단이 달라집니다.");
    if (s.fix === "2p") P.push("최근 2년 안에 두 번 이상 고쳤다면 다음 고장까지 생각해서 따져 보세요.");

    if (s.stay === "lt1") R.push("곧 이사하실 예정이면 수리로 쓰는 쪽이 부담이 적을 수 있습니다. 세입자라면 집주인과 먼저 상의하세요.");
    if (s.stay === "1to3") { R.push("2~3년만 더 쓰면 된다면 수리로 버티는 선택도 충분히 합리적입니다."); }
    if (s.stay === "3p") P.push("오래 사실 예정이면 새 보일러의 효율·소음·보증 기간 이점을 길게 누리실 수 있습니다.");
    if ((s.age === "7p" || s.age === "5to6") && s.stay === "3p") P.push("친환경(콘덴싱) 보일러로 바꾸면 지원금 대상인지 확인해 볼 수 있습니다. 공식 공고에서 확인하세요(아래 링크).");

    var verdict;
    if (P.length > R.length) verdict = "지금 고른 조건으로는 '교체' 쪽 근거가 더 많습니다. 교체 견적과 수리 견적을 함께 받아 비교해 보세요.";
    else if (R.length > P.length) verdict = "지금 고른 조건으로는 '수리 먼저 점검' 쪽 근거가 더 많습니다.";
    else verdict = "양쪽 근거가 비슷합니다. 기사 점검 결과를 보고 정하셔도 늦지 않습니다.";
    return { R: R, P: P, verdict: verdict };
  }

  function li(arr) {
    if (!arr.length) return '<li class="none">이 조건에서는 해당 근거가 없습니다.</li>';
    return arr.map(function (t) { var e = document.createElement("li"); e.textContent = t; return e.outerHTML; }).join("");
  }

  var last = null;
  function run() {
    var gas = val("gas");
    emerg.hidden = gas !== "yes";
    root.classList.toggle("is-emerg", gas === "yes");
    if (gas === "yes") { out.hidden = true; form.hidden = true; return; }
    var s = { age: val("age"), part: val("part"), fix: val("fix"), stay: val("stay") };
    var missing = ["age", "part", "fix", "stay"].filter(function (k) { return !s[k]; }).length;
    if (missing) {
      out.hidden = false; form.hidden = true;
      out.innerHTML = '<p class="ror-wait">네 가지를 모두 고르면 결과가 나옵니다. (남은 질문 ' + missing + '개)</p>';
      last = null; return;
    }
    var j = judge(s);
    last = { answers: s, labels: { age: T.age[s.age], part: T.part[s.part], fix: T.fix[s.fix], stay: T.stay[s.stay] }, repair_n: j.R.length, replace_n: j.P.length };
    out.hidden = false; form.hidden = false;
    out.innerHTML =
      '<p class="ror-verdict" role="status">' + j.verdict + '</p>' +
      '<div class="ror-cols">' +
      '<div class="ror-col"><h3>수리 쪽 근거 <span class="n">' + j.R.length + '</span></h3><ul>' + li(j.R) + '</ul></div>' +
      '<div class="ror-col rep"><h3>교체 쪽 근거 <span class="n">' + j.P.length + '</span></h3><ul>' + li(j.P) + '</ul></div>' +
      '</div>' +
      '<p class="ror-note">이 결과는 일반적인 판단 기준입니다. 최종 결정은 기사가 직접 보고 수리 범위와 교체안을 함께 설명드린 뒤 정하세요.' +
      (s.part === "error" ? ' <a href="../../errors/index.html">에러코드 뜻 먼저 보기</a>' : "") + '</p>';
  }
  root.addEventListener("change", run);
  run();

  // 상담 접수 — 공통 설정(config.js)의 공개 키로 '추가만', 안 되면 /api/lead, 그것도 안 되면 전화 안내
  if (!window.ONLOOP) { var sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js"; document.head.appendChild(sc); }
  function save(body) {
    var c = window.ONLOOP || {};
    var first = (c.url && c.anon)
      ? fetch(c.url.replace(/\/$/, "") + "/rest/v1/leads", { method: "POST",
          headers: { apikey: c.anon, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ site: "chongpan", payload: body }) }).then(function (r) { return r.ok; }).catch(function () { return false; })
      : Promise.resolve(false);
    return first.then(function (ok) {
      if (ok) return;
      return fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); });
    });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!last) { msg.textContent = "먼저 위의 질문 네 가지를 골라 주세요."; return; }
    var fd = new FormData(form);
    if (fd.get("website")) return; // 스팸 봇
    var phone = String(fd.get("phone") || "").trim();
    if (phone.replace(/\D/g, "").length < 9) { msg.textContent = "연락처를 숫자로 정확히 입력해 주세요."; form.phone.focus(); return; }
    if (!form.agree.checked) { msg.textContent = "개인정보 수집·이용에 동의해 주세요."; form.agree.focus(); return; }
    var btn = form.querySelector("button[type=submit]");
    btn.disabled = true; msg.textContent = "접수 중…";
    var body = { type: "repair_or_replace", form: "repair_or_replace", site: "boiler", page: location.pathname, referrer: document.referrer,
      track: (window.LeadTrack ? window.LeadTrack.get() : {}),
      data: { name: String(fd.get("name") || "").trim(), phone: phone, area: String(fd.get("area") || "").trim(), choice: last }, agree: true };
    save(body).then(function () {
      location.href = "../../thanks/index.html?f=repair_or_replace";
    }).catch(function () {
      btn.disabled = false;
      msg.textContent = "온라인 접수가 지금 연결되지 않습니다. 전화 1577-9450 으로 연락 주세요.";
    });
  });
  // 시험용: 조합 판단 함수 노출(화면에는 영향 없음)
  window.__rorJudge = judge;
})();
