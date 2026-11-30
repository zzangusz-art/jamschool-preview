// 택배 배송 조회 — 배송 완료 자동 반영(2026-11-30)
//   tracker.delivery 공개 API(v1, 키 없음): GET https://apis.tracker.delivery/carriers/<택배사 ID>/tracks/<송장번호>
//   보내는 값은 택배사·송장번호뿐(이름·연락처·주소는 보내지 않음). 응답: state.id(information_received·at_pickup·in_transit·out_for_delivery·delivered),
//   to.time(배달 시각), progresses[](시각·위치·상태). 404 = 아직 택배사에 송장 정보가 없거나 틀린 번호.
//   이 서비스가 멈추거나 바뀌면 TRACKER_API 로 다른 주소(같은 형식)를 쓰거나, 어드민 '배송 완료 확인'(송장 입력 뒤 N일) 알림으로 사람이 처리한다.
const BASE = () => (process.env.TRACKER_API || 'https://apis.tracker.delivery').trim().replace(/\/+$/, '');
// 우리 택배사 코드(fulfil.mjs COURIERS) → tracker.delivery 택배사 ID. 기타(화물·직접 배송)는 자동 조회 없음
export const CARRIER = { logen: 'kr.logen', daesin: 'kr.daesin', cj: 'kr.cjlogistics', hanjin: 'kr.hanjin', lotte: 'kr.lotte', epost: 'kr.epost', kdexp: 'kr.kdexp' };
export const STATE_KO = { information_received: '송장 접수', at_pickup: '집하', in_transit: '배송 중', out_for_delivery: '배달 출발', delivered: '배달 완료', none: '조회 안 됨', unknown: '알 수 없음' };
const iso = s => { const d = Date.parse(s); return Number.isFinite(d) ? new Date(d).toISOString() : ''; };
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// 한 건 조회 → { ok, state, text, last, lastAt, deliveredAt, error }
//   ok=false 는 조회 자체가 안 된 것(서버 연결·형식 오류) — 배송 단계는 바꾸지 않는다
export async function trackOne(courier, invoice, { fetchImpl = globalThis.fetch, timeout = 15000 } = {}) {
  const id = CARRIER[courier], no = String(invoice || '').replace(/[^0-9A-Za-z]/g, '');
  if (!id) return { ok: false, state: 'unsupported', error: '자동 조회를 지원하지 않는 택배사' };
  if (!no) return { ok: false, state: 'unsupported', error: '송장번호 없음' };
  let r;
  try { r = await fetchImpl(`${BASE()}/carriers/${id}/tracks/${encodeURIComponent(no)}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(timeout) }); }
  catch (e) { return { ok: false, state: 'error', error: `조회 서버 연결 실패(${e && e.name === 'TimeoutError' ? '시간 초과' : clip(e && e.message, 60)})` }; }
  const j = await r.json().catch(() => null);
  if (r.status === 404) return { ok: true, state: 'none', text: STATE_KO.none, last: clip(j && j.message, 80) || '택배사에 아직 송장 정보가 없습니다' };
  if (!r.ok || !j || typeof j !== 'object') return { ok: false, state: 'error', error: `조회 서버 응답 오류(HTTP ${r.status}${j && j.message ? ` ${clip(j.message, 60)}` : ''})` };
  const st = String((j.state && j.state.id) || '');
  const prog = (Array.isArray(j.progresses) ? j.progresses : []).filter(p => p && typeof p === 'object').sort((a, b) => (Date.parse(a.time) || 0) - (Date.parse(b.time) || 0));
  const last = prog[prog.length - 1] || {};
  const state = STATE_KO[st] ? st : 'unknown';
  return {
    ok: true, state, text: clip((j.state && j.state.text) || STATE_KO[state], 30),
    last: [last.status && last.status.text, last.location && last.location.name].filter(Boolean).map(s => clip(s, 30)).join(' · '),
    lastAt: iso(last.time),
    deliveredAt: state === 'delivered' ? (iso(j.to && j.to.time) || iso(last.time)) : '',
  };
}
