// 문의 긴급도 자동 분류 (M4, 모방의 꽃 #8) — 낱말 표 하나로 세 곳이 같이 씀
//   ① 업무 앱 상담 접수함(office/leads.html) — 긴급 먼저 정렬·표시
//   ② 새 접수 텔레그램 알림(functions/api/notify.js) — 🔴 이면 알림 맨 위 '즉시 대표 전화'
//   ③ 고객 상담 폼(static/lead.js) — 🔴 낱말이 보이면 119·도시가스 신고 안내를 먼저 보여 줌
// 🔴 red    : 가스 냄새 · 일산화탄소 · 물이 새서 아래층 피해 → 사람이 바로 전화. AI 자동 답변 안 함.
// 🟠 orange : 난방 안 됨 · 온수 안 됨(에러코드·동파 포함)
// 🟢 green  : 견적·문의 등 나머지
// 고객 이름·전화·주소 칸은 읽지 않는다(오판 방지). 분류 결과에는 낱말 '종류'만 담고 고객 글은 담지 않는다.
// 이 파일은 sites/bonsa/static/urgency-lib.js · sites/chongpan/static/urgency-lib.js 로 그대로 복사해 쓴다
// (고친 뒤: python3 tools/sync_urgency.py — 시험 tools/test_urgency.mjs 가 세 파일이 같은지도 봄)

export const LEVELS = {
  red: { icon: '🔴', name: '긴급', note: '즉시 대표 전화' },
  orange: { icon: '🟠', name: '빠른 연락', note: '난방·온수 안 됨' },
  green: { icon: '🟢', name: '일반', note: '견적·문의' }
};

// 낱말 표 — 새 낱말은 여기에만 추가하고 시험 문장도 하나 늘린다
export const RULES = [
  { level: 'red', key: 'gas', label: '가스 냄새', words: [
    /가스\s*(냄새|냄시|샘|새는|새요|새고|누출|누설)/, /가스\s*가\s*(새|샌)/, /(도시가스|LPG|엘피지|가스\s*밸브|가스\s*배관|가스관).{0,8}(냄새|새|샌)/i,
    /(썩은\s*계란|계란\s*썩은|달걀\s*썩은)\s*냄새/, /(계란|달걀)\s*(이|가)?\s*썩(은|는|은\s*것\s*같은|는\s*것\s*같은)\s*냄새/  // 12/21 글로 10번 시험: '계란 썩는 냄새'
  ] },
  { level: 'red', key: 'co', label: '일산화탄소 의심', words: [
    /일산화\s*탄소/, /\bCO\s*(경보|알람|감지|수치)/i, /(가스\s*)?경보기.{0,6}(울|삐|소리|깜빡)/,
    /배기\s*가스.{0,6}(역류|새|들어)/, /연통.{0,8}(빠졌|빠짐|빠져|분리|떨어|벌어)/
  ], test: t => coSuspect(t) },   // 몸 증상(두통·어지러움·메스꺼움…) + 보일러·가스 맥락은 아래 coSuspect 가 봄
  { level: 'red', key: 'leak_down', label: '누수(아래층 피해)', words: [
    /(아랫\s*집|아래\s*층|아래\s*집|밑\s*집|아랫\s*층|밑\s*층).{0,14}(누수|물|새|젖|떨어|천장|얼룩)/,
    /(누수|물\s*이?\s*새|물\s*이?\s*떨어).{0,14}(아랫\s*집|아래\s*층|아래\s*집|밑\s*집|아랫\s*층)/,
    /물바다|물이\s*(쏟아|콸콸|넘쳐|차올|분수)/, /(배관|분배기|보일러).{0,6}(터졌|터짐|파열|터져)/
  ] },
  { level: 'orange', key: 'no_heat', label: '난방 안 됨', words: [
    /난방.{0,6}(안\s*(돼|됨|되|들어|나|와)|안돼|안됨|멈|꺼져|고장|먹통)/, /보일러.{0,8}(안\s*(돼|됨|되|켜|돌|나)|안돼|안됨|고장|멈|꺼져|먹통|점화)/,
    /방.{0,6}(차가워|차갑|추워|냉골)/, /냉골|얼어\s*죽|너무\s*추워/, /에러\s*코드|에러\s*(가\s*)?(떠|뜨|나)|에러\s*\d|\bE\s?\d{2,3}\b/i, /동파|얼었|얼어서/
  ] },
  { level: 'orange', key: 'no_hot_water', label: '온수 안 됨', words: [
    /온수.{0,6}(안\s*(나|돼|됨|와)|안나|안돼|안됨|미지근|차가|찬물|끊|약)/, /찬물만/, /뜨거운\s*물.{0,4}(안|이\s*안)/
  ] }
];

