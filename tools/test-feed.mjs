// 구글 쇼핑 상품 피드(feed/google.tsv) 시험 — 먼저 node build.mjs, 그다음 node tools/test-feed.mjs
// 피드가 상품 페이지(구조화 데이터)와 번호·가격·품절·색상이 같은지, 구글 규격(길이·형식·금지 문구·사진 크기)에 맞는지 본다
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://jamschool.kr/';
const lines = fs.readFileSync(path.join(ROOT, 'feed/google.tsv'), 'utf8').trimEnd().split('\n'), cols = lines[0].split('\t');
const rows = lines.slice(1).map(l => { const c = l.split('\t'); assert.equal(c.length, cols.length, '칸 수: ' + l.slice(0, 60)); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); });
// 상품 페이지 구조화 데이터의 판매 단위(옵션) 모두
const ld = new Map(), pages = fs.readdirSync(ROOT).filter(f => /^product-\d+\.html$/.test(f));
for (const f of pages) {
  const all = [], walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { all.push(o); Object.values(o).forEach(walk); } };
  for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) walk(JSON.parse(m[1]));
  const opts = all.filter(o => o['@type'] === 'Product' && o.offers && o.offers['@type'] === 'Offer');
  for (const v of opts) ld.set(v.sku, v);
}

test('옵션마다 한 줄, 번호 중복 없음, 광고 대행이 등록한 번호 형식 그대로', () => {
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
  for (const id of ['JAM-29-12-Q-gray', 'JAM-30-vd0gvv-v69hvw-v8xkff']) assert.ok(rows.some(r => r.id === id), id);
  assert.ok(rows.every(r => r.id.startsWith(r.item_group_id) && r.id.length <= 50));
  // 상품 페이지에 있는데 피드에 없는 것은 색상 사진이 없는 옵션뿐(build.mjs VARIANT_PHOTO 의 null)
  const miss = [...ld.keys()].filter(k => !rows.some(r => r.id === k));
  assert.ok(miss.every(k => ld.get(k).color === '핫핑크'), miss.join(', '));
});
test('가격·품절·사진·주소가 상품 페이지와 같음', () => {
  for (const r of rows) {
    const v = ld.get(r.id); assert.ok(v, r.id + ' 이 상품 페이지에 없음');
    assert.equal(+(r.sale_price || r.price).replace(' KRW', ''), v.offers.price, r.id);
    assert.equal(r.availability === 'in_stock', v.offers.availability.endsWith('InStock'), r.id);
    assert.equal(r.image_link, v.image); if (r.item_group_id) assert.equal(r.link, v.offers.url);
    if (r.color) assert.equal(r.color, v.color);
  }
});
test('구글 규격: 가격 형식·길이·금지 문구', () => {
  for (const r of rows) {
    assert.match(r.price, /^\d+ KRW$/); if (r.sale_price) { assert.match(r.sale_price, /^\d+ KRW$/); assert.ok(parseInt(r.sale_price) < parseInt(r.price), r.id); }
    assert.ok([...r.title].length <= 150 && r.size.length <= 100 && r.color.length <= 40, r.id);
    assert.doesNotMatch(r.title + r.description, /공식|무료|배송|할인|이벤트|특가|\||https?:/, r.id);
    assert.ok(r.condition === 'new' && r.identifier_exists === 'no' && r.brand);
  }
});
test('사진 파일이 있고 500픽셀 이상', () => {
  const size = f => { const b = fs.readFileSync(f); if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    for (let i = 2; i < b.length;) { const m = b[i + 1], n = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + n; } };
  for (const u of new Set(rows.map(r => r.image_link))) { const [w, h] = size(path.join(ROOT, decodeURI(u.slice(SITE.length)))); assert.ok(w >= 500 && h >= 500, `${u} ${w}×${h}`); }
});
