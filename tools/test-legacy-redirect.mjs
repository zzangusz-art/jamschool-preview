// 이전 공식몰 301 대응표 시험: node tools/test-legacy-redirect.mjs
// 서버까지 보려면: node tools/test-legacy-redirect.mjs --live http://localhost:8099 (serve.mjs 를 그 포트로 띄운 뒤)
import { legacyRedirect, legacyAdmin } from './legacy-redirect.mjs';

const T = 'https://jamschool.kr';
const cases = [
  ['jamschool.co.kr', '/', '/'],
  ['www.jamschool.co.kr', '/', '/'],
  ['JAMSCHOOL.CO.KR', '/17', '/product-29.html'],
  ['jamschool.co.kr', '/15', '/product-30.html'],
  ['jamschool.co.kr', '/15/', '/product-30.html'],
  ['jamschool.co.kr', '/18', '/product-40.html'],
  ['jamschool.co.kr', '/19', '/product-39.html'],
  ['jamschool.co.kr', '/20', '/shop.html?cat=bedding'],
  ['jamschool.co.kr', '/25', '/shop.html?cat=mattress'],
  ['jamschool.co.kr', '/21', '/blog/'],
  ['jamschool.co.kr', '/22', '/#story'],
  ['jamschool.co.kr', '/23', '/#review'],
  ['jamschool.co.kr', '/23/?idx=30', '/#review'],            // 게시글 번호는 상품으로 보지 않음
  ['jamschool.co.kr', '/24', '/#review'],
  ['jamschool.co.kr', '/26', '/'],
  ['jamschool.co.kr', '/27', '/#faq'],
  ['jamschool.co.kr', '/99', '/'],
  ['jamschool.co.kr', '/shop_view/?idx=44', '/product-44.html'],
  ['jamschool.co.kr', '/shop_view/30', '/product-30.html'],
  ['jamschool.co.kr', '/shop_view/?idx=999', '/shop.html'],
  ['jamschool.co.kr', '/shop_view', '/shop.html'],
  ['jamschool.co.kr', '/17/?idx=29', '/product-29.html'],
  ['jamschool.co.kr', '/20/?idx=36', '/product-36.html'],
  ['jamschool.co.kr', '/19/?idx=39&bmode=view', '/product-39.html'],
  ['jamschool.co.kr', '/?idx=41', '/product-41.html'],
  ['jamschool.co.kr', '/?mode=policy', '/terms.html'],
  ['jamschool.co.kr', '/?mode=privacy', '/privacy.html'],
  ['jamschool.co.kr', '/shop_cart', '/cart.html'],
  ['jamschool.co.kr', '/shop_mypage/?m2=coupon_list', '/mypage.html'],
  ['jamschool.co.kr', '/shop_payment/?order_code=1', '/mypage.html'],
  ['jamschool.co.kr', '/login?back_url=Lw%3D%3D', '/login.html'],
  ['jamschool.co.kr', '/site_join_agree', '/join.html'],
  ['jamschool.co.kr', '/robots.txt', '/robots.txt'],
  ['jamschool.co.kr', '/sitemap.xml', '/sitemap.xml'],
  ['jamschool.co.kr', '/logout.cm?back_url=Lw%3D%3D', '/'],
  ['jamschool.co.kr', '/17?utm_source=naver&utm_medium=cpc&n_q=x', '/product-29.html?utm_source=naver&utm_medium=cpc'],
  ['jamschool.co.kr', '/20?utm_source=insta', '/shop.html?cat=bedding&utm_source=insta'],
  ['jamschool.co.kr', '/27?utm_campaign=a', '/?utm_campaign=a#faq'],
  // 광고 클릭 값(구글 gclid·gbraid·gad_source, 네이버 NaPm·n_media)은 넘기고 옛 쿼리는 버린다(2026-12-17)
  ['jamschool.co.kr', '/shop_view/?idx=29&gclid=Cj0KCQ_test-1&gad_source=1', '/product-29.html?gclid=Cj0KCQ_test-1&gad_source=1'],
  ['www.jamschool.co.kr', '/?gbraid=0AAA_x&wbraid=Cl_y&mode=privacy', '/privacy.html?gbraid=0AAA_x&wbraid=Cl_y'],
  ['jamschool.co.kr', '/17?NaPm=ct%3Dabc&n_media=27758&n_q=x', '/product-29.html?NaPm=ct%3Dabc&n_media=27758'],
  ['jamschool.co.kr', '//%zz', '/'],
];

let bad = 0;
for (const [h, u, want] of cases) {
  const got = legacyRedirect(h, u);
  if (got !== T + want) { bad++; console.log(`✗ ${h}${u} → ${got} (기대 ${T + want})`); }
}
for (const h of ['jamschool.kr', 'www.jamschool.kr', 'localhost', '', 'evil.co.kr']) {
  if (legacyRedirect(h, '/17') !== null) { bad++; console.log(`✗ ${h} 는 그대로 둬야 함`); }
}
console.log(`대응표 ${cases.length + 5}개 중 ${cases.length + 5 - bad}개 통과`);

