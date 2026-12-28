// 구매평 모아 보기 시험 — node tools/reviews/test-reviews.mjs
//   저장된 데이터(content/reviews)에 개인정보·주문번호가 없는지, 요약과 개수가 맞는지, API 거르기·정렬·찾기·쪽 나누기가 맞는지
//   한 목록(잠스쿨이 고른 BEST → 홈페이지 손님 → 스마트스토어, 겹치는 글 한 번만), 숨긴 스마트스토어 글, 손님 구매평 쓰기(구매 확인·승인 대기·사진)
//   시험은 임시 폴더(구매평 복사본·DATA_DIR)에서 돌린다 — 실제 데이터는 건드리지 않는다
//   BEST 구매평은 어드민이 바꾸는 content/site.json 대신 고정 자료(tools/fixed-site.mjs)를 쓴다
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query, one, handleReviews, connect, ssUpload, ssInfo, countsOf, topicsOf, SsError, manualDup } from './api.mjs';
import * as SITE from './site.mjs';
import { parseSs, recCmp } from './ss-rows.mjs';
import { xlsx, zip, readXlsx } from '../admin/xlsx.mjs';
import { fixSite } from '../fixed-site.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SRC = path.join(ROOT, 'content', 'reviews');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jam-rv-')), DIR = path.join(TMP, 'reviews-src');
fs.cpSync(SRC, DIR, { recursive: true }); fs.rmSync(path.join(DIR, 'hidden.json'), { force: true });
process.env.REVIEWS_DIR = DIR; process.env.DATA_DIR = path.join(TMP, 'data');
let n = 0; const ok = s => console.log('ok', ++n, s);
const S = JSON.parse(fs.readFileSync(path.join(DIR, 'summary.json'), 'utf8')), T = JSON.parse(fs.readFileSync(path.join(DIR, 'topics.json'), 'utf8'));
// 어드민에서 고른 것처럼 BEST 를 꾸민다: data.js 처음 값과 다른 목록·순서(서버가 어드민 값을 쓰는지 보려고), 3단은 스마트스토어와 겹치는 글 2개 + 안 겹치는 글 1개
const SS29 = JSON.parse(fs.readFileSync(path.join(DIR, '29.json'), 'utf8')).filter(x => x.s === 5 && x.t.length > 40);
const FIX = { blocks: { REVIEWS: [{ pid: 29, id: 'best****', text: SS29[7].t }, { pid: 30, id: 'soft****', text: '시험용 떡실신 BEST 구매평입니다. 폭신해서 좋아요.' },
  { pid: 29, id: 'test****', opt: '퀸 · 12cm', text: '시험용 3단 BEST 구매평입니다. 스마트스토어에는 없는 글이에요.' }, { pid: 29, id: 'pick****', text: SS29[2].t }] } };
const FIXED = fixSite(FIX);
global.window = { JAM_OVERRIDES: FIX }; await import(pathToUrl(path.join(ROOT, 'assets/js/data.js')));
function pathToUrl(p) { return 'file:///' + p.replace(/\\/g, '/'); }
const ids = window.JAM.PRODUCTS.map(p => String(p.id));
const ssOf = pid => JSON.parse(fs.readFileSync(path.join(DIR, `${pid}.json`), 'utf8'));
const norm = t => String(t || '').replace(/\s+/g, '').slice(0, 60);
const PICKS = pid => window.JAM.REVIEWS.filter(r => +r.pid === pid && r.text);
const expTotal = pid => { const p = PICKS(pid), seen = new Set(p.map(r => norm(r.text))); return p.length + ssOf(pid).filter(x => !seen.has(norm(x.t))).length; };

