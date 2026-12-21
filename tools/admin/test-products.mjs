// 새 상품 등록 시험 — node tools/admin/test-products.mjs
//   products.mjs(화면 값 정리·검사·번호), data.js(site.json added → PRODUCTS, 숨김), 결제 서버 lineFor(새 상품 가격·숨긴 상품 거절)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cleanNew, nextId, shortOf, optsCopy, ProductError, NEW_FROM } from './products.mjs';
import { cleanOpts } from './options.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'assets/js/data.js'), 'utf8');
const jam = (ov, show) => { const ctx = { window: { WEBP: new Set(), JAM_OVERRIDES: ov || {}, ...(show ? { JAM_SHOW_HIDDEN: true } : {}) } }; ctx.globalThis = ctx.window; vm.createContext(ctx); vm.runInContext(SRC, ctx); return ctx.window.JAM; };
const plain = x => JSON.parse(JSON.stringify(x));   // vm 안 배열은 다른 realm 이라 deepEqual 전에 옮긴다
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('OK', n + '.', name); };
const bad = (fn, re) => assert.throws(fn, e => e instanceof ProductError && e.status === 400 && re.test(e.message), String(re));
const CATS = ['mattress', 'bedding'];
const BASE = jam(), BASE_IDS = BASE.PRODUCTS.map(p => p.id);

await ok('필수 칸만: 분류·상품명·판매가 → 짧은 이름(앞 「잠스쿨」 뺌)·요약·정가(=판매가) 자동, 빈 칸은 저장 안 함', () => {
  const p = cleanNew({ cat: 'bedding', name: '  잠스쿨 메모리폼 베개 ', price: '39000' }, { cats: CATS });
  assert.deepEqual(p, { cat: 'bedding', name: '잠스쿨 메모리폼 베개', short: '메모리폼 베개', summary: '메모리폼 베개', list: 39000, price: 39000, rating: 0, reviews: 0 });
  assert.equal(shortOf('잠스쿨'), '잠스쿨');
});
await ok('요약을 비우면 특징 앞 두 줄 · 특징은 줄 글도 받음 · 배지 중복 제거 · 숨김 · 원산지(비우면 안 씀)', () => {
  const p = cleanNew({ cat: 'mattress', name: '새 토퍼', price: 50000, list: 89000, points: '미끄럼 방지\n\n커버 분리 세탁\n국내 생산', badges: ['NEW', 'NEW', 'SALE'], hidden: true, key: ' 토퍼  접이식 ', store: 'https://smartstore.naver.com/healingq/products/1' }, { cats: CATS });
  assert.equal(p.summary, '미끄럼 방지 · 커버 분리 세탁');
  assert.deepEqual(p.points, ['미끄럼 방지', '커버 분리 세탁', '국내 생산']);
  assert.deepEqual(p.badges, ['NEW', 'SALE']);
  assert.equal(p.hidden, true); assert.equal(p.key, '토퍼 접이식'); assert.equal(p.list, 89000);
  assert.equal(cleanNew({ cat: 'bedding', name: 'x', price: 1, origin: ' 중국 ' }, { cats: CATS }).origin, '중국');
  assert.ok(!('origin' in cleanNew({ cat: 'bedding', name: 'x', price: 1, origin: '' }, { cats: CATS })), '원산지를 비우면 저장 안 함');
});
await ok('잘못된 값 거절: 분류·상품명·판매가·정가<판매가·스토어 주소·평점·특징 9줄', () => {
  bad(() => cleanNew({ name: 'x', price: 1 }, { cats: CATS }), /분류/);
  bad(() => cleanNew({ cat: 'sofa', name: 'x', price: 1 }, { cats: CATS }), /분류/);
  bad(() => cleanNew({ cat: 'bedding', name: '  ', price: 1 }, { cats: CATS }), /상품명/);
  bad(() => cleanNew({ cat: 'bedding', name: 'x' }, { cats: CATS }), /판매가/);
  bad(() => cleanNew({ cat: 'bedding', name: 'x', price: 10000, list: 9000 }, { cats: CATS }), /정가/);
  bad(() => cleanNew({ cat: 'bedding', name: 'x', price: 1, store: 'https://evil.example/' }, { cats: CATS }), /스마트스토어/);
  bad(() => cleanNew({ cat: 'bedding', name: 'x', price: 1, rating: 7 }, { cats: CATS }), /평점/);
  bad(() => cleanNew({ cat: 'bedding', name: 'x', price: 1, points: Array(9).fill('a') }, { cats: CATS }), /8줄/);
  bad(() => cleanNew({ cat: 'bedding', name: 'x'.repeat(81), price: 1 }, { cats: CATS }), /80자/);
});
await ok('옵션 가격표로 파는 상품(priceByOpts)은 판매가·정가를 받지 않음', () => {
  const p = cleanNew({ cat: 'mattress', name: '복사 매트리스', price: '', list: '' }, { cats: CATS, priceByOpts: true });
  assert.ok(!('price' in p) && !('list' in p));
});
await ok(`새 번호는 ${NEW_FROM}부터(옛 상품 번호와 안 겹침), 그다음은 가장 큰 번호 + 1`, () => {
  assert.equal(nextId(BASE_IDS), 101);
  assert.equal(nextId([...BASE_IDS, 101, 104]), 105);
});

