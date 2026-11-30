// 택배 배송 조회 → 배송 완료 자동 반영 · '배송 완료 확인' 알림 시험 — node tools/pay/test-track.mjs
//   실제 조회 서버에는 요청하지 않는다(가짜 fetch)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'jam-track-'));
process.env.ORDERS_DIR = path.join(T, 'orders'); process.env.STATS_DIR = path.join(T, 'analytics');
delete process.env.DATA_DIR; delete process.env.TRACKER_API;
fs.mkdirSync(process.env.ORDERS_DIR, { recursive: true }); fs.mkdirSync(process.env.STATS_DIR, { recursive: true });
let n = 0; const ok = s => console.log('ok', ++n, s);
const ago = d => new Date(Date.now() - d * 864e5).toISOString();

const { trackOne } = await import('./track.mjs');
const PAY = await import('./seedpay.mjs');
const { fulfilNow } = await import('./fulfil.mjs');

// ── 가짜 조회 서버: 송장번호마다 응답을 정해 둔다
const calls = [];
const resp = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const PLAN = {
  '11111111111': () => resp(200, { state: { id: 'delivered', text: '배달완료' }, to: { name: '홍*동', time: ago(1).replace('Z', '+00:00') },
    progresses: [{ time: ago(2), status: { id: 'at_pickup', text: '집하' }, location: { name: '서울금천' } }, { time: ago(1), status: { id: 'delivered', text: '배달완료' }, location: { name: '수원영통' } }] }),
  '22222222222': () => resp(200, { state: { id: 'in_transit', text: '이동중' }, progresses: [{ time: ago(7), status: { id: 'in_transit', text: '간선상차' }, location: { name: '대전HUB' } }] }),
  '33333333333': () => { throw Object.assign(new Error('timeout'), { name: 'TimeoutError' }); },
  '44444444444': () => resp(404, { message: '배송자료를 조회할 수 없습니다' }),
  '55555555555': () => resp(200, { state: { id: 'delivered', text: '배달완료' }, to: { time: ago(1) }, progresses: [] }),
  '66666666666': () => resp(500, { message: 'oops' }),
};
const fetchImpl = async url => { calls.push(url); const no = url.split('/').pop(); return (PLAN[no] || (() => resp(404, {})))(); };

// 1) 한 건 조회: 배달 완료(시각·마지막 위치) · 배송 중 · 시간 초과 · 404(아직 없음) · 500 · 지원 안 되는 택배사
{
  const d = await trackOne('logen', '11111111111', { fetchImpl });
  assert.equal(d.ok, true); assert.equal(d.state, 'delivered'); assert.equal(d.last, '배달완료 · 수원영통'); assert.ok(Math.abs(Date.parse(d.deliveredAt) - (Date.now() - 864e5)) < 5000, '배달 시각 = to.time');
  assert.ok(calls[0].endsWith('/carriers/kr.logen/tracks/11111111111'), calls[0]);
  assert.equal((await trackOne('cj', '22222222222', { fetchImpl })).state, 'in_transit');
  const t = await trackOne('logen', '33333333333', { fetchImpl }); assert.equal(t.ok, false); assert.match(t.error, /시간 초과/);
  const none = await trackOne('daesin', '44444444444', { fetchImpl }); assert.equal(none.ok, true); assert.equal(none.state, 'none');
  assert.equal((await trackOne('hanjin', '66666666666', { fetchImpl })).ok, false);
  const un = await trackOne('etc', '12345678', { fetchImpl }); assert.equal(un.ok, false); assert.equal(un.state, 'unsupported');
  ok('한 건 조회: 배달 완료(배달 시각·마지막 위치)·배송 중·시간 초과·아직 없음(404)·서버 오류·자동 조회 안 되는 택배사');
}

// ── 주문 파일
let seq = 0;
const mk = (fulfil, o = {}) => {
  const moid = `JS2026113010${String(++seq).padStart(4, '0')}TRK${'ABCDEFGHJK'[seq % 10]}AA`;   // 주문번호 형식: JS + 숫자 14 + 영문·숫자 6
  fs.writeFileSync(path.join(process.env.ORDERS_DIR, moid + '.json'), JSON.stringify({ moid, status: 'paid', payLabel: '신용·체크카드', amount: 39900, ship: 0,
    items: [{ key: '43', id: 43, name: '정착베개', gname: '잠스쿨 정착베개', opt: '', qty: 1, price: 39900 }], createdAt: ago(10), paidAt: ago(10),
    buyer: { name: '주문자', tel: '01011112222' }, receiver: { name: '받는이', tel: '01033334444', zip: '08502', addr1: '서울 금천구 가산디지털2로 95', addr2: '904호' },
    fulfil, history: [], pg: { tid: 'T', authCode: '1' }, ...o }));
  return moid;
};
const order = id => JSON.parse(fs.readFileSync(path.join(process.env.ORDERS_DIR, id + '.json'), 'utf8'));
const A = mk({ status: 'shipped', courier: 'logen', invoice: '11111111111', shippedAt: ago(2) });                 // 배달 완료 → 자동 반영
const B = mk({ status: 'shipped', courier: 'cj', invoice: '22222222222', shippedAt: ago(8) });                    // 8일째 배송 중 → 확인 알림
const C = mk({ status: 'shipped', courier: 'etc', invoice: 'FREIGHT01', shippedAt: ago(9) });                      // 기타(화물) → 조회 안 함, 알림만
const D = mk({ status: 'shipped', courier: 'logen', invoice: '33333333333', shippedAt: ago(1) });                 // 조회 실패
const E = mk({ status: 'shipped', courier: 'logen', invoice: '55555555555', shippedAt: ago(3) }, { claim: { type: 'cancel', status: 'requested', reason: '단순 변심', requestedAt: ago(1), by: 'admin' } });   // 취소 요청 중
const F = mk({ status: 'shipped', courier: 'logen', invoice: '11111111111', shippedAt: ago(40) });                // 30일 넘음 → 조회 안 함
const G = mk({ status: 'prep', courier: '', invoice: '', prepAt: ago(1) });                                           // 발송 전