try {
  // 1) 데이터: 홈페이지 상품만, 칸은 정해진 것만, 전화·메일·주소 없음, 사진은 네이버 경로
  const KEYS = new Set(['n', 'i', 'd', 's', 't', 'p', 'm', 'b', 'h', 'r', 'k']);
  let all = 0;
  for (const pid of Object.keys(S.products)) {
    assert.ok(ids.includes(pid), `홈페이지에 없는 상품 ${pid}`);
    const list = ssOf(pid);
    assert.equal(list.length, S.products[pid].total);
    for (const x of list) {
      for (const k of Object.keys(x)) assert.ok(KEYS.has(k), `모르는 칸 ${k}`);
      assert.match(x.d, /^20\d\d-\d\d-\d\d$/); assert.ok(x.s === 4 || x.s === 5); assert.ok(x.t.length > 0);
      assert.ok(!/01[016789][-. ]?\d{3,4}[-. ]?\d{4}/.test(x.t + (x.r || '')), '전화번호'); assert.ok(!/[\w.]+@[\w.]+\.[a-z]{2,}/i.test(x.t), '메일');
      if (x.p) assert.ok(!/^https?:/.test(x.p) || /^https:\/\/[^/]*pstatic\.net\//.test(x.p), x.p);
      if (x.k) { const set = T.sets[T.products[pid]]; assert.ok(x.k.every(k => set.includes(k)), `${pid} 주제 ${x.k}`); }
    }
    const P = S.products[pid];
    assert.equal(P.photo, list.filter(x => x.p).length); assert.equal(P.month, list.filter(x => x.m).length);
    for (const [k, c] of P.topics) assert.equal(c, list.filter(x => (x.k || []).includes(k)).length, `${pid} ${k}`);
    all += list.length;
  }
  ok(`데이터 ${Object.keys(S.products).length}개 상품 ${all.toLocaleString('ko-KR')}건: 홈페이지 상품만·정해진 칸만·전화·메일 없음·요약 개수 일치`);

  // 2) API: 종류·주제·정렬·찾기·쪽 나누기, 잘못된 값
  const Q = (s, o) => query(new URLSearchParams(s), o);
  const a = Q('pid=30&f=photo&k=soft&n=5&page=3');
  assert.equal(a.status, 200); assert.equal(a.body.items.length, 5); assert.ok(a.body.items.every(x => x.p && x.k.includes('soft')));
  assert.equal(a.body.total, ssOf(30).filter(x => x.p && (x.k || []).includes('soft')).length);
  const nw = Q('pid=29&sort=new&n=30').body.items.map(x => x.d); assert.deepEqual(nw, [...nw].sort().reverse());
  const qq = Q('pid=29&q=%ED%80%B8'); assert.ok(qq.body.total > 0 && qq.body.items.every(x => x.t.includes('퀸')));
  assert.equal(Q('pid=29&n=999').body.n, 30); assert.equal(Q('pid=29&page=-3').body.page, 1);
  assert.equal(Q('pid=999').status, 404); assert.equal(Q('pid=36&k=cool').status, 400); assert.equal(Q('pid=36&f=zzz').body.total, expTotal(36));
  const last = Q(`pid=41&n=5&page=2`); assert.equal(last.body.items.length, expTotal(41) - 5);
  ok('API: 포토·주제 함께 거르기(개수 일치)·최신순·찾기·최대 30개·잘못된 쪽·없는 상품 404·그 상품에 없는 주제 400·마지막 쪽');

  // 3) 한 목록: 잠스쿨이 고른 BEST 가 맨 앞(어드민 순서 그대로), 스마트스토어에 같은 글이 있으면 한 번만
  const P29 = PICKS(29), m = Q('pid=29&n=30').body;
  assert.equal(P29.length, 3, '3단 BEST 구매평이 있어야 시험이 뜻이 있다'); assert.ok(FIXED.used() > 0, '고정 자료(fixed-site.mjs)를 읽지 않음');
  assert.deepEqual(m.items.slice(0, P29.length).map(x => x.t), P29.map(r => r.text));
  assert.ok(m.items.slice(0, P29.length).every(x => x.pk && x.b && x.s === 5));
  assert.equal(m.total, expTotal(29));
  assert.ok(m.total < P29.length + ssOf(29).length, '스마트스토어와 겹친 BEST 글은 한 번만');
  assert.equal(Q('pid=29&f=best').body.total, P29.length + ssOf(29).filter(x => x.b && !P29.some(r => norm(r.text) === norm(x.t))).length);
  assert.equal(one(29, `B29-1`).t, P29[0].text);
  ok(`3단 구매평 하나로: BEST ${P29.length}개 맨 앞 → 스마트스토어 ${ssOf(29).length.toLocaleString('ko-KR')}건, 겹친 글 빼고 ${m.total.toLocaleString('ko-KR')}건`);

  // 4) 정렬: 별점순(5 → 4)·포토리뷰순(사진 있는 글 먼저)·최신순(날짜 없는 BEST 는 뒤)
  const pages = Q('pid=29&n=30').body.pages;
  const st1 = Q('pid=29&sort=star&n=30').body.items, stL = Q(`pid=29&sort=star&n=30&page=${pages}`).body.items;
  assert.ok(st1.every(x => x.s === 5) && stL.every(x => x.s === 4));
  const ph1 = Q('pid=29&sort=photo&n=30').body.items, phL = Q(`pid=29&sort=photo&n=30&page=${pages}`).body.items;
  assert.ok(ph1.every(x => x.p) && phL.every(x => !x.p));
  const nwL = Q(`pid=29&sort=new&n=30&page=${pages}`).body.items; assert.ok(nwL.slice(-P29.length).every(x => x.pk));
  ok('정렬: 별점순·포토리뷰순·최신순(첫 쪽·마지막 쪽)');

  // 5) 숨긴 스마트스토어 글: 손님 화면에서 빠지고, 어드민은 '숨긴 글'로 본다
  const target = m.items.find(x => typeof x.n === 'number');
  const before = Q('pid=29').body.total;
  fs.writeFileSync(path.join(DIR, 'hidden.json'), JSON.stringify([String(target.n)]));
  assert.equal(Q('pid=29').body.total, before - 1);
  assert.ok(!Q('pid=29&n=30').body.items.some(x => x.n === target.n));
  const hv = Q('pid=29&vis=hidden', { admin: true }).body; assert.equal(hv.total, 1); assert.equal(hv.items[0].n, target.n); assert.equal(hv.items[0].hid, true);
  assert.equal(Q('pid=29&vis=all', { admin: true }).body.total, before);
  fs.writeFileSync(path.join(DIR, 'hidden.json'), '[]');
  assert.equal(Q('pid=29').body.total, before);
  ok('숨기기: 손님 목록·개수에서 빠짐, 어드민 숨긴 글 1건, 되돌리면 그대로');

  // 6) 손님 구매평(모듈): 홈페이지 구매 = 바로 게시·주문 상품마다 한 번, 다른 곳 구매 = 승인 대기, 이름 가림, 사진 JPEG 만
  const JPG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 0xff, 0xd9]).toString('base64');
  const ORD = { moid: 'JS20261119000000TEST01', token: 'tok1', buyerName: '홍길동', items: [{ id: 29, name: '3단 접이식 매트리스', opt: '퀸 · 12cm' }], can: true };
  const T10 = '두께도 딱 좋고 배송도 빨랐어요. 허리가 편해요';
  const r1 = SITE.add({ pid: 29, stars: 5, text: T10, photos: [JPG] }, ORD);
  assert.equal(r1.status, 'shown'); assert.equal(r1.name, '홍*동'); assert.equal(r1.opt, '퀸 · 12cm'); assert.equal(r1.verified, true);
  assert.ok(SITE.imgFile(r1.photos[0])); assert.equal(SITE.imgFile('../site.json'), null); assert.equal(SITE.imgFile('R1-1.jpg'), null);
  assert.throws(() => SITE.add({ pid: 29, stars: 5, text: T10 }, ORD), /이미/);
  assert.throws(() => SITE.add({ pid: 30, stars: 5, text: T10 }, ORD), /없는 상품/);
  const r2 = SITE.add({ pid: 29, stars: 4, text: '스마트스토어에서 샀는데 쿠션감이 좋아요', src: 'smartstore', name: '김민수' }, null);
  assert.equal(r2.status, 'pending'); assert.equal(r2.name, '김*수'); assert.equal(r2.verified, false);
  const bad = (d, re) => assert.throws(() => SITE.add({ pid: 29, stars: 5, text: T10, src: 'mall', name: '테스터', ...d }, null), re);
  bad({ text: '짧아요' }, /10자/); bad({ stars: 0 }, /별점/); bad({ src: 'site' }, /어디서/); bad({ name: 'a' }, /2자/);
  bad({ photos: ['data:image/png;base64,AAAA'] }, /JPG/); bad({ photos: ['data:image/jpeg;base64,' + Buffer.from('not a jpeg').toString('base64')] }, /형식/);
  assert.deepEqual(SITE.publicItems(29).map(x => x.n), [r1.id], '승인 대기 글은 손님 화면에 없다');
  const c1 = Q('pid=29&f=site').body; assert.equal(c1.total, 1); assert.equal(c1.site, 1); assert.equal(c1.items[0].v, 1); assert.equal(c1.items[0].o, '퀸 · 12cm');
  assert.ok(c1.items[0].ps[0].startsWith('/api/reviews/img/'));
  SITE.update(r2.id, { status: 'shown', reply: '고맙습니다!' }, { id: 'tester', name: '시험' });
  const c2 = Q('pid=29&f=site').body; assert.equal(c2.total, 2);
  const x2 = c2.items.find(x => x.n === r2.id); assert.equal(x2.src, '네이버 스마트스토어'); assert.equal(x2.rp, '고맙습니다!'); assert.equal(x2.v, undefined);
  const rr = Q('pid=29&n=30').body.items; assert.ok(rr.slice(0, P29.length).every(x => x.pk)); assert.ok(rr.slice(P29.length, P29.length + 2).every(x => x.w));
  assert.ok(Q('pid=29&sort=new&n=2').body.items.every(x => x.w), '최신순 맨 앞은 오늘 쓴 손님 구매평');
  SITE.update(r2.id, { status: 'hidden' }, { id: 'tester' }); assert.equal(Q('pid=29&f=site').body.total, 1);
  assert.deepEqual(SITE.counts(), { shown: 1, pending: 0, hidden: 1 });
  ok('손님 구매평: 구매 확인 = 바로 게시·한 번만·이름 가림·옵션, 다른 곳 = 승인 대기, 잘못된 값 6가지, 게시·답글·숨김이 목록에 바로 반영');

  // 7) HTTP: 구매 확인(주문번호+휴대폰 / 조회 주소) → 쓰기 → 목록·사진, 보내기 전 주문은 아직, 관리자 알림
  const notified = [];
  const orders = {
    JS20261119000000TEST02: { moid: 'JS20261119000000TEST02', token: 'tok2', tel: '01012345678', buyerName: '이영희', items: [{ id: 30, name: '토퍼', opt: '' }], can: true },
    JS20261119000000TEST03: { moid: 'JS20261119000000TEST03', token: 'tok3', tel: '01099998888', buyerName: '박철수', items: [{ id: 30, name: '토퍼', opt: '' }], can: false },
  };
  connect({ reviewOrder: ({ o, t, no, tel }) => { const x = orders[o || no]; return x && (o ? x.token === t : x.tel === tel) ? x : null; }, notifyReview: r => notified.push(r) });
  const srv = http.createServer(async (req, res) => { if (!(await handleReviews(req, res))) { res.writeHead(404); res.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = async (p, body) => { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  try {
    const v1 = await post('/api/reviews/verify', { no: 'JS20261119000000TEST02', tel: '01012345678' });
    assert.equal(v1.status, 200); assert.equal(v1.body.o, 'JS20261119000000TEST02'); assert.equal(v1.body.t, 'tok2'); assert.equal(v1.body.can, true);
    assert.deepEqual(v1.body.items, [{ pid: 30, name: '토퍼', opt: '', done: false }]);
    assert.equal((await post('/api/reviews/verify', { no: 'JS20261119000000TEST02', tel: '01000000000' })).status, 404);
    const w1 = await post('/api/reviews/write', { o: v1.body.o, t: v1.body.t, pid: 30, stars: 5, text: '포근하고 냄새도 없어요. 아이 방에 깔았어요', photos: [JPG, JPG] });
    assert.equal(w1.status, 200); assert.equal(w1.body.status, 'shown'); assert.equal(notified.length, 1); assert.equal(notified[0].pid, 30);
    assert.equal((await post('/api/reviews/write', { o: v1.body.o, t: v1.body.t, pid: 30, stars: 5, text: '두 번째로 쓰는 구매평입니다' })).status, 400);
    assert.equal((await post('/api/reviews/verify', { o: 'JS20261119000000TEST02', t: 'tok2' })).body.items[0].done, true);
    assert.equal((await post('/api/reviews/write', { o: v1.body.o, t: 'wrong', pid: 30, stars: 5, text: T10 })).status, 404);
    const w3 = await post('/api/reviews/write', { o: 'JS20261119000000TEST03', t: 'tok3', pid: 30, stars: 5, text: T10 });
    assert.equal(w3.status, 400); assert.match(w3.body.error, /보낸 뒤/);
    const w4 = await post('/api/reviews/write', { src: 'mall', name: '정다운', pid: 30, stars: 4, text: '공식몰에서 샀어요. 폭신해요' });
    assert.equal(w4.status, 200); assert.equal(w4.body.status, 'pending');
    const L = await (await fetch(`${base}/api/reviews?pid=30&f=site`)).json();
    assert.equal(L.total, 1); assert.equal(L.site, 1); assert.equal(L.items[0].ps.length, 2); assert.equal(L.items[0].i, '이*희');
    const img = await fetch(base + L.items[0].ps[0]); assert.equal(img.status, 200); assert.match(img.headers.get('content-type'), /image\/jpeg/);
    assert.equal((await fetch(`${base}/api/reviews/img/..%2F..%2Fsite.json`)).status, 404);
    assert.equal((await fetch(`${base}/api/reviews/write`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
  } finally { srv.close(); }
  ok('HTTP: 주문번호+휴대폰 확인·조회 주소 확인·쓰기(사진 2장)·두 번 못 씀·틀린 키 404·보내기 전 400·다른 곳 승인 대기·목록·사진·경로 막기·관리자 알림');

  // 8) 어드민에서 스마트스토어 글 바로 숨기기·답글(서버 볼륨 ss-admin.json) — 손님 목록·개수·어드민 숨긴 글에 바로 반영
  const ss30 = Q('pid=30&n=30').body.items.find(x => typeof x.n === 'number'), t30 = Q('pid=30').body.total, admin = { id: 'tester', name: '시험' };
  SITE.ssHide(ss30.n, true, admin);
  assert.equal(Q('pid=30').body.total, t30 - 1); assert.ok(!Q('pid=30&n=30').body.items.some(x => x.n === ss30.n));
  const hv30 = Q('pid=30&vis=hidden', { admin: true }).body; assert.equal(hv30.total, 1); assert.equal(hv30.items[0].hid, true);
  SITE.ssReply(ss30.n, '  불편을 드려 죄송합니다. 교환해 드렸습니다.  ', admin);
  SITE.ssHide(ss30.n, false, admin);
  const back = Q('pid=30&n=30').body.items.find(x => x.n === ss30.n);
  assert.equal(Q('pid=30').body.total, t30); assert.equal(back.rp, '불편을 드려 죄송합니다. 교환해 드렸습니다.');
  SITE.ssReply(ss30.n, '', admin); assert.equal(Q('pid=30&n=30').body.items.find(x => x.n === ss30.n).rp, undefined);
  assert.throws(() => SITE.ssHide('B29-1', true, admin), /번호/); assert.throws(() => SITE.ssReply('../x', 'a', admin), /번호/);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'reviews', 'ss-admin.json'), 'utf8'))).sort(), ['hidden', 'reply']);
  ok('스마트스토어 글: 바로 숨기기(목록·개수·어드민 숨긴 글)·다시 보이기·답글 달기/지우기·잘못된 번호 막기');

  // 9) 사진 주소: 네이버 동영상 구매평 썸네일(image.nmv)은 작은 사진을 w320 으로(f300_300 은 404), 일반 사진은 f300_300 그대로
  const ctx = { window: { WEBP: new Set() } }; ctx.globalThis = ctx.window; (await import('node:vm')).createContext(ctx);
  (await import('node:vm')).runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/render.js'), 'utf8').replace(/typeof window !== 'undefined' \? window : globalThis/, 'window'), ctx);
  const RP = ctx.window.RENDER.rvPhoto, NMV = 'https://phinf.pstatic.net/image.nmv/shopnbuyer_2025_12_31_694/aXs3penBB6_03.jpg';
  assert.equal(RP(NMV, 'f300_300'), NMV + '?type=w320'); assert.equal(RP(NMV, 'w640'), NMV + '?type=w640');
  assert.equal(RP('20250115_189/a.jpg', 'f300_300'), 'https://phinf.pstatic.net/checkout.phinf/20250115_189/a.jpg?type=f300_300');
  assert.equal(RP('/api/reviews/img/R1-1.jpg', 'f300_300'), '/api/reviews/img/R1-1.jpg');
  const card = ctx.window.RENDER.rvCard({ n: 123456, s: 5, t: '좋아요', p: NMV, rp: '고맙습니다' }, 'x');
  assert.match(card, /data-n="123456" data-rp="1"/); assert.match(card, /aXs3penBB6_03\.jpg\?type=w320/); assert.ok(!/f300_300/.test(card));
  ok('사진 주소: 동영상 썸네일 w320·큰 사진 w640·일반 f300_300·홈페이지 사진 그대로, 카드에 글번호·답글 표시');

  // 10) 엑셀 읽기: 공유 문자열(&#x..; · &amp; · 서식 나뉜 글 · 읽는 법 표시 rPh)·건너뛴 칸·빈 칸·건너뛴 행, 글자 칸(inlineStr)
  {
    const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const sst = `<sst xmlns="${NS}"><si><t>&#xc0c1;&#xd488;</t></si><si><r><t>A</t></r><r><t xml:space="preserve"> &amp; B</t></r><rPh><t>x</t></rPh></si><si><t/></si></sst>`;
    const sheet = `<worksheet xmlns="${NS}"><dimension ref="A1"/><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3"><v>12</v></c><c r="B3" s="1"/><c r="C3" t="inlineStr"><is><t>&lt;x&gt;</t></is></c><c r="D3" t="s"><v>2</v></c></row></sheetData></worksheet>`;
    const buf = zip([{ name: 'xl/workbook.xml', data: `<workbook xmlns="${NS}" xmlns:r="r"><sheets><sheet name="S" sheetId="1" r:id="rId7"/></sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: '<Relationships><Relationship Id="rId7" Type="ws" Target="worksheets/data.xml"/></Relationships>' },
      { name: 'xl/sharedStrings.xml', data: sst }, { name: 'xl/worksheets/data.xml', data: sheet }]);
    assert.deepEqual(readXlsx(buf), [['상품', '', 'A & B'], [], ['12', '', '<x>', '']]);
    assert.throws(() => readXlsx(Buffer.from('이건 엑셀이 아님')), /엑셀 파일이 아닙니다/);
  }
  // 스마트스토어 '리뷰 관리' 엑셀 → 구매평(import-ss.py 와 같은 규칙): 가림·사진 주소·한 달 사용·BEST·도움·같은 번호는 마지막·블라인드·없는 상품·빈 글, 주문번호 저장 안 함
  const HEAD = ['상품번호', '상품명', '리뷰구분', '구매자평점', '포토/영상', '리뷰상세내용', '리뷰도움수', '등록자', '리뷰등록일', '최종수정일', '리뷰글번호', '관련리뷰글번호', '관련리뷰상세내용', '전시상태', '답글여부', '답글등록일시', '베스트리뷰', '베스트리뷰선정일시', '이벤트번호', '혜택지급', '혜택지급일시', '유저정보 등록 항목', '상품주문번호', '풀필먼트사', '리뷰이동일'];
  const ZW = String.fromCharCode(0x200b), ORDER_NO = '2026102416187801';
  const R1 = { 상품번호: '7338124791', 상품명: '잠스쿨 3단', 리뷰구분: '한달사용', 구매자평점: '5', '포토/영상': 'https://phinf.pstatic.net/checkout.phinf/20261231_1/a.jpg', 리뷰상세내용: `단단해서 허리가${ZW} 편해요  010-1234-5678 로 연락 a@b.com https://x.y/z\r\n\r\n\r\n좋아요`,
    리뷰도움수: '3', 등록자: 'ab****', 리뷰등록일: '2026.12.31. 10:00:00', 리뷰글번호: '9000000001', 관련리뷰상세내용: '처음 글이에요', 전시상태: '정상', 베스트리뷰: 'Y', 상품주문번호: ORDER_NO };
  const R2 = { 상품번호: '4673873956', 상품명: '떡실신', 리뷰구분: '일반', 구매자평점: '4', '포토/영상': 'https://phinf.pstatic.net/image.nmv/shopnbuyer_2026/W9_03.jpg', 리뷰상세내용: '처음 내용', 등록자: 'cd****', 리뷰등록일: '2026.12.30. 09:00:00', 리뷰글번호: '9000000002', 전시상태: '정상', 베스트리뷰: 'N', 상품주문번호: ORDER_NO };
  const sheetOf = rows => xlsx('리뷰', [HEAD, ...rows.map(o => HEAD.map(h => o[h] ?? ''))]);
  const SSB = [R1, R2, { ...R2, 리뷰글번호: '9000000003', 전시상태: '블라인드' }, { ...R2, 상품번호: '9465234410', 상품명: '원통 경추 목베개커버', 리뷰글번호: '9000000004' }, { ...R2, 리뷰상세내용: ' ', 리뷰글번호: '9000000005' }, { ...R2, 리뷰상세내용: '나중 내용입니다' }];
  {
    const P = parseSs(sheetOf(SSB), topicsOf);
    assert.equal(P.rows, 5); assert.deepEqual(P.blind, ['9000000003']);
    assert.deepEqual(P.skipped, { '블라인드·숨김': 1, '홈페이지에 없는 상품 · 원통 경추 목베개커버': 1, '내용 없음': 1 });
    const [a, b] = P.recs;
    assert.equal(a.pid, 29); assert.deepEqual(a.rec, { n: 9000000001, i: 'ab****', d: '2026-12-31', s: 5, t: '단단해서 허리가 편해요 (전화번호 가림) 로 연락 (메일 가림)\n\n좋아요', p: '20261231_1/a.jpg', m: 1, b: 1, h: 3, r: '처음 글이에요', ...(topicsOf(29, a.rec.t).length ? { k: topicsOf(29, a.rec.t) } : {}) });
    assert.equal(b.pid, 30); assert.equal(b.rec.t, '나중 내용입니다', '같은 리뷰글번호는 마지막 것'); assert.equal(b.rec.p, 'https://phinf.pstatic.net/image.nmv/shopnbuyer_2026/W9_03.jpg'); assert.equal(b.rec.s, 4); assert.ok(!b.rec.m && !b.rec.b && !b.rec.r);
    assert.ok(!JSON.stringify(P).includes(ORDER_NO), '주문번호 저장 안 함');
    assert.throws(() => parseSs(xlsx('x', [['상품번호', '상품명'], ['1', '2']])), e => e instanceof SsError && /리뷰 관리.*없는 열/.test(e.message));
  }
  ok('엑셀 읽기(공유 문자열·서식 글·빈 칸·건너뛴 행)·스마트스토어 엑셀 → 구매평(가림·사진·한 달 사용·BEST·같은 번호·블라인드·없는 상품·빈 글·주문번호 안 남김·다른 엑셀 거절)');

  // 11) 어드민 '스마트스토어 구매평 올리기': 새 글 더함(목록·개수·추천순 자리·주제 숫자), 다시 올리면 그대로, 고친 글·블라인드·다시 보임·저장소 글 고침
  {
    const t29 = Q('pid=29').body.total, t30 = Q('pid=30').body.total, c29 = countsOf(29), u = { id: 'tester', name: '시험' };
    const r1 = ssUpload(sheetOf(SSB), { file: 'review_1.xlsx', user: u });
    assert.equal(r1.rows, 5); assert.equal(r1.added, 2); assert.equal(r1.same, 0); assert.equal(r1.blind, 0); assert.deepEqual(r1.products, { 29: 1, 30: 1 });
    assert.equal(r1.skipped['블라인드·숨김'], 1, '모르는 글의 블라인드는 뺀 것으로'); assert.equal(r1.from, '2026-12-30'); assert.equal(r1.to, '2026-12-31');
    assert.equal(Q('pid=29').body.total, t29 + 1); assert.equal(Q('pid=30').body.total, t30 + 1);
    const a = one(29, 9000000001); assert.equal(a.p, '20261231_1/a.jpg'); assert.equal(Q('pid=29&sort=new&n=1').body.items[0].n, 9000000001, '최신순 맨 앞');
    const ssPart = Q('pid=29&n=30&page=1').body.items.filter(x => typeof x.n === 'number');
    assert.ok(ssPart.every((x, i) => !i || recCmp(ssPart[i - 1], x) <= 0), '스마트스토어 글은 추천순(같은 점수 규칙)');
    const c29b = countsOf(29); assert.equal(c29b.photo, c29.photo + 1); assert.equal(c29b.month, c29.month + 1); assert.equal(c29b.best, c29.best + 1);
    for (const k of a.k || []) assert.equal(c29b.topics[k], (c29.topics[k] || 0) + 1);
    assert.deepEqual(Q('pid=29&c=1').body.counts, c29b); assert.equal(Q('pid=29').body.counts, undefined);
    const r2 = ssUpload(sheetOf(SSB), { file: 'review_1.xlsx', user: u }); assert.equal(r2.added, 0); assert.equal(r2.same, 2); assert.equal(Q('pid=29').body.total, t29 + 1);
    const r3 = ssUpload(sheetOf([{ ...R1, 리뷰상세내용: '손님이 고친 글입니다' }]), { file: 'review_2.xlsx', user: u }); assert.equal(r3.changed, 1); assert.equal(one(29, 9000000001).t, '손님이 고친 글입니다');
    const r4 = ssUpload(sheetOf([{ ...R2, 전시상태: '블라인드' }]), { file: 'b.xlsx', user: u }); assert.equal(r4.blind, 1); assert.equal(Q('pid=30').body.total, t30, '블라인드된 글은 숨김');
    assert.ok(!Q('pid=30&sort=new&n=5').body.items.some(x => x.n === 9000000002));
    const r5 = ssUpload(sheetOf([{ ...R2, 리뷰상세내용: '나중 내용입니다' }]), { file: 'c.xlsx', user: u }); assert.equal(r5.changed, 1); assert.equal(Q('pid=30').body.total, t30 + 1, '블라인드가 풀리면 다시 보임');
    // 저장소(빌드)에 있던 글이 스마트스토어에서 고쳐졌으면 새 내용으로 — 개수는 그대로
    const old = ssOf(36)[0], t36 = Q('pid=36').body.total;
    const r6 = ssUpload(sheetOf([{ ...R2, 상품번호: '5006392148', 리뷰글번호: String(old.n), 리뷰상세내용: '다리베개 고친 글', 리뷰등록일: old.d.replace(/-/g, '.') + '. 00:00:00' }]), { file: 'd.xlsx', user: u });
    assert.equal(r6.changed, 1); assert.equal(r6.added, 0); assert.equal(one(36, old.n).t, '다리베개 고친 글'); assert.equal(Q('pid=36').body.total, t36);
    const I = ssInfo(); assert.equal(I.uploads.length, 6); assert.equal(I.uploads[0].file, 'd.xlsx'); assert.equal(I.last, '2026-12-31'); assert.equal(I.names['29'], '3단 접이식 매트리스');
    assert.ok(!fs.readFileSync(path.join(process.env.DATA_DIR, 'reviews', 'ss-added.json'), 'utf8').includes(ORDER_NO), '볼륨에도 주문번호 없음');
    assert.throws(() => ssUpload(Buffer.from('PK'), { file: 'x.xlsx', user: u }), SsError);
  }
  ok('스마트스토어 구매평 올리기: 새 글 2건(목록·최신순·추천순·포토/한 달/BEST/주제 숫자), 다시 올리면 그대로, 고친 글, 블라인드 숨김·다시 보임, 저장소 글 고침, 올린 기록·마지막 날짜');

  // 12) 어드민 '구매평 직접 넣기': 넣기(이름·전화번호 가림, 사진, 한 달 사용, 구매처), 상품 페이지 목록·추천순 자리·숫자, 고치기(사진 바꾸기·남기기, 가린 이름 그대로),
  //     숨기기·답글·지우기(사진 파일도), 같은 내용의 스마트스토어 글이 있으면 그 글만, 잘못된 값 거절
  {
    const u = { id: 'tester', name: '시험' }, IMGD = path.join(process.env.DATA_DIR, 'reviews', 'img'), t39 = Q('pid=39').body.total, c39 = countsOf(39);
    const JPG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64'), JPG2 = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 9, 9]).toString('base64');
    const base = { pid: 39, stars: 5, day: '2026-11-15', name: '김잠스', src: 'smartstore', text: '전화로 받은 후기입니다. 양면이라 계절 따라 뒤집어 써요. 010-1234-5678', photos: [JPG], month: true };
    const find = id => { for (let p = 1; ; p++) { const b = Q(`pid=39&n=30&page=${p}`).body; const x = b.items.find(y => y.n === id); if (x || p >= b.pages) return x; } };
    const r = SITE.manualAdd(base, u);
    assert.equal(r.name, '김*스'); assert.ok(r.text.includes('(전화번호 가림)') && !r.text.includes('1234-5678')); assert.equal(r.status, 'shown'); assert.equal(r.photos.length, 1);
    assert.ok(fs.existsSync(path.join(IMGD, r.photos[0])));
    assert.equal(Q('pid=39').body.total, t39 + 1); assert.equal(Q('pid=39').body.site, 0, '홈페이지 손님 글로 세지 않음');
    const it = find(r.id);
    assert.deepEqual({ src: it.src, m: it.m, d: it.d, i: it.i, s: it.s, p: it.p, a: it.a, w: it.w }, { src: '네이버 스마트스토어', m: 1, d: '2026-11-15', i: '김*스', s: 5, p: `/api/reviews/img/${r.photos[0]}`, a: 1, w: undefined });
    assert.ok(!('by' in it) && !('at' in it), '손님 화면에 넣은 사람·때 없음');
    const all39 = []; for (let p = 1, b; (b = Q(`pid=39&n=30&page=${p}`).body) && b.items.length; p++) all39.push(...b.items);
    const rest = all39.filter(x => !x.pk && !x.w); assert.ok(rest.some(x => x.n === r.id)); assert.ok(rest.every((x, i) => !i || recCmp(rest[i - 1], x) <= 0), '직접 넣은 글도 추천순 자리에');
    const c = countsOf(39); assert.equal(c.photo, c39.photo + 1); assert.equal(c.month, c39.month + 1);
    // 고치기: 사진 두 장으로 바꿈(새 이름, 예전 파일 지움), 구매처 직접 적기, 한 달 사용 끔
    const r2 = SITE.manualUpdate(r.id, { ...base, edit: true, name: r.name, stars: 4, src: 'etc', srcText: '쿠팡', month: false, keep: [], photos: [JPG2, JPG] }, u);
    assert.equal(r2.name, '김*스', '가린 이름은 그대로'); assert.equal(r2.stars, 4); assert.equal(r2.srcText, '쿠팡'); assert.ok(!r2.month); assert.equal(r2.photos.length, 2); assert.ok(r2.changedAt);
    assert.ok(!r2.photos.includes(r.photos[0]), '새 사진은 새 이름'); assert.ok(!fs.existsSync(path.join(IMGD, r.photos[0])), '뺀 사진 파일은 지움');
    const it2 = find(r.id); assert.equal(it2.src, '쿠팡'); assert.ok(!it2.m); assert.equal(it2.ps.length, 2); assert.equal(it2.s, 4);
    const r3 = SITE.manualUpdate(r.id, { ...base, edit: true, name: r.name, src: 'none', keep: [r2.photos[1], 'R00000000000000AAAAAA-1.jpg'], photos: [] }, u);
    assert.deepEqual(r3.photos, [r2.photos[1]], '남길 사진만(모르는 이름은 무시)'); assert.ok(!fs.existsSync(path.join(IMGD, r2.photos[0]))); assert.equal(r3.srcText, undefined); assert.equal(find(r.id).src, undefined, '구매처 표시 안 함');
    assert.throws(() => SITE.manualUpdate(r.id, { ...base, edit: true, keep: r3.photos, photos: [JPG, JPG, JPG] }, u), /3장/);
    // 숨기기·답글
    SITE.manualUpdate(r.id, { status: 'hidden' }, u); assert.equal(Q('pid=39').body.total, t39); assert.equal(find(r.id), undefined);
    SITE.manualUpdate(r.id, { status: 'shown', reply: '고맙습니다' }, u); assert.equal(find(r.id).rp, '고맙습니다');
    SITE.manualUpdate(r.id, { reply: ' ' }, u); assert.equal(find(r.id).rp, undefined);
    assert.throws(() => SITE.manualUpdate(r.id, { status: 'pending' }, u), /상태/);
    // 같은 내용의 스마트스토어 글이 이미 있으면 상품 페이지에는 그 글만(어드민 표시용 manualDup)
    const ssx = ssOf(39).find(x => norm(x.t).length >= 10 && [...x.t].length < 1500 && !/[0-9]{3,}|@|www|http/.test(x.t));
    const rd = SITE.manualAdd({ ...base, text: ssx.t, photos: [] }, u);
    assert.equal(Q('pid=39').body.total, t39 + 1); assert.ok(manualDup(39, rd.id)); assert.ok(!manualDup(39, r.id));
    // 지우기(사진 파일도)
    SITE.manualDelete(rd.id); SITE.manualDelete(r.id); assert.equal(Q('pid=39').body.total, t39); assert.ok(!fs.existsSync(path.join(IMGD, r3.photos[0])));
    assert.throws(() => SITE.manualDelete(r.id), e => e.status === 404);
    // 잘못된 값
    for (const [bad, re] of [[{ day: '2099-01-01' }, /오늘보다 뒤/], [{ day: '2026-02-30' }, /날짜/], [{ src: 'etc', srcText: '' }, /구매처 이름/], [{ name: ' ' }, /작성자/], [{ src: 'toString' }, /구매처/],
      [{ photos: ['data:image/png;base64,AAAA'] }, /JPG/], [{ stars: 0 }, /별점/], [{ text: '좋' }, /내용/], [{ pid: 0 }, /상품/]]) assert.throws(() => SITE.manualAdd({ ...base, ...bad }, u), re);
    assert.equal(SITE.manualAll().length, 0);
  }
  ok('구매평 직접 넣기: 넣기(이름·전화번호 가림·사진·한 달 사용·구매처), 추천순 자리·숫자, 고치기(사진 바꾸기·남기기), 숨기기·답글·지우기, 같은 스마트스토어 글이면 빠짐, 잘못된 값 거절');
} finally { fs.rmSync(TMP, { recursive: true, force: true }); }

console.log(`\n구매평 시험 ${n}개 통과`);
