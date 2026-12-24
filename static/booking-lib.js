/* U1 온라인 방문 예약 — 화면 없는 계산만 (node 시험: node tools/test_booking_lib.mjs)
   원본: sites/chongpan/static/booking-lib.js — tools/build_booking.py 가 bonsa 로 그대로 복사함. bonsa 쪽을 직접 고치지 마세요. */

// 긴급 — 예약 대신 '지금 전화'. (CLAUDE.md 고객 화면 원칙: 가스 냄새·일산화탄소·누수·동파)
export const URGENT = [
  { key: "gas", label: "가스 냄새", say: "가스 밸브를 잠그고 창문을 연 뒤 밖으로 나가세요. 전기 스위치·불꽃은 쓰지 마시고, 도시가스 회사나 119에 먼저 연락하세요." },
  { key: "co", label: "일산화탄소 경보기가 울림", say: "보일러를 끄고 창문을 연 뒤 밖으로 나가세요. 두통·어지러움이 있으면 119에 먼저 연락하세요." },
  { key: "leak", label: "물이 새서 아래층까지", say: "보일러 아래 직수(냉수) 밸브를 잠그고 보일러 전원을 빼 주세요. 그다음 바로 전화 주세요." },
  { key: "freeze", label: "얼어서 물·난방이 멈춤(동파)", say: "드라이어·뜨거운 물로 억지로 녹이지 마세요(배관이 터질 수 있습니다). 보일러 전원은 켜 둔 채 전화 주세요." }
];

// 사이트별 예약 증상(급하지 않은 것)
export const SYMPTOMS = {
  chongpan: ["난방이 안 돼요", "온수가 안 나와요", "에러코드가 떠요", "소리가 커요", "보일러 교체 상담", "정기 점검"],
  bonsa: ["난방이 안 돼요(일부 방)", "온수가 미지근해요", "배관에서 물이 조금 새요", "분배기·밸브 교체", "배관 청소", "정기 점검"]
};

export const PART = { am: "오전", pm: "오후" };
export const PART_HINT = { am: "9시~12시 사이 도착", pm: "13시~18시 사이 도착" };
const WD = ["일", "월", "화", "수", "목", "금", "토"];

const pad = n => String(n).padStart(2, "0");
// 서울 날짜 'YYYY-MM-DD' (기기 시간대와 상관없이)
export function seoulKey(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600e3);
  return k.getUTCFullYear() + "-" + pad(k.getUTCMonth() + 1) + "-" + pad(k.getUTCDate());
}
export function addDaysKey(key, n) {
  const [y, m, dd] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, dd + n));
  return t.getUTCFullYear() + "-" + pad(t.getUTCMonth() + 1) + "-" + pad(t.getUTCDate());
}
export function weekday(key) {
  const [y, m, dd] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
}
export function dayLabel(key) {
  const [, m, dd] = key.split("-").map(Number);
  return m + "월 " + dd + "일 (" + WD[weekday(key)] + ")";
}

/* 예약 칸 표(slots)가 아직 없거나 못 읽을 때: '희망 날짜' 칸을 만든다.
   내일부터 days 일, 일요일 빼고, 오전/오후. state 'wish' — 사무실이 전화로 확정(가짜 '남은 자리' 숫자 없음). */
export function wishDays(now = new Date(), days = 14) {
  const today = seoulKey(now), out = [];
  for (let i = 1; out.length < days && i <= days + 7; i++) {
    const k = addDaysKey(today, i);
    if (weekday(k) === 0) continue;
    out.push({ day: k, parts: [{ part: "am", id: null, left: null }, { part: "pm", id: null, left: null }] });
  }
  return out;
}

/* public_slots() 결과 [{id,day,part,left_n}] → 날짜별 묶음. 남은 0 인 칸은 'full'. */
export function groupSlots(rows) {
  const by = new Map();
  for (const r of rows || []) {
    if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.day)) || !PART[r.part]) continue;
    if (!by.has(r.day)) by.set(r.day, { day: r.day, parts: [] });
    by.get(r.day).parts.push({ part: r.part, id: r.id, left: Math.max(0, Number(r.left_n) || 0) });
  }
  const out = [...by.values()].sort((a, b) => a.day < b.day ? -1 : 1);
  out.forEach(d => d.parts.sort((a, b) => a.part < b.part ? -1 : 1));
  return out;
}

export function phoneOk(v) {
  const d = String(v || "").replace(/\D/g, "");
  return d.length >= 9 && d.length <= 11 && /^0/.test(d);
}

/* 보낼 값 점검 → 첫 번째 문제(칸 이름·안내) 또는 null */
export function check(f) {
  if (!f.symptom) return { field: "symptom", msg: "① 증상을 하나 골라 주세요." };
  if (!f.day || !f.part) return { field: "day", msg: "② 날짜와 오전·오후를 골라 주세요." };
  if (!f.region) return { field: "region", msg: "③ 지역을 골라 주세요." };
  if (!phoneOk(f.phone)) return { field: "phone", msg: "④ 연락처를 숫자로 정확히 넣어 주세요." };
  if (!f.agree) return { field: "agree", msg: "연락처 수집·이용에 동의해 주세요(이 예약 연락에만 씁니다)." };
  return null;
}

/* leads.payload — 이름·주소(동호수)는 받지 않는다. 사진 자체는 넣지 않고 장수와 번호표만
   (F35: 사진은 비공개 보관함 lead-photos/<번호표>/<1~5>.jpg, db/schema_lead_photos.sql). */
export function payload(f, meta = {}) {
  return {
    type: "booking", source: "booking", form: "booking",
    site: meta.site || "", page: meta.page || "", referrer: meta.referrer || "",
    utm: meta.utm || {}, track: meta.track || {},
    data: {
      topic: "방문 예약: " + f.symptom,
      symptoms: [f.symptom], region: f.region, phone: String(f.phone).trim(),
      message: String(f.message || "").slice(0, 300),
      photo_count: Number(f.photoCount) || 0,
      ...(/^[0-9a-f]{32}$/.test(f.photoTicket || "") ? { photo_ticket: f.photoTicket } : {})
    },
    booking: f.slotId
      ? { slot_id: f.slotId, day: f.day, part: f.part }
      : { wish_day: f.day, part: f.part },
    agree: true
  };
}