// 2) 자동 반영 한 바퀴
calls.length = 0;
const r1 = await PAY.trackSweep({ fetchImpl, pause: 0 });
assert.equal(r1.checked, 4, JSON.stringify(r1)); assert.equal(r1.delivered, 1); assert.equal(r1.errors, 1); assert.deepEqual(r1.list, [A]);
assert.ok(!calls.some(u => /FREIGHT01/.test(u)), '기타 택배사는 조회 안 함');
{
  const a = order(A);
  assert.equal(a.fulfil.status, 'delivered'); assert.equal(a.fulfil.by, 'auto'); assert.equal(Math.abs(Date.parse(a.fulfil.deliveredAt) - Date.parse(ago(1))) < 5000, true, '배송 완료 시각 = 택배사 배달 시각');
  assert.match(a.history.at(-1).note, /택배 조회 자동 — 로젠택배 배달완료 · 배달완료 · 수원영통/); assert.equal(a.trace.state, 'delivered');
  const b = order(B); assert.equal(b.fulfil.status, 'shipped'); assert.equal(b.trace.state, 'in_transit'); assert.equal(b.trace.last, '간선상차 · 대전HUB');
  const d = order(D); assert.equal(d.fulfil.status, 'shipped'); assert.match(d.trace.err, /시간 초과/); assert.equal(d.trace.fails, 1);
  const e = order(E); assert.equal(e.fulfil.status, 'shipped', '취소 요청 중이면 배송 완료로 바꾸지 않음'); assert.match(e.trace.err, /취소 요청 중/);
  assert.equal(order(F).trace, undefined, '송장 입력 30일 넘은 주문은 조회 안 함'); assert.equal(order(G).trace, undefined);
}
ok('자동 반영: 배달 완료 → 배송 완료 저장(시각 = 택배사 배달 시각, 처리 기록), 배송 중·조회 실패는 그대로 + 기록, 취소 요청 중은 안 바꿈, 기타 택배사·30일 넘음·발송 전은 조회 안 함');

// 3) 3시간 안에는 다시 묻지 않음(지금 조회 = force 는 다시), 두 번 실패하면 실패 횟수
calls.length = 0;
const r2 = await PAY.trackSweep({ fetchImpl, pause: 0 }); assert.equal(r2.checked, 0); assert.equal(calls.length, 0);
const r3 = await PAY.trackSweep({ fetchImpl, pause: 0, force: true }); assert.equal(r3.checked, 3, JSON.stringify(r3)); assert.equal(order(D).trace.fails, 2);
assert.equal(PAY.trackStatus().checked, 3);
ok('조회 간격: 3시간 안 다시 안 물음 · 지금 배송 조회(force)는 다시 · 연속 실패 횟수 · 마지막 조회 요약');

// 4) '배송 완료 확인' 알림: 송장 입력 뒤 7일 지나도 배송 중(자동 완료 표시는 없앰) — 목록·처리할 일, 배송 완료로 바꾸면 사라짐
{
  const cfg = PAY.shipCfg();
  const fb = fulfilNow(order(B), cfg); assert.equal(fb.status, 'shipped', '예전처럼 표시만 배송 완료로 바꾸지 않음'); assert.equal(fb.confirm, true);
  assert.equal(fulfilNow(order(D), cfg).confirm, false, '1일째는 알림 없음');
  const list = PAY.listOrders({});
  assert.equal(list.find(x => x.moid === B).confirm, true); assert.equal(list.find(x => x.moid === C).confirm, true); assert.equal(list.find(x => x.moid === C).autoTrack, false);
  assert.equal(list.find(x => x.moid === E).confirm, false, '취소 요청 중이면 알림 대신 클레임 처리');
  assert.equal(list.find(x => x.moid === B).trace.label, '배송 중');
  assert.equal(PAY.taskCounts().confirm, 3, '8일째 B · 9일째 C · 40일째 F');
  PAY.setFulfil(B, { status: 'delivered' }, { id: 'tester', name: '시험' });
  assert.equal(PAY.taskCounts().confirm, 2); assert.equal(fulfilNow(order(B), cfg).confirm, false);
  const g = PAY.getOrderAdmin(C); assert.equal(g.autoTrack, false); assert.equal(g.fulfilNow.confirm, true);
}
ok('배송 완료 확인 알림: 송장 입력 7일 지나도 배송 중이면 표시(자동 완료 표시는 없앰)·처리할 일 개수·기타 택배사도, 배송 완료로 바꾸면 사라짐');

fs.rmSync(T, { recursive: true, force: true });
console.log(`\n배송 조회 시험 ${n}개 통과`);
