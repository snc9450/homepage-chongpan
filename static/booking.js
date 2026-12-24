/* U1 온라인 방문 예약 화면 (/booking/) — chongpan·bonsa 공통
   원본: sites/chongpan/static/booking.js — tools/build_booking.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요.
   - 예약 칸: Supabase public_slots() (db/schema_booking.sql). 아직 적용 전이거나 못 읽으면 '희망 날짜'로 받음(사무실이 전화로 확정).
   - 저장: leads 표(payload.source 'booking'), 안 되면 /api/lead, 그것도 안 되면 전화 안내.
   - 긴급(가스 냄새·일산화탄소·누수·동파)은 예약 대신 '지금 전화'. 자동 문자·결제 없음. 이름·동호수 안 받음.
   - 사진(F35, 선택·최대 5장): 휴대폰에서 줄여(jpg 1600px) 비공개 보관함 lead-photos/<번호표>/<n>.jpg 에 올리기만.
     번호표는 추측 불가 32자, 접수 payload 에 같이 적음. 보관함을 못 쓰면(설정 전·실패) 접수는 그대로, 사진은 담당자가 따로 요청. */
import { URGENT, SYMPTOMS, PART, PART_HINT, wishDays, groupSlots, dayLabel, check, payload } from "/static/booking-lib.js";
import { GUIDE, MAX_PHOTOS, BUCKET, newTicket, planUpload, resultLine } from "/static/lead-photo-lib.js";

  // 신호 약한 곳에서 접수 서버가 대답을 안 하면 12초 뒤 끊고 전화 안내로(상시④ 4호기 12/11, tools/qa/lead_timeout_check.js)
  function tfetch(u,o,ms){if(!window.AbortController)return fetch(u,o);var a=new AbortController(),t=setTimeout(function(){a.abort()},ms||12000);o=o||{};o.signal=a.signal;return fetch(u,o).then(function(r){clearTimeout(t);return r},function(e){clearTimeout(t);throw e})}

const form = document.querySelector("form.bk-form");
if (form) start();

