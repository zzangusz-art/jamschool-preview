// 이전 공식몰(아임웹, jamschool.co.kr) 주소 → 새 공식 홈(jamschool.kr) 301 대응표
// serve.mjs 가 요청마다 가장 먼저 부른다. jamschool.co.kr·www.jamschool.co.kr 로 온 요청만 다루고, 나머지 호스트는 null.
// 옛 주소 모양(2026-12-14 사이트맵·메뉴에서 확인):
//   /15 떡실신 · /17 3단 접이식 · /18 엄마품 · /19 폭탄 양면 · /20 침구/건강용품 · /21 커뮤니티 · /22 잠스쿨스토리
//   /23·/24 사용후기 · /25 매트리스 · /26 이벤트 · /27 자주 묻는 질문 · /28 빈 페이지
//   상품: /shop_view/?idx=N, /shop_view/N, 메뉴 안 상품 /15/?idx=30 처럼 — N 은 새 홈 product-N.html 과 같은 번호
//   /shop_cart · /shop_mypage · /login · /site_join · /?mode=policy(이용약관)·privacy(개인정보처리방침)
// 모르는 주소는 홈으로 보낸다. utm_* 와 광고 클릭 값(gclid 등 — 아래 AD_KEEP)은 그대로 넘긴다.
// 단, 옛 아임웹 관리자(/admin, /admin/…)는 아임웹 기본 주소의 같은 화면으로 302(2026-12-15 사용자 요청 — adminTarget).
export const LEGACY_HOSTS = new Set(['jamschool.co.kr', 'www.jamschool.co.kr']);
export const TARGET = 'https://jamschool.kr';
export const PRODUCTS = new Set([29, 30, 36, 37, 38, 39, 40, 41, 43, 44]);

// 메뉴 번호 → 새 홈 주소
const MENU = {
  15: '/product-30.html', 17: '/product-29.html', 18: '/product-40.html', 19: '/product-39.html',
  20: '/shop.html?cat=bedding', 21: '/blog/', 22: '/#story', 23: '/#review', 24: '/#review',
  25: '/shop.html?cat=mattress', 26: '/', 27: '/#faq', 28: '/',
};
// 상품 목록이 있던 메뉴(여기서 ?idx=N 은 상품 번호). 21·23·24 의 idx 는 게시글 번호라 상품으로 보지 않는다
const SHOP_MENUS = new Set([15, 17, 18, 19, 20, 25]);
const MODE = { policy: '/terms.html', privacy: '/privacy.html', join: '/join.html', login: '/login.html', mypage: '/mypage.html' };

const product = n => PRODUCTS.has(n) ? `/product-${n}.html` : null;

export function legacyPath(url) {
  let u;
  try { u = new URL(url || '/', 'https://jamschool.co.kr'); } catch { return '/'; }
  const p = u.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
  const q = u.searchParams;
  const idx = parseInt(q.get('idx') || '', 10);
  const lower = p.toLowerCase();
  let m;

  if (p === '/') {
    if (product(idx)) return product(idx);
    const mode = (q.get('mode') || '').toLowerCase();
    return MODE[mode] || '/';
  }
  if ((m = /^\/shop_view(?:\/(\d+))?$/.exec(lower))) return product(m[1] ? +m[1] : idx) || '/shop.html';
  if ((m = /^\/(\d+)(?:\/(\d+))?$/.exec(lower))) {
    const menu = +m[1];
    if (SHOP_MENUS.has(menu) && product(m[2] ? +m[2] : idx)) return product(m[2] ? +m[2] : idx);
    return MENU[menu] || '/';
  }
  if (/^\/shop_cart/.test(lower)) return '/cart.html';
  if (/^\/shop_(mypage|order|payment)/.test(lower)) return '/mypage.html';
  if (/^\/(login|site_login)/.test(lower)) return '/login.html';
  if (/^\/(site_join|join)/.test(lower)) return '/join.html';
  if (lower === '/robots.txt' || lower === '/sitemap.xml' || lower === '/favicon.ico') return lower;
  return '/';
}

// utm_* 와 광고 클릭 값만 붙여 넘긴다(옛 쿼리 idx·mode·back_url 등은 버림). 대상에 이미 ?가 있으면 & 로 잇고, # 앞에 넣는다
//   광고 클릭 값(2026-12-17 구글 애즈 전환 추적 요청 — 지우면 그 광고의 구매 전환이 잡히지 않는다):
//   구글 gclid·gclsrc·gbraid·wbraid·gad_*·dclid, 메타 fbclid, 마이크로소프트 msclkid, 틱톡 ttclid, 네이버 검색광고 NaPm·n_media 등
const AD_KEEP = /^(utm_[a-z]+|gclid|gclsrc|gbraid|wbraid|gad_[a-z]+|dclid|fbclid|msclkid|ttclid|NaPm|n_(media|query|rank|ad_group|ad|keyword_id|keyword|campaign_type|contract|ad_group_type))$/i;
function withUtm(target, url) {
  let q;
  try { q = new URL(url || '/', 'https://jamschool.co.kr').searchParams; } catch { return target; }
  const keep = [...q].filter(([k]) => AD_KEEP.test(k));
  if (!keep.length) return target;
  const extra = new URLSearchParams(keep).toString();
  const [base, hash] = target.split('#');
  return base + (base.includes('?') ? '&' : '?') + extra + (hash !== undefined ? '#' + hash : '');
}

// 옛 아임웹 관리자 → 아임웹 기본 주소(jamschool.imweb.me)의 같은 경로·쿼리. 관리자가 아니면 null.
// 302 인 까닭: 관리자 화면은 검색 대상이 아니고, 아임웹을 해지하면 이 줄을 지워 홈으로 돌려야 해서 영구 이동으로 굳히지 않는다.
export const IMWEB_ADMIN = 'https://jamschool.imweb.me';
export function adminTarget(url) {
  let u;
  try { u = new URL(url || '/', 'https://jamschool.co.kr'); } catch { return null; }
  if (!/^\/admin(\/|$)/i.test(u.pathname)) return null;
  return IMWEB_ADMIN + '/admin' + u.pathname.slice(6) + u.search;
}
export function legacyAdmin(host, url) {
  if (!LEGACY_HOSTS.has(String(host || '').toLowerCase())) return null;
  return adminTarget(url);
}

export function legacyRedirect(host, url) {
  if (!LEGACY_HOSTS.has(String(host || '').toLowerCase())) return null;
  return TARGET + withUtm(legacyPath(url), url);
}

// Cloudflare Worker 로도 그대로 쓴다: 이 파일 전체를 Worker 코드에 붙여 넣고 jamschool.co.kr·www 에 연결.
// (Railway 요금제가 도메인 2개까지라 co.kr 을 서버에 붙일 수 없어서 — 2026-12-14. serve.mjs 쪽 처리는 나중에 붙일 때를 위해 둔다)
export default {
  async fetch(request) {
    const u = new URL(request.url);
    const admin = adminTarget(u.pathname + u.search);
    if (admin) return new Response(null, { status: 302, headers: { Location: admin, 'Cache-Control': 'no-store' } });
    const location = TARGET + withUtm(legacyPath(u.pathname + u.search), u.pathname + u.search);
    return new Response(null, { status: 301, headers: { Location: location, 'Cache-Control': 'public, max-age=86400' } });
  },
};