// ── 일산화탄소 의심: 몸 증상 + 보일러·가스 맥락 (12/25 — '보일러 틀고 나서 머리가 아프고 어지러워요'를 놓쳐서 넓힘)
//   · 센 증상(두통·어지러움·메스꺼움·구토·숨참·쓰러짐)은 맥락 낱말에서 30글자 안이면 🔴
//   · '머리가 아프다'·'졸리다'만 있으면 비유('고장 때문에 머리 아파요')일 수 있어, 켜면·틀고 나서·때문인지 같은 말이 같이 있을 때만 🔴
//   · '어지럽지는 않아요'·'두통은 없어요' 같은 부정은 세지 않음 · 가스비·난방비는 맥락으로 치지 않음
const CO_CTX = /보일러|연통|온수기|배기|가스(?!\s*(비|요금|값|레인지|렌지|검침))|난방(?!\s*(비|요금|값))/;
const CO_STRONG = /두통|어지럽|어지러|어질\s*어질|메스껍|메스꺼|메슥|울렁|구역질|구토|헛구역|토할\s*것|토했|몽롱|숨이?\s*(차|막히|가쁘)|가슴이?\s*답답|쓰러(지|졌|질)|의식(이|을)?\s*(없|잃|흐)/;
const CO_WEAK = /머리\s*(가|도|까지)?\s*(너무\s*|자꾸\s*|계속\s*|좀\s*|막\s*)?(아프|아파|아픈|아팠|띵|지끈|깨질)|졸려|졸리|졸음/;
const CO_USE = /틀|켜|켠|켰|돌리|돌렸|때면|때고|땔\s*때|가동|쓰고|쓰면|쓸\s*때|사용하|사용할|나서부터|하고\s*나|한\s*뒤|한\s*후|때문인지|때문인가|때문일|탓인지|탓인가|냄새|환기|밀폐/;
const CO_NOT = /^\s*(지\s*(는|도)?\s*않|진\s*않|은\s*없|는\s*없|도\s*없|이\s*없|가\s*없|없)/;
function marks(text, re) {   // 부정이 아닌 자리만 [시작, 끝]
  const out = []; const g = new RegExp(re.source, 'g'); let m;
  while ((m = g.exec(text))) {
    if (!CO_NOT.test(text.slice(m.index + m[0].length, m.index + m[0].length + 8))) out.push([m.index, m.index + m[0].length]);
    if (!m[0].length) g.lastIndex++;
  }
  return out;
}
// 몸 증상 말의 수 — 상담원 두뇌가 '고장 확인 중' 맥락과 함께 씀(보일러 낱말이 같은 말에 없어도)
export function coSigns(text) {
  const t = String(text || '').replace(/\s+/g, ' ');
  return { strong: marks(t, CO_STRONG).length, weak: marks(t, CO_WEAK).length };
}
export function coSuspect(text) {
  const t = String(text || '').replace(/\s+/g, ' ');
  const ctx = marks(t, CO_CTX); if (!ctx.length) return false;
  const near = a => ctx.some(c => Math.max(c[0] - a[1], a[0] - c[1]) <= 30);
  if (marks(t, CO_STRONG).some(near)) return true;
  return marks(t, CO_WEAK).some(a => near(a) && CO_USE.test(t.slice(Math.max(0, a[0] - 34), a[1] + 34)));
}

// '가스 냄새는 안 나요' · '누수 없음' 같은 부정은 건너뜀 (낱말 바로 뒤 5글자 안)
const NEG = /^.{0,5}?(안\s*나|안\s*남|안나|없(어|음|습|고|는|다)|없$|아니|아닌|X\b)/;

// 고객 신상 칸은 읽지 않음
const SKIP_KEYS = ['name', 'phone', 'tel', 'email', 'address', 'apartment', 'unit', 'company', 'agree', 'website',
  'page', 'referrer', 'form', 'site', 'type', 'utm', 'track', '_onloop', 'urgency'];

export function textOf(v, depth = 0) {
  if (v == null || depth > 3) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(x => textOf(x, depth + 1)).join(' / ');
  if (typeof v === 'object') {
    return Object.keys(v).filter(k => !SKIP_KEYS.includes(k) && !k.startsWith('utm_'))
      .map(k => textOf(v[k], depth + 1)).filter(Boolean).join(' / ');
  }
  return '';
}

function hit(text, re) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m;
  while ((m = g.exec(text))) {
    if (!NEG.test(text.slice(m.index + m[0].length, m.index + m[0].length + 12))) return true;
    if (m[0].length === 0) g.lastIndex++;
  }
  return false;
}

// 글(문자열) 또는 접수 payload(객체) → { level, icon, name, note, reasons:[{key,label}], call, aiReply }
export function classify(input) {
  const text = (typeof input === 'string' ? input : textOf(input)).replace(/\s+/g, ' ').slice(0, 4000);
  const reasons = [];
  for (const r of RULES) {
    if (r.words.some(re => hit(text, re)) || (r.test && r.test(text))) reasons.push({ key: r.key, label: r.label, level: r.level });
  }
  const level = reasons.some(r => r.level === 'red') ? 'red' : reasons.some(r => r.level === 'orange') ? 'orange' : 'green';
  const L = LEVELS[level];
  return {
    level, icon: L.icon, name: L.name, note: L.note,
    reasons: reasons.filter(r => r.level === level).map(({ key, label }) => ({ key, label })),
    call: level === 'red',       // 대표가 바로 전화
    aiReply: level !== 'red'     // 🔴 은 AI 자동 답변 금지(사람만)
  };
}

export const RANK = { red: 0, orange: 1, green: 2 };

// 고객 화면 안내 (🔴 일 때만) — 사유별 먼저 할 일
export function safetyNotice(reasons) {
  const keys = (reasons || []).map(r => r.key || r);
  const out = [];
  if (keys.includes('gas')) out.push('가스 냄새: 가스 밸브를 잠그고 창문을 여세요. 전기 스위치·불은 만지지 말고 밖으로 나가 119 또는 지역 도시가스회사 고객센터에 먼저 신고하세요.');
  if (keys.includes('co')) out.push('일산화탄소 의심(경보기 울림·두통·어지러움): 보일러를 끄고 창문을 연 뒤 바로 밖으로 나가세요. 몸이 이상하면 119에 먼저 전화하세요.');
  if (keys.includes('leak_down')) out.push('물이 새서 아래층까지 번질 때: 수도 계량기 쪽 메인 밸브(또는 난방 밸브)를 잠그고, 아래층과 관리사무소에 먼저 알려 주세요.');
  return out;
}