function start() {
  const $ = s => form.querySelector(s);
  const SITE = form.dataset.dbsite || "chongpan";
  const PHONE = form.dataset.phone || "1577-9450";
  const msg = $(".bk-msg"), send = $(".bk-send");
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle("bad", !!bad); };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 긴급 버튼 → 안내 + 지금 전화
  const ub = document.getElementById("bk-urgent-say");
  document.querySelectorAll("[data-urgent]").forEach(b => b.addEventListener("click", () => {
    const u = URGENT.find(x => x.key === b.dataset.urgent);
    if (!u || !ub) return;
    ub.hidden = false;
    ub.innerHTML = "<p><b>" + esc(u.label) + " — 예약 말고 지금 전화 주세요.</b></p><p>" + esc(u.say) + "</p>"
      + "<a class=\"btn bk-call\" href=\"tel:" + esc(PHONE) + "\">지금 전화 " + esc(PHONE) + "</a>";
    ub.focus();
  }));

  // ① 증상
  const sy = $("#bk-sym");
  sy.innerHTML = (SYMPTOMS[SITE] || SYMPTOMS.chongpan).map((t, i) =>
    "<label><input type=\"radio\" name=\"symptom\" value=\"" + esc(t) + "\"" + (i === 0 ? " required" : "") + "><span>" + esc(t) + "</span></label>").join("");

  // ② 날짜·오전/오후
  let days = [], mode = "wish";
  const dayBox = $("#bk-days"), partBox = $("#bk-parts"), note = $("#bk-slot-note");
  function drawDays() {
    dayBox.innerHTML = days.map(d => {
      const open = d.parts.some(p => p.left === null || p.left > 0);
      return "<label class=\"" + (open ? "" : "off") + "\"><input type=\"radio\" name=\"day\" value=\"" + d.day + "\"" + (open ? "" : " disabled") + ">"
        + "<span>" + esc(dayLabel(d.day)) + (open ? "" : "<small>마감</small>") + "</span></label>";
    }).join("") || "<p class=\"muted\">지금 열린 날짜가 없습니다. 전화로 잡아 드립니다.</p>";
    note.textContent = mode === "slots"
      ? "사무실이 열어 둔 날짜입니다. 고르시면 사무실이 전화로 시간을 확정합니다."
      : "고르신 날짜는 '희망 날짜'로 접수됩니다. 사무실이 일정을 보고 전화로 확정합니다.";
    drawParts();
  }
  function drawParts() {
    const k = (form.querySelector("input[name=day]:checked") || {}).value;
    const d = days.find(x => x.day === k);
    if (!d) { partBox.innerHTML = "<p class=\"muted\">날짜를 먼저 고르세요.</p>"; return; }
    partBox.innerHTML = ["am", "pm"].map(p => {
      const s = d.parts.find(x => x.part === p);
      const ok = s && (s.left === null || s.left > 0);
      const left = s && s.left !== null ? (s.left > 0 ? "남은 " + s.left : "마감") : PART_HINT[p];
      return "<label class=\"" + (ok ? "" : "off") + "\"><input type=\"radio\" name=\"part\" value=\"" + p + "\" data-id=\"" + esc(s && s.id || "") + "\"" + (ok ? "" : " disabled") + ">"
        + "<span>" + PART[p] + "<small>" + esc(left) + "</small></span></label>";
    }).join("");
  }
  dayBox.addEventListener("change", drawParts);

  async function loadSlots() {
    const c = window.ONLOOP || {};
    if (c.url && c.anon) {
      try {
        const r = await tfetch(c.url.replace(/\/$/, "") + "/rest/v1/rpc/public_slots", {
          method: "POST", headers: { apikey: c.anon, "Content-Type": "application/json" },
          body: JSON.stringify({ p_site: SITE })
        });
        if (r.ok) {
          const g = groupSlots(await r.json());
          if (g.length) { days = g; mode = "slots"; drawDays(); return; }
        }
      } catch (e) { /* 아래 희망 날짜로 */ }
    }
    days = wishDays(new Date(), 14); mode = "wish"; drawDays();
  }
  days = wishDays(new Date(), 14); drawDays();
  if (!window.ONLOOP) {
    const sc = document.createElement("script"); sc.src = "https://chn-heating.pages.dev/static/config.js";
    sc.onload = loadSlots; sc.onerror = () => {}; document.head.appendChild(sc);
  } else loadSlots();

  // ③ 사진(선택) — 「이렇게 찍어 주세요」 카드 + 휴대폰에서 줄여 두었다가 접수 뒤 비공개 보관함에 올림(F35)
  const ICON = {
    front: '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="10" y="4" width="20" height="28" rx="3"/><rect x="14" y="9" width="12" height="6" rx="1"/><path d="M15 32v4M25 32v4M6 2v6M6 2h6M34 38v-6M34 38h-6"/></svg>',
    thermostat: '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="6" width="26" height="28" rx="4"/><rect x="12" y="11" width="16" height="9" rx="1"/><path d="M15 15h3M22 15h3M14 27h4M22 27h4"/></svg>',
    problem: '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 5 36 33H4z"/><path d="M20 15v9M20 28v1"/></svg>',
    leak: '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 5c6 9 10 14 10 20a10 10 0 0 1-20 0c0-6 4-11 10-20z"/><path d="M15 26a5 5 0 0 0 5 5"/></svg>'
  };
  const gl = $("#bk-guide");
  if (gl) gl.innerHTML = GUIDE.map(g => "<li>" + (ICON[g.key] || "") + "<b>" + esc(g.label) + "</b><span>" + esc(g.tip) + "</span></li>").join("");
  const ph = $("#bk-photo"), phs = $("#bk-photo-n");
  let shots = [], shotNotes = [];
  // 사진 줄이기: 긴 변 1600px jpg(품질 0.82). 못 읽는 파일은 원본 그대로 두고 planUpload 가 걸러 안내.
  function shrink(file) {
    return new Promise(res => {
      if (!/^image\//.test(file.type || "") || !window.URL || !document.createElement("canvas").getContext) return res(file);
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1600 / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => res(b && b.size ? Object.assign(b, { name: "photo.jpg" }) : file), "image/jpeg", 0.82);
      };
      im.onerror = () => { URL.revokeObjectURL(url); res(file); };
      im.src = url;
    });
  }
  ph.addEventListener("change", async () => {
    const files = Array.from(ph.files || []);
    shots = []; shotNotes = [];
    if (!files.length) { phs.textContent = ""; drawThumbs(); return; }
    phs.textContent = "사진 준비 중…";
    const small = [];
    for (const f of files.slice(0, MAX_PHOTOS + 1)) small.push(await shrink(f));
    const p = planUpload("0".repeat(32), small); // 장수·점검만 미리 (번호표는 보낼 때 새로)
    shots = p.plan.map(x => x.file); shotNotes = p.notes;
    phs.textContent = (shots.length ? "사진 " + shots.length + "장 — 예약 요청과 같이 보냅니다." : "") + (shotNotes.length ? " " + shotNotes.join(" ") : "");
    drawThumbs();
  });
  function drawThumbs() {
    let ul = form.querySelector(".bk-thumbs");
    if (!shots.length) { if (ul) ul.remove(); return; }
    if (!ul) { ul = document.createElement("ul"); ul.className = "bk-thumbs"; ul.setAttribute("aria-label", "고른 사진"); phs.after(ul); }
    ul.querySelectorAll("img").forEach(i => URL.revokeObjectURL(i.src));
    ul.innerHTML = shots.map((_, i) => "<li><img alt=\"고른 사진 " + (i + 1) + "\"></li>").join("");
    ul.querySelectorAll("img").forEach((im, i) => { im.src = URL.createObjectURL(shots[i]); });
  }
  // 올리기: 접수가 들어간 뒤에만. 실패해도 접수는 그대로(결과 한 줄만 다름).
  async function uploadShots(ticket) {
    const c = window.ONLOOP || {};
    if (!shots.length || !ticket) return { ok: 0, fail: 0 };
    if (!(c.url && c.anon)) return { ok: 0, fail: shots.length };
    const { plan } = planUpload(ticket, shots);
    let ok = 0, fail = 0;
    for (const x of plan) {
      try {
        const r = await tfetch(c.url.replace(/\/$/, "") + "/storage/v1/object/" + BUCKET + "/" + x.path, {
          method: "POST", headers: { apikey: c.anon, Authorization: "Bearer " + c.anon, "Content-Type": x.type, "x-upsert": "false" }, body: x.file
        }, 20000);
        r.ok ? ok++ : fail++;
      } catch (e) { fail++; }
    }
    return { ok, fail };
  }

  // utm
  const qs = new URLSearchParams(location.search), utm = {};
  ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(k => { if (qs.get(k)) utm[k] = qs.get(k).slice(0, 80); });

  async function save(body) {
    const c = window.ONLOOP || {};
    if (c.url && c.anon) {
      try {
        const r = await tfetch(c.url.replace(/\/$/, "") + "/rest/v1/leads", { method: "POST",
          headers: { apikey: c.anon, "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ site: SITE, payload: body }) });
        if (r.ok) return "db";
      } catch (e) { /* 아래 /api/lead */ }
    }
    const r2 = await tfetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r2.ok) throw new Error(String(r2.status));
    return "api";
  }

  form.addEventListener("change", () => say(""));
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website && form.website.value) return; // 스팸 봇
    const partEl = form.querySelector("input[name=part]:checked");
    const f = {
      symptom: (form.querySelector("input[name=symptom]:checked") || {}).value || "",
      day: (form.querySelector("input[name=day]:checked") || {}).value || "",
      part: partEl ? partEl.value : "", slotId: partEl && partEl.dataset.id || null,
      region: form.region.value, phone: form.phone.value, message: form.message.value,
      photoCount: shots.length, agree: $("[data-consent]").checked
    };
    const bad = check(f);
    if (bad) {
      say(bad.msg, true);
      const t = { symptom: "input[name=symptom]", day: "input[name=day]:not([disabled])", region: "#bk-region", phone: "#bk-phone", agree: "[data-consent]" }[bad.field];
      const el = t && form.querySelector(t); if (el) el.focus();
      return;
    }
    send.disabled = true; say("접수 중…");
    const c0 = window.ONLOOP || {};
    // 번호표는 보관함에 올릴 수 있을 때(설정 있음)만 만든다. crypto 가 없으면 사진 없이 접수.
    f.photoTicket = shots.length && c0.url && c0.anon && window.crypto && crypto.getRandomValues ? newTicket(b => crypto.getRandomValues(b)) : "";
    try {
      const via = await save(payload(f, { site: form.dataset.site, page: location.pathname, referrer: document.referrer, utm,
        track: window.LeadTrack ? window.LeadTrack.get() : {} }));
      let up = { ok: 0, fail: 0 };
      if (via === "db" && f.photoTicket) { say("사진 보내는 중…"); up = await uploadShots(f.photoTicket); }
      f.photoLine = via === "db" && f.photoTicket ? resultLine(up.ok, up.fail) : "";
      done(f);
    } catch (err) {
      send.disabled = false;
      say("온라인 접수가 지금 연결되지 않습니다. 전화 " + PHONE + " 로 연락 주세요.", true);
      const a = $(".bk-fallcall"); if (a) a.hidden = false;
    }
  });

  function done(f) {
    const k = (window.ONLOOP || {}).kakaoChannelUrl || "";
    const box = document.createElement("div");
    box.className = "bk-done"; box.setAttribute("role", "status"); box.tabIndex = -1;
    box.innerHTML = "<h3>예약 요청이 접수됐습니다</h3>"
      + "<p><b>" + esc(dayLabel(f.day)) + " " + PART[f.part] + "</b> · " + esc(f.symptom) + "</p>"
      + "<p>아직 <b>확정 전</b>입니다. 사무실이 일정을 확인해 전화로 확정해 드립니다. 접수만 받고 결제는 받지 않습니다.</p>"
      + (f.photoLine ? "<p>" + esc(f.photoLine) + "</p>" : "")
      + (f.photoCount && !f.photoLine && /^https:\/\//.test(k)
        ? "<p>고르신 사진 " + f.photoCount + "장은 카카오톡 채널로 보내 주세요(연락처를 같이 적어 주시면 바로 찾습니다).</p><a class=\"btn\" href=\"" + esc(k) + "\" target=\"_blank\" rel=\"noopener\">카카오톡으로 사진 보내기<span class=\"sr-only\"> (새 창)</span></a>"
        : (f.photoCount && !f.photoLine ? "<p>사진은 확정 전화 때 받는 방법을 알려 드립니다.</p>" : ""))
      + "<p class=\"muted\">급해지면 기다리지 말고 <a href=\"tel:" + esc(PHONE) + "\">" + esc(PHONE) + "</a></p>";
    form.replaceWith(box);
    box.focus();
  }
}
