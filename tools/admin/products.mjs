// 어드민 '새 상품 등록'·새로 등록한 상품 고치기 — 화면에서 받은 값을 정리·검사한다(tools/admin/server.mjs 가 쓴다. 시험: test-products.mjs)
//   새 상품은 content/site.json 의 added 배열에 통째로 저장하고(data.js 가 PRODUCTS 끝에 붙인다), 번호는 101부터 —
//   옛 아임웹 상품 번호(29~44, tools/legacy-redirect.mjs)와 겹치지 않게.
export const NEW_FROM = 101;
export class ProductError extends Error { constructor(msg) { super(msg); this.status = 400; } }
const need = (ok, msg) => { if (!ok) throw new ProductError(msg); };
const one = s => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
const len = s => [...s].length;

// 다음 상품 번호: 지금 번호(처음부터 있던 상품 + 새로 등록한 상품)와 101 중 큰 것 + 1
export const nextId = ids => Math.max(NEW_FROM - 1, ...ids.map(Number).filter(n => n > 0)) + 1;

// 짧은 이름을 비우면 상품명에서 앞의 '잠스쿨'을 뺀 이름
export const shortOf = name => one(name).replace(/^잠스쿨\s*/, '') || one(name);

// f: 화면 값 { cat, name, short, summary, key, brand, origin, list, price, badges[], points[](또는 줄바꿈 글), store, rating, reviews, hidden }
// o: { cats: 분류 id 목록, priceByOpts: 옵션 조합 가격표로 가격을 정하는 상품이면 판매가·정가를 받지 않는다 }
// 돌려주는 값에 imgs 는 없다(사진은 서버가 따로 저장한다). 빈 글·false 인 칸은 빼서 site.json 을 짧게 둔다
export function cleanNew(f, o = {}) {
  f = f || {};
  const cats = o.cats || [];
  const cat = String(f.cat || '');
  need(cats.includes(cat), '분류(매트리스·침구 등)를 골라 주세요');
  const name = one(f.name);
  need(name, '상품명을 입력해 주세요');
  need(len(name) <= 80, '상품명은 80자 이내로 적어 주세요');
  const short = one(f.short) || shortOf(name);
  need(len(short) <= 40, '짧은 이름은 40자 이내로 적어 주세요');
  const points = (Array.isArray(f.points) ? f.points : String(f.points || '').split('\n')).map(one).filter(Boolean);
  need(points.length <= 8, '특징은 8줄까지 적을 수 있습니다');
  need(points.every(x => len(x) <= 80), '특징 한 줄은 80자 이내로 적어 주세요');
  // 한 줄 요약을 비우면 특징 앞 두 줄(그것도 없으면 짧은 이름) — 검색 설명·진열 비교표에 쓰인다
  const summary = one(f.summary) || points.slice(0, 2).join(' · ') || short;
  need(len(summary) <= 150, '한 줄 요약은 150자 이내로 적어 주세요');
  const key = one(f.key), brand = one(f.brand), store = one(f.store), origin = one(f.origin);
  need(len(key) <= 120, '검색어는 120자 이내로 적어 주세요');
  need(len(brand) <= 20, '브랜드는 20자 이내로 적어 주세요');
  need(len(origin) <= 30, '원산지는 30자 이내로 적어 주세요');
  need(!store || /^https:\/\/smartstore\.naver\.com\/[\w\-./?=&%]*$/.test(store), '스토어 링크는 스마트스토어 주소(https://smartstore.naver.com/…)만 넣을 수 있습니다');
  const badges = [...new Set((Array.isArray(f.badges) ? f.badges : []).map(one).filter(Boolean))];
  need(badges.length <= 4 && badges.every(b => len(b) <= 10), '배지는 4개까지, 10자 이내로');
  const rating = f.rating === '' || f.rating == null ? 0 : Math.round(+f.rating * 100) / 100;
  const reviews = f.reviews === '' || f.reviews == null ? 0 : Math.round(+f.reviews);
  need(rating >= 0 && rating <= 5, '평점은 0~5 사이 숫자로 넣어 주세요');
  need(reviews >= 0 && reviews < 1e7, '구매평 수를 숫자로 넣어 주세요');
  const out = { cat, name, short, summary, key, brand, origin, badges, points, store, rating, reviews };   // origin: 비우면 상품 페이지에 원산지를 쓰지 않는다(근거 없는 '대한민국' 표시 방지)
  if (!o.priceByOpts) {
    const price = Math.round(+f.price || 0), list = f.list === '' || f.list == null || +f.list === 0 ? price : Math.round(+f.list);
    need(price > 0, '판매가를 0보다 큰 숫자로 넣어 주세요');
    need(price < 1e8, '판매가를 확인해 주세요');
    need(list >= price, '정가는 판매가보다 같거나 커야 합니다(할인이 없으면 정가를 비워 두세요)');
    Object.assign(out, { list, price });
  }
  if (f.hidden === true || f.hidden === 'true' || f.hidden === 1) out.hidden = true;
  for (const k of Object.keys(out)) if (out[k] === '' || (Array.isArray(out[k]) && !out[k].length)) delete out[k];
  return out;
}

// 복사해 온 옵션: 사진 번호(img)는 다른 상품 사진을 가리키므로 뺀다
export const optsCopy = o => {
  if (!o || !Array.isArray(o.groups) || !o.groups.length) return null;
  const c = JSON.parse(JSON.stringify(o));
  for (const g of c.groups) for (const v of g.values || []) delete v.img;
  return c;
};