const img = id => [`assets/img/products/${id}/up-2612211200000.jpg`];
const pillow = { id: 101, ...cleanNew({ cat: 'bedding', name: '잠스쿨 메모리폼 베개', price: 39000, list: 59000, points: ['목을 받쳐 줌'], badges: ['NEW'] }, { cats: CATS }), imgs: img(101), at: '2026-12-21' };
const ready = { id: 102, ...cleanNew({ cat: 'mattress', name: '준비 중 매트리스', price: 99000, hidden: true }, { cats: CATS }), imgs: img(102), at: '2026-12-21' };
await ok('data.js: added 상품이 PRODUCTS 끝에 같은 모양으로 붙음(카드·페이지가 쓰는 칸 모두)', () => {
  const J = jam({ added: [pillow] }), p = J.PRODUCTS.at(-1);
  assert.equal(J.PRODUCTS.length, BASE.PRODUCTS.length + 1);
  assert.equal(p.id, 101); assert.equal(p.cat, 'bedding'); assert.equal(p.short, '메모리폼 베개'); assert.equal(p.price, 39000); assert.equal(p.list, 59000);
  assert.equal(p.rating, 0); assert.equal(p.reviews, 0); assert.equal(p.key, ''); assert.deepEqual(plain(p.imgs), img(101)); assert.ok(p.added && !p.from && !J.OPT.of(p));
  for (const k of ['name', 'summary', 'store']) assert.equal(typeof p[k], 'string', k);
  for (const k of ['badges', 'points', 'imgs']) assert.ok(Array.isArray(p[k]), k);
  assert.ok(p.store.startsWith('https://smartstore.naver.com/'));
  assert.ok(!('origin' in p), '원산지를 안 적은 새 상품은 origin 없음(페이지에 원산지 안 보임)');
  assert.equal(jam({ added: [{ ...pillow, origin: '대한민국' }] }).PRODUCTS.at(-1).origin, '대한민국');
});
await ok('data.js: 숨긴 상품은 사이트에서 빠지고 어드민(JAM_SHOW_HIDDEN)에서만 보임 · 사진 없는·번호 겹치는 값은 무시', () => {
  const ov = { added: [pillow, ready, { id: 103, name: '사진 없음', price: 1 }, { ...pillow, id: 29, name: '겹침' }] };
  assert.deepEqual(plain(jam(ov).PRODUCTS.filter(p => p.added).map(p => p.id)), [101]);
  assert.deepEqual(plain(jam(ov, true).PRODUCTS.filter(p => p.added).map(p => [p.id, !!p.hidden])), [[101, false], [102, true]]);
  assert.equal(jam(ov).PRODUCTS.find(p => p.id === 29).name, BASE.PRODUCTS.find(p => p.id === 29).name);
  assert.equal(jam().PRODUCTS.length, BASE.PRODUCTS.length);
});
await ok('옵션 복사: 사진 번호(img)는 빼고 묶음·가격표는 그대로 → 새 상품 대표 가격·~부터', () => {
  const src = BASE.PRODUCTS.find(p => p.id === 29), c = optsCopy(src.opts);
  assert.ok(c.groups.every(g => g.values.every(v => !('img' in v))));
  assert.ok(src.opts.groups[2].values.some(v => 'img' in v), '원본은 그대로');
  const mat = { id: 101, ...cleanNew({ cat: 'mattress', name: '3단 복사', price: '' }, { cats: CATS, priceByOpts: true }), imgs: img(101) };
  const J = jam({ added: [mat], opts: { 101: cleanOpts(c, mat) } }), p = J.PRODUCTS.find(x => x.id === 101);
  assert.equal(p.price, src.price); assert.equal(p.from, true);
  assert.equal(J.OPT.parse(p, '101-12-SS-gray').price, J.OPT.parse(src, '29-12-SS-gray').price);
  assert.equal(optsCopy(null), null);
});
await ok('결제 서버 lineFor: 새 상품은 서버 가격으로, 숨긴 상품은 주문 거절', async () => {
  const PAY = await import('../pay/seedpay.mjs'), line = PAY._test.lineFor;
  const J = jam({ added: [pillow, ready] });
  const l = line(J, '101', 2);
  assert.equal(l.price, 39000); assert.equal(l.name, '잠스쿨 메모리폼 베개'); assert.equal(l.gname, '잠스쿨 메모리폼 베개'); assert.equal(l.img, img(101)[0]);
  assert.throws(() => line(J, '102', 1), /주문할 수 없는 상품/);
});
console.log(`\n새 상품 등록 시험 ${n}개 통과`);