// 옛 아임웹 관리자 → 아임웹 기본 주소 302
const A = 'https://jamschool.imweb.me';
const admins = [
  ['jamschool.co.kr', '/admin', A + '/admin'],
  ['www.jamschool.co.kr', '/admin/', A + '/admin/'],
  ['jamschool.co.kr', '/ADMIN', A + '/admin'],
  ['jamschool.co.kr', '/admin/shopping/order?type=all&page=2', A + '/admin/shopping/order?type=all&page=2'],
  ['jamschool.co.kr', '/admin?back_url=Lw%3D%3D', A + '/admin?back_url=Lw%3D%3D'],
  ['jamschool.co.kr', '/administrator', null],
  ['jamschool.co.kr', '/adminx/1', null],
  ['jamschool.co.kr', '/17', null],
  ['jamschool.kr', '/admin', null],
  ['localhost', '/admin', null],
];
let abad = 0;
for (const [h, u, want] of admins) {
  const got = legacyAdmin(h, u);
  if (got !== want) { abad++; console.log(`✗ 관리자 ${h}${u} → ${got} (기대 ${want})`); }
}
console.log(`관리자 이동 ${admins.length}개 중 ${admins.length - abad}개 통과`);
bad += abad;

// Cloudflare Worker(같은 파일의 export default) — 요청 주소 그대로 넣어 Location·상태 확인
const worker = (await import('./legacy-redirect.mjs')).default;
let wbad = 0;
for (const [h, u, want] of cases) {
  if (u.startsWith('//')) continue;   // 브라우저가 보내지 않는 모양
  const r = await worker.fetch(new Request(`https://${h.toLowerCase()}${u}`, { method: 'GET' }));
  if (r.status !== 301 || r.headers.get('location') !== T + want) { wbad++; console.log(`✗ Worker ${h}${u} → ${r.status} ${r.headers.get('location')}`); }
}
for (const [h, u, want] of admins) {
  if (!want) continue;
  const r = await worker.fetch(new Request(`https://${h}${u}`, { method: 'GET' }));
  if (r.status !== 302 || r.headers.get('location') !== want) { wbad++; console.log(`✗ Worker 관리자 ${h}${u} → ${r.status} ${r.headers.get('location')}`); }
}
const rh = await worker.fetch(new Request('https://www.jamschool.co.kr/shop_view/?idx=40', { method: 'HEAD' }));
if (rh.status !== 301 || rh.headers.get('location') !== T + '/product-40.html') { wbad++; console.log('✗ Worker HEAD'); }
console.log(`Worker 시험 ${wbad ? wbad + '개 실패' : '통과'}`);
bad += wbad;

// 배포된 Worker·실제 co.kr 확인: --remote https://jamschool-co-kr-redirect.jamsale33.workers.dev 또는 --remote https://jamschool.co.kr
const ri = process.argv.indexOf('--remote');
if (ri > 0) {
  const base = (process.argv[ri + 1] || 'https://jamschool.co.kr').replace(/\/$/, '');
  let rbad = 0;
  for (const [h, u, want] of cases) {
    if (u.startsWith('//')) continue;
    const r = await fetch(base + u, { redirect: 'manual' });
    if (r.status !== 301 || r.headers.get('location') !== T + want) { rbad++; console.log(`✗ 원격 ${u} → ${r.status} ${r.headers.get('location')}`); }
  }
  for (const [, u, want] of admins.filter(a => a[1] !== '/ADMIN' && a[2])) {
    const r = await fetch(base + u, { redirect: 'manual' });
    if (r.status !== 302 || r.headers.get('location') !== want) { rbad++; console.log(`✗ 원격 관리자 ${u} → ${r.status} ${r.headers.get('location')}`); }
  }
  console.log(`원격 시험(${base}) ${rbad ? rbad + '개 실패' : '통과'}`);
  bad += rbad;
}

const i = process.argv.indexOf('--live');
if (i > 0) {
  const base = process.argv[i + 1] || 'http://localhost:8099';
  const http = await import('node:http');
  const get = (host, p) => new Promise((ok, no) => http.get(base + p, { headers: { Host: host } }, r => { r.resume(); ok([r.statusCode, r.headers.location]); }).on('error', no));
  for (const [h, u, want] of cases.slice(0, 8)) {
    const [s, loc] = await get(h, u);
    if (s !== 301 || loc !== T + want) { bad++; console.log(`✗ 서버 ${h}${u} → ${s} ${loc}`); }
  }
  const [s1] = await get('localhost', '/product-29.html');
  if (s1 !== 200) { bad++; console.log(`✗ 서버 localhost 상품 페이지 ${s1}`); }
  const [s2, l2] = await get('jamschool.co.kr', '/admin');
  if (s2 !== 302 || l2 !== A + '/admin') { bad++; console.log(`✗ 서버 co.kr /admin → ${s2} ${l2}`); }
  const [s3] = await get('localhost', '/admin');
  if (s3 === 302) { bad++; console.log('✗ 서버 새 홈 /admin 이 아임웹으로 가면 안 됨'); }
  console.log(`서버 시험 끝(${base})`);
}
process.exit(bad ? 1 : 0);
