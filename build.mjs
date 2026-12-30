// 잠스쿨 공식홈 정적 빌드: src/*.tpl.html + assets/js/data.js → index.html, product-<id>.html, shop·cart·checkout·order-complete, blog/, sitemap.xml, llms.txt
// 실행: node build.mjs   (데이터 수정은 assets/js/data.js 한 곳에서)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadPosts } from './tools/blog/lib.mjs';
import { applyEdits, stripEditAttrs } from './tools/admin/edits.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// 공식 홈 주소(정식 주소·사이트맵·구조화 데이터 기준). 회원가입·로그인·주문·구매평 모두 이 홈페이지에서 한다(예전 법인 공식몰 jamschool.co.kr 연결은 2026-11-20 정리)
const SITE = 'https://jamschool.kr/';
// 템플릿(src/**/*.html)은 읽을 때 어드민에서 고친 문구·사진(content/site.json text·img)을 덮어쓴다(tools/admin/edits.mjs)
let EDITS = {};
const rd = p => { const s = fs.readFileSync(path.join(ROOT, p), 'utf8'); return /^src\/.*\.html$/.test(p) ? applyEdits(s, EDITS) : s; };

// 소유확인·추적 코드(src/site-tags.json, 비어 있는 항목은 넣지 않음): 모든 .html 의 <head> 첫머리, <body> 바로 뒤(GTM noscript), </body> 앞
const TAGS = JSON.parse(rd('src/site-tags.json'));
const tag = k => (typeof TAGS[k] === 'string' && /^[\w-]+$/.test(TAGS[k].trim()) ? TAGS[k].trim() : '');
// Google 태그(gtag.js)는 페이지마다 한 번만 부르고 GA4·구글 애즈 계정을 config 로 붙인다(2026-12-17 구글 애즈 전환 추적 요청: <head> 위쪽, 중복 없이).
//   불러오는 주소는 첫 구글 애즈 계정(요청 코드와 같게), 구글 애즈 config 는 운영 주소(jamschool.kr)에서만 — 구매 전환은 아래 AD_JS 의 jamAd('purchase')
const ADS = [[tag('googleAds'), tag('googleAdsPurchaseLabel')], [tag('googleAdsOld'), tag('googleAdsOldPurchaseLabel')]].filter(a => /^AW-\d+$/.test(a[0]));
const GTAG_SRC = (ADS[0] || [])[0] || tag('ga4');
const HEAD_TAGS = [
  tag('naverSiteVerification') && `<meta name="naver-site-verification" content="${tag('naverSiteVerification')}">`,
  tag('googleSiteVerification') && `<meta name="google-site-verification" content="${tag('googleSiteVerification')}">`,
  tag('googleMerchantVerification') && tag('googleMerchantVerification') !== tag('googleSiteVerification') && `<meta name="google-site-verification" content="${tag('googleMerchantVerification')}">`, // 구글 머천트센터 사이트 인증
  tag('bingSiteVerification') && `<meta name="msvalidate.01" content="${tag('bingSiteVerification')}">`,
  GTAG_SRC && `<script async src="https://www.googletagmanager.com/gtag/js?id=${GTAG_SRC}"></script>\n<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${tag('ga4') ? `gtag('config','${tag('ga4')}');` : ''}${ADS.length ? `if(/(^|\\.)jamschool\\.kr$/.test(location.hostname)){${ADS.map(a => `gtag('config','${a[0]}');`).join('')}}` : ''}</script>`,
  tag('gtm') && `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${tag('gtm')}');</script>`,
].filter(Boolean).join('\n');
const BODY_OPEN = tag('gtm') ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${tag('gtm')}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>` : '';
// 주요 클릭(스마트스토어·N Pay, 구매하기, 장바구니, 전화, 카카오, 공식몰 이동): 항상 사이트 자체 집계(/api/t → 어드민 유입·주문),
// GTM·GA4 가 있으면 dataLayer·GA4 이벤트로도. GitHub Pages 미리보기엔 서버가 없어 보내지 않는다
// 들어온 곳 기억(결제 유입 경로, 2026-11-26): 이 브라우저에만(localStorage jam_src, 서버로는 주문서가 결제를 시작할 때만 보냄 — tools/admin/stats.mjs orderSource)
//   first = 처음 들어온 곳(90일) · last = 마지막으로 바깥(검색·SNS·광고·다른 사이트)에서 들어온 곳(30일, 그 사이 직접 방문은 덮지 않음) · sess = 이번 방문 첫 페이지 · n = 방문 횟수
//   주문서·주문 완료 페이지와 결제창·카드사 페이지에서 돌아온 것은 세지 않는다
const SRC_JS = `try{var P=location.pathname;if(!/checkout|order-complete/.test(P)){var R=document.referrer||'',X=false,H=location.hostname.replace(/^www\\./,'');try{var RH=new URL(R).hostname;X=RH.replace(/^(www|m)\\./,'')!==H&&!/seedpay|nicepay|inicis|kcp\\.|ksnet|kakaopay|pay\\.naver|nid\\.naver|payment|ansimclick|vpay|mpi\\.|acs\\./i.test(RH)}catch(x){}
var Q=location.search||'',T=/[?&](utm_|gclid|gbraid|wbraid|fbclid|NaPm|n_media|n_query|ttclid)/i.test(Q),N=!sessionStorage.getItem('jam_s');sessionStorage.setItem('jam_s','1');
if(N||X||T){var S={};try{S=JSON.parse(localStorage.getItem('jam_src')||'{}')||{}}catch(x){}var now=Date.now(),old=function(t,d){return!t||!(now-t.at<d*864e5)},E={ref:X?R.slice(0,300):'',q:Q.slice(0,300),land:P.slice(0,120),at:now};
if(old(S.first,90))S.first=E;if(X||T||old(S.last,30))S.last=E;S.sess=E;if(N)S.n=(S.n||0)+1;localStorage.setItem('jam_src',JSON.stringify(S))}}}catch(x){}`;
// 인용 표시 알림(2026-12-28): 이전 주소도 꼬리표도 없는데 주소 끝에 인용한 문장 표시(#:~:text=)가 있으면 '있음'만 /api/t 로(문장은 안 보냄).
//   브라우저가 location.hash 에서는 이 표시를 지우므로 performance 의 처음 연 주소에서 본다. 세는 규칙은 tools/admin/stats.mjs(Gemini 추정)
const CITE_JS = `try{if(own&&navigator.sendBeacon&&!document.referrer&&!/[?&](utm_|gclid|gbraid|wbraid|fbclid|NaPm|n_media|n_query|ttclid)/i.test(location.search)){var nv=performance.getEntriesByType('navigation')[0];
if(nv&&nv.type==='navigate'&&nv.name.indexOf(':~:text=')>0)navigator.sendBeacon('/api/t',new Blob([JSON.stringify({e:'ai_cite'})],{type:'application/json'}))}}catch(x){}`;
const TRACK_JS = `<script>(function(){var w=window,own=!/github\\.io$/.test(location.hostname);w.dataLayer=w.dataLayer||[];var pid=(location.pathname.match(/product-(\\d+)/)||[])[1];
function send(n,p){w.dataLayer.push(Object.assign({event:'jam_'+n},p));if(typeof w.gtag==='function')w.gtag('event','jam_'+n,p);if(own&&navigator.sendBeacon)try{navigator.sendBeacon('/api/t',new Blob([JSON.stringify({e:n,id:pid})],{type:'application/json'}))}catch(x){}}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a,button');if(!a)return;var h=a.getAttribute('href')||'',id=a.id||'',t=(a.textContent||'').replace(/\\s+/g,' ').trim().slice(0,40);
if(/smartstore\\.naver\\.com/.test(h))send('store_click',{link_url:h,label:t});else if(/^tel:/.test(h))send('call_click',{link_url:h});
else if(/kakao/.test(h))send('kakao_click',{link_url:h});else if(/jamschool\\.co\\.kr/.test(h))send('mall_click',{link_url:h,label:t});
else if(/^(pd-buy|pd-npay|pd-kpay|bb-buy|sh-buy)$/.test(id))send('buy_click',{label:t});else if(id==='sh-cart')send('cart_click',{label:t});
else if(a.closest('.post-midcta'))send('blog_mid_click',{link_url:h});else if(a.closest('.post-cta'))send('blog_end_click',{link_url:h});},true);
${CITE_JS}
${SRC_JS}})();</script>`;
// 광고 픽셀(메타·카카오·구글 광고 전환·네이버 전환): 운영 주소(jamschool.kr)에서만 켠다. 페이지 보기는 자동, 상품 보기·장바구니·주문서·구매는 window.jamAd(종류, 값)로
//   종류: view(상품 상세) · cart(장바구니 담기, ui.js) · checkout(주문서 제출, checkout.js) · purchase(결제 완료, complete.js — 주문번호당 한 번)
//   구글 애즈 구매 전환: 라벨이 있는 계정마다 conversion(값 = 실제 결제 금액, transaction_id = 주문번호). 향상된 전환용 주문자 이메일·휴대폰은
//   서버가 결제 직후 잠깐만 SHA-256 으로 바꿔 준 값(o.ec, tools/pay/seedpay.mjs publicView)을 user_data 로 먼저 넣는다 — 원래 값은 브라우저로 오지 않는다
const AD = { meta: tag('metaPixel'), kakao: tag('kakaoPixel'), ads: ADS.filter(a => a[1]) };
const AD_JS = (AD.meta || AD.kakao || AD.ads.length || tag('naverAnalytics')) ? `<script>(function(){var w=window,d=document;if(!/(^|\\.)jamschool\\.kr$/.test(location.hostname))return;
var M='${AD.meta}',K='${AD.kakao}',GA=${JSON.stringify(AD.ads)},kq=[];
if(M){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(w,d,'script','https://connect.facebook.net/en_US/fbevents.js');w.fbq('init',M);w.fbq('track','PageView');}
if(K){var ks=d.createElement('script');ks.async=true;ks.src='https://t1.daumcdn.net/kas/static/kp.js';ks.onload=function(){try{w.kakaoPixel(K).pageView();kq.splice(0).forEach(function(f){f()})}catch(e){}};d.head.appendChild(ks);}
w.jamAd=function(ev,o){o=o||{};var v=Math.round(Number(o.value)||0),id=o.id!=null?String(o.id):'';
try{if(w.fbq){if(ev==='view')w.fbq('track','ViewContent',{content_ids:[id],content_type:'product'});else if(ev==='cart')w.fbq('track','AddToCart',{content_ids:[id],content_type:'product',value:v,currency:'KRW'});else if(ev==='checkout')w.fbq('track','InitiateCheckout',{value:v,currency:'KRW'});else if(ev==='purchase')w.fbq('track','Purchase',{value:v,currency:'KRW'},{eventID:String(o.order||'')});}}catch(e){}
if(K){var kf=function(){var p=w.kakaoPixel(K);if(ev==='view')p.viewContent({id:id});else if(ev==='cart')p.addToCart({id:id});else if(ev==='checkout')p.viewCart();else if(ev==='purchase')p.purchase({total_price:String(v),currency:'KRW'});};try{w.kakaoPixel?kf():kq.push(kf)}catch(e){}}
if(ev==='purchase'){try{if(typeof w.gtag==='function'){var ec=o.ec||{},ud={};if(/^[0-9a-f]{64}$/.test(ec.em||''))ud.sha256_email_address=ec.em;if(/^[0-9a-f]{64}$/.test(ec.ph||''))ud.sha256_phone_number=ec.ph;if(GA.length&&(ud.sha256_email_address||ud.sha256_phone_number))w.gtag('set','user_data',ud);GA.forEach(function(a){w.gtag('event','conversion',{send_to:a[0]+'/'+a[1],value:v,currency:'KRW',transaction_id:String(o.order||'')})});w.gtag('event','purchase',{transaction_id:String(o.order||''),value:v,currency:'KRW'});}}catch(e){}
try{if(w.wcs&&w.wcs_do){var _nasa={};_nasa['cnv']=w.wcs.cnv('1',String(v));w.wcs_do(_nasa);}}catch(e){}}};
var pid=(location.pathname.match(/product-(\\d+)/)||[])[1];if(pid)w.jamAd('view',{id:pid});})();</script>` : '';
const BODY_END = [
  TRACK_JS,
  tag('naverAnalytics') && `<script src="https://wcs.naver.net/wcslog.js"></script>\n<script>if(!wcs_add) var wcs_add = {};wcs_add["wa"] = "${tag('naverAnalytics')}";if(window.wcs) { wcs_do(); }</script>`,
  AD_JS,
].filter(Boolean).join('\n');
// 어드민 값이 있으면 data.js 바로 앞에 넣는다(OVERRIDES 는 아래에서 읽고, 이 함수는 페이지를 쓸 때 불린다)
//   페이지 스크립트가 쓰는 것만 넣는다(상품·3단 옵션 가격, 브라우저가 쓰는 목록). 페이지 문구(text)·사진(img)·제공고시(notice)는 빌드에서 이미 반영됨
const CLIENT_BLOCKS = ['TESTS', 'USES', 'REVIEWS', 'PHOTOS', 'CS', 'POPUPS', 'EVENTS'];
const clientOv = () => {
  const b = Object.fromEntries(CLIENT_BLOCKS.filter(k => (OVERRIDES.blocks || {})[k] != null).map(k => [k, OVERRIDES.blocks[k]]));
  const added = (Array.isArray(OVERRIDES.added) ? OVERRIDES.added : []).filter(a => a && !a.hidden);   // 어드민에서 새로 등록한 상품(숨긴 것은 빼고)
  return { products: OVERRIDES.products || {}, options29: OVERRIDES.options29 || {}, ...(OVERRIDES.opts ? { opts: OVERRIDES.opts } : {}), ...(added.length ? { added } : {}), ...(Object.keys(b).length ? { blocks: b } : {}) };
};
const ovTag = () => { const o = clientOv(); return Object.values(o).some(v => v && typeof v === 'object' && Object.keys(v).length)
  ? `<script>window.JAM_OVERRIDES=${JSON.stringify(o).replace(/</g, '\\u003c')}</script>\n` : ''; };
const withTags = s => {
  const ov = ovTag();
  if (ov) s = s.replace(/<script src="[^"]*assets\/js\/data\.js"><\/script>/, m => ov + m);
  if (HEAD_TAGS) s = s.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${HEAD_TAGS}`);
  // 공유 미리보기 주소(og:url)는 정식 주소(canonical)와 같게
  const canon = (s.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  if (canon && !/property="og:url"/.test(s)) s = s.replace(/(<meta property="og:type"[^>]*>)/, `$1\n<meta property="og:url" content="${canon}">`);
  if (BODY_OPEN) s = s.replace(/<body[^>]*>/, m => `${m}\n${BODY_OPEN}`);
  if (BODY_END) s = s.replace(/<\/body>(?![\s\S]*<\/body>)/, `${BODY_END}\n</body>`);
  // CSS·JS 주소에 파일 내용 버전(?v=)을 붙인다 → 배포하면 바뀐 파일만 브라우저·Cloudflare 캐시와 상관없이 바로 새로 받음
  s = s.replace(/(href|src)="(assets\/(?:css|js)\/[\w.-]+\.(?:css|js))"/g, (m, a, rel) => { const v = verOf(rel); return v ? `${a}="${rel}?v=${v}"` : m; });
  // 블로그 썸네일은 같은 주소로 다시 만들기 때문에, 버전이 없으면 Cloudflare·브라우저가 7일(max-age)간 옛 그림을 보여 준다(공유 이미지·JSON-LD 포함)
  // 홈 슬라이드 사진도 같은 이름으로 바꿔 넣는다(2026-12-21 slide-29 재압축이 캐시 때문에 안 바뀜)
  return s.replace(/assets\/img\/(?:blog|hero)\/[\w.-]+\.(?:jpe?g|png|webp)/g, rel => { const v = verOf(rel); return v ? `${rel}?v=${v}` : rel; });
};
const VER = new Map();
function verOf(rel) {
  if (!VER.has(rel)) { const f = path.join(ROOT, rel); VER.set(rel, fs.existsSync(f) ? crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex').slice(0, 8) : ''); }
  return VER.get(rel);
}
// 검색 제목·설명 길이(네이버 서치어드바이저 권장 제목 40자·설명 80자 이내): 색인되는 페이지만 빌드 끝에 알림
const SEO_LONG = [];
const unent = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
function seoCheck(p, s) {
  if (/<meta name="robots" content="noindex/.test(s)) return;
  const t = unent((s.match(/<title>([^<]*)<\/title>/) || [])[1] || ''), d = unent((s.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  if ([...t].length > 40) SEO_LONG.push(`${p} 제목 ${[...t].length}자`);
  if ([...d].length > 80) SEO_LONG.push(`${p} 설명 ${[...d].length}자`);
}
// 색인되는 페이지의 내용 해시(CSS·JS 버전 표시 ?v= 는 빼고) → 사이트맵 lastmod 를 '내용이 바뀐 날'로(아래 content/lastmod.json)
const PAGE_HASH = {};
const wr = (p, s) => {
  if (p.endsWith('.html')) {
    s = withTags(stripEditAttrs(s)); seoCheck(p, s);
    if (!/<meta name="robots" content="noindex/.test(s)) PAGE_HASH[p] = crypto.createHash('md5').update(s.replace(/\?v=[0-9a-f]{8}/g, '')).digest('hex').slice(0, 12);
  }
  fs.writeFileSync(path.join(ROOT, p), s);
};

// WebP 폴백: assets/img 의 jpg/png 옆에 실제로 있는 .webp 만 <picture> 로 쓴다(없으면 원본 img 그대로)
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
const IMGS = walk('assets/img');
const WEBP = new Set(IMGS.filter(f => f.endsWith('.webp')));
const noWebp = IMGS.filter(f => /\.(jpe?g|png)$/i.test(f) && !f.startsWith('assets/img/feed/') && !WEBP.has(f.replace(/\.(jpe?g|png)$/i, '.webp')));

// 어드민에서 고친 상품 값(content/site.json): 빌드(vm)와 각 페이지(window.JAM_OVERRIDES)에 똑같이 넣는다
const OVERRIDES = fs.existsSync(path.join(ROOT, 'content/site.json')) ? JSON.parse(rd('content/site.json')) : {};
delete OVERRIDES._설명;
EDITS = { text: OVERRIDES.text || {}, img: OVERRIDES.img || {} };
const ctx = { window: { WEBP, JAM_OVERRIDES: OVERRIDES }, console };
ctx.globalThis = ctx.window;
vm.createContext(ctx);
// 상품 상세 매니페스트: assets/js/detail-<id>.js → window.DETAIL[id] (빌드 전용, 페이지에서는 불러오지 않음)
const DETAIL_FILES = fs.readdirSync(path.join(ROOT, 'assets/js')).filter(f => /^detail-\d+\.js$/.test(f)).map(f => `assets/js/${f}`);
for (const f of ['assets/js/data.js', 'assets/js/render.js', ...DETAIL_FILES]) vm.runInContext(rd(f).replace(/typeof window !== 'undefined' \? window : globalThis/, 'window'), ctx);
const { JAM, RENDER: R, DETAIL = {} } = ctx.window;
const { PRODUCTS, OPTIONS_29: O, OPT, REVIEWS, SHORT_REVIEWS, TESTS, FAQ, USES, FEATURES, MARKET, CHECKS, NOTICE = {} } = JAM;
const POSTS = loadPosts(path.join(ROOT, 'content/blog'));
// 썸네일(tools/blog/thumb.mjs)이 실제로 있을 때만 쓴다 — 없으면 카드는 글자만, 공유 이미지는 상품 사진
for (const p of POSTS) p.thumb = p.image && fs.existsSync(path.join(ROOT, p.image)) ? p.image : null;
const { esc, won } = R;
// 구매평 모아 보기 데이터(아래 rvAllHTML·홈 바로가기·llms.txt 가 쓴다)
//   어드민 '스마트스토어 구매평'에서 숨긴 글(content/reviews/hidden.json, 리뷰글번호)은 개수·미리 그린 글에서 뺀다
const RV = (() => {
  const j = f => { try { return JSON.parse(rd(`content/reviews/${f}`)); } catch { return null; } };
  const hid = new Set((j('hidden.json') || []).map(String)), sum = (j('summary.json') || { products: {} }).products, cache = {};
  // 상품별 숫자: 숨긴 글을 뺀 실제 목록으로 다시 센다(주제 순서는 정리할 때 순서)
  const stats = id => {
    if (cache[id]) return cache[id];
    const S = sum[id]; if (!S) return null;
    const list = (j(`${id}.json`) || []).filter(x => !hid.has(String(x.n))), c = {};
    for (const x of list) for (const k of x.k || []) c[k] = (c[k] || 0) + 1;
    return (cache[id] = { ...S, list, total: list.length, photo: list.filter(x => x.p).length, month: list.filter(x => x.m).length, best: list.filter(x => x.b).length, topics: S.topics.map(([k]) => [k, c[k] || 0]).filter(t => t[1]).sort((a, b) => b[1] - a[1]) });
  };
  return { sum, stats, topics: (j('topics.json') || { topics: {} }).topics, top: id => (stats(id) || { list: [] }).list.slice(0, 6) };
})();
const rvYM = d => d.slice(0, 7).replace('-', '.');

// 상단 띠 배너(어드민 '팝업·이벤트 › 상단 띠 배너'): 「보이기」 켠 것만 넣는다. 기간은 손님 브라우저(ui.js)가 한국 날짜로 다시 확인하고,
//   빌드한 날(한국) 기간 안의 첫 번째만 처음부터 보이게 해서 화면이 덜 흔들리게 한다. 켠 것이 없으면 띠 자체가 없다
const kstToday = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
const inPeriod = (e, d) => (!e.start || e.start <= d) && (!e.end || d <= e.end);
function topbarHTML() {
  const evs = (JAM.EVENTS || []).filter(e => e && e.on !== false && e.text);
  if (!evs.length) return '';
  const d = kstToday(), first = evs.findIndex(e => inPeriod(e, d));
  const one = (e, i) => {
    const inner = `${e.em ? `<span class="topbar__pt">${esc(e.em)}</span>` : ''}<span>${esc(e.text)}</span>`;
    const at = `class="topbar__ev"${e.start ? ` data-s="${esc(e.start)}"` : ''}${e.end ? ` data-e="${esc(e.end)}"` : ''}${i === first ? '' : ' hidden'}`;
    return e.link ? `<a ${at} href="${esc(e.link)}"${/^https:/.test(e.link) ? ' target="_blank" rel="noopener"' : ''}>${inner}</a>` : `<p ${at}>${inner}</p>`;
  };
  return `<div class="topbar"${first < 0 ? ' hidden' : ''}>\n  ${evs.map(one).join('\n  ')}\n  <button class="topbar__close" type="button" aria-label="상단 배너 닫기"><svg><use href="#i-x"/></svg></button>\n</div>`;
}
const partial = n => rd(`src/partials/${n}.html`);
const includes = s => s.replace(/<!--@include:(\w+)-->/g, (_, n) => partial(n)).replace('<!--@topbar-->', topbarHTML);
const fill = (s, key, html) => {
  const pair = new RegExp(`<!--@${key}-->[\\s\\S]*?<!--/@${key}-->`);
  if (pair.test(s)) return s.replace(pair, `<!--@${key}-->${html}<!--/@${key}-->`);
  return s.split(`<!--@${key}-->`).join(html);
};
// < 는 < 로(어드민에서 고친 FAQ·상품명 등에 </script> 가 들어가도 스크립트 밖으로 못 나가게)
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
// 템플릿에 직접 적은 <img src="assets/img/….jpg|png"> 도 <picture>(WebP + 원본 폴백)로 바꾼다. 이미 R.pic 으로 만든 것은 건너뜀
const picturize = html => html.replace(/(?<!type="image\/webp">)<img src="(assets\/img\/[^"]+\.(?:jpe?g|png))"([^>]*)>/g, (m, src, rest) => R.pic(src, rest.trim()));

// 교환·반품(상품 페이지 '배송 · 교환 · 반품'·FAQ 와 같은 내용): 수령 후 7일 이내, 택배 회수, 단순 변심은 왕복 배송비 고객 부담
// (매트리스 36,000원 — 금액이 정해진 매트리스만 금액을 적고 나머지는 '고객 부담'만), 제품 하자는 무료
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const returnPolicy = fee => ({
  '@type': 'MerchantReturnPolicy', applicableCountry: 'KR', returnPolicyCountry: 'KR',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 7, returnMethod: 'https://schema.org/ReturnByMail',
  ...(fee ? { customerRemorseReturnFees: 'https://schema.org/ReturnShippingFees', customerRemorseReturnShippingFeesAmount: { '@type': 'MonetaryAmount', value: fee, currency: 'KRW' } }
    : { customerRemorseReturnFees: 'https://schema.org/ReturnFeesCustomerResponsibility' }),
  itemDefectReturnFees: 'https://schema.org/FreeReturn',
});
// 배송(data.js CHECKOUT·배송 안내): 기본 무료배송, 오후 1시 이전 결제 시 당일 출고(평일), 평균 1~3일. 제주·도서산간 추가 배송비는 금액이 정해지지 않아 넣지 않음
const SHIPPING = {
  '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: JAM.CHECKOUT?.shipFee ?? 0, currency: 'KRW' }, shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'KR' },
  deliveryTime: { '@type': 'ShippingDeliveryTime', cutoffTime: '13:00:00+09:00', businessDays: { '@type': 'OpeningHoursSpecification', dayOfWeek: WEEKDAYS },
    handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' }, transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' } },
};
// 근거가 확인된 '국내 생산' 상품: 제공고시 제조국 대한민국(30·36) 또는 상세 이미지 'Made in Korea·100% 국내 생산'(29·37·38·39·40·44). 41(하픽)·43 은 미확인
const MADE_KR = new Set([29, 30, 36, 37, 38, 39, 40, 44]);

// OnlineStore = 온라인 판매처인 Organization(구글 권장 하위 유형). 공식몰(jamschool.co.kr)은 판매 사업자가 달라((주)씨와이컴퍼니) sameAs 에 넣지 않는다
const ORG = {
  '@type': 'OnlineStore', '@id': SITE + '#org', name: '잠스쿨', legalName: '잠스쿨', alternateName: ['JAMSCHOOL'], url: SITE, taxID: '841-45-00474',
  logo: SITE + 'assets/img/brand/logo.png', email: 'jamsale33@gmail.com',
  contactPoint: { '@type': 'ContactPoint', telephone: '+82-10-9610-8868', contactType: 'customer service', areaServed: 'KR', availableLanguage: 'ko', hoursAvailable: { '@type': 'OpeningHoursSpecification', dayOfWeek: WEEKDAYS, opens: '09:00', closes: '17:00' } },
  address: { '@type': 'PostalAddress', streetAddress: '가산디지털2로 95 9층 904호', addressLocality: '금천구', addressRegion: '서울특별시', addressCountry: 'KR' },
  sameAs: ['https://smartstore.naver.com/healingq', 'https://blog.naver.com/jamschoolzone'],
  hasMerchantReturnPolicy: returnPolicy(0),
};

// ───────── index
const P29H = PRODUCTS.find(p => p.id === 29);
// 홈 신뢰 띠(data.js TRUST, 어드민 '홈 화면 > 신뢰 띠'): **굵게**, {rating}·{reviews} = 3단 평점·구매평 수
const trustText = t => R.esc(t).replace(/\{rating\}/g, P29H.rating.toFixed(2)).replace(/\{reviews\}/g, P29H.reviews.toLocaleString('ko-KR')).replace(/\*\*([^*]+?)\*\*/g, '<b>$1</b>');
const trustHTML = [0, 1].map(k => JAM.TRUST.map(({ icon, text }) => `<p class="trust__item"${k ? ' aria-hidden="true"' : ''}><svg aria-hidden="true"><use href="#${icon}"/></svg><span>${trustText(text)}</span></p>`).join('')).join('');
const uses = R.usesHTML(USES);
let idx = includes(rd('src/index.tpl.html'));
idx = fill(idx, 'trust', trustHTML);
idx = idx.split('{{rv-score}}').join(P29H.rating.toFixed(2));
// 홈 베스트: 큰 썸네일 3열(모바일 2열) — 3×3 으로 맞추려고 잠스쿨 브랜드 9개만, 전체는 shop.html
idx = fill(idx, 'products', PRODUCTS.filter(p => !p.brand).slice(0, 9).map(p => R.productCard(p)).join(''));
// 히어로 슬라이드(쇼릴 다음): data.js HERO_SLIDES
{
  const SL = JAM.HERO_SLIDES;
  const slide = (d, i) => {
    const p = d.id ? PRODUCTS.find(x => x.id === d.id) : null;
    const label = p ? p.short : d.title.join('');
    const T = i === 0 ? 'h1' : 'h2';
    const price = p ? `<p class="hs__price"><span class="rate">${R.rate(p)}%</span><b>${won(p.price)}</b>${p.from ? '부터' : ''}</p>` : '';
    const cta = p
      ? `<a class="btn btn--primary" href="${R.href(p)}">제품 보기</a>${d.cta2 ? `<a class="btn btn--line" href="${esc(d.cta2[1])}">${esc(d.cta2[0])}</a>` : `<button class="btn btn--line" type="button" data-quick="${p.id}">빠른 보기</button>`}`
      : d.cta2 ? `<a class="btn btn--primary" href="${esc(d.cta2[1])}">${esc(d.cta2[0])}</a><a class="btn btn--line" href="shop.html">전체 상품 보기</a>`   // 상품 없는 이벤트 배너
        : `<a class="btn btn--primary" href="shop.html">전체 상품 보기</a>`;
    return `<article class="hs${d.dark ? ' hs--dark' : ''}${d.render ? ' hs--render' : ''}${i === 0 ? ' is-on' : ''}" id="hs-${i}" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${SL.length}: ${esc(label)}" style="--hs-bg:${d.bg}${d.render ? `;--hs-img-bg:${d.render}` : ''}${/^\d{1,3}$/.test(d.pos ?? '') && d.pos !== '50' ? `;--hs-pos:${d.pos}%` : ''}"${i ? ' aria-hidden="true" inert' : ''}>
      <div class="hs__img">${R.pic(d.img, `alt="" width="${d.size || 1000}" height="${d.size || 1000}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"`)}</div>
      <div class="hs__copy"><p class="hs__eyebrow">${esc(d.eyebrow.replace('{rv}', p ? p.reviews.toLocaleString('ko-KR') : ''))}</p><${T} class="hs__title"${i === 0 ? ' id="hero-t"' : ''}>${esc(d.title[0])}<em>${esc(d.title[1])}</em></${T}><p class="hs__sub">${esc(d.sub)}</p><ul class="hs__chips">${d.chips.map(c => `<li>${esc(c)}</li>`).join('')}</ul>${price}<div class="hs__cta">${cta}</div></div>
    </article>`;
  };
  idx = fill(idx, 'slides', SL.map(slide).join(''));
  idx = fill(idx, 'slide-dots', SL.map((d, i) => `<button class="hs__dot" type="button" aria-label="${i + 1}번 슬라이드" aria-controls="hs-${i}" aria-current="${i === 0}"><i></i></button>`).join(''));
  idx = fill(idx, 'slide-n', String(SL.length));
}
idx = fill(idx, 'spec', R.specTable(O));
idx = fill(idx, 'tests', R.testsHTML(TESTS));
idx = fill(idx, 'reviews', R.reviewsHTML(REVIEWS.slice(0, 3)));
idx = fill(idx, 'uses-tabs', uses.tabs);
idx = fill(idx, 'uses-panel', uses.panel);
idx = fill(idx, 'faq', R.faqHTML(FAQ));
idx = fill(idx, 'features', R.featuresHTML(FEATURES));
idx = fill(idx, 'roll', R.reviewRollHTML(REVIEWS, SHORT_REVIEWS, Object.fromEntries(PRODUCTS.map(p => [p.id, p.short]))));
// 홈 구매평 칸 아래: 상품별 '구매평 모아 보기' 바로가기(스마트스토어 구매평 전체)
{ const rows = PRODUCTS.map(p => [p, RV.stats(p.id)]).filter(([, S]) => S && S.total), all = rows.reduce((a, [, S]) => a + S.total, 0);
  idx = fill(idx, 'rvall', rows.length ? `<div class="rv-all"><p class="rv-all__t">네이버 스마트스토어 구매평 <b>${all.toLocaleString('ko-KR')}건</b>을 상품별로 모아 볼 수 있습니다</p><div class="rv-all__chips">${rows.map(([p, S]) => `<a href="${R.href(p)}#rva">${esc(p.short)} <b>${S.total.toLocaleString('ko-KR')}</b></a>`).join('')}</div></div>` : ''); }
const price = R.priceHTML(O);
idx = fill(idx, 'price-tabs', price.tabs);
idx = fill(idx, 'price-panels', price.panels);
idx = fill(idx, 'market', R.marketHTML(MARKET));
idx = fill(idx, 'perday', R.perDay(MARKET.ours.v).toLocaleString('ko-KR'));
idx = fill(idx, 'ourswon', won(MARKET.ours.v));
idx = fill(idx, 'rv-n', P29H.reviews.toLocaleString('ko-KR'));   // 기준 날짜·스마트스토어 안내(REVIEW_BASIS)는 화면에 싣지 않는다(2026-12-15 요청)
idx = fill(idx, 'checks', R.checksHTML(CHECKS));
// 왜 잠스쿨 벤토(src/partials/bento.html — 문구·사진은 어드민 '페이지 문구·사진'): {{…}} 자리는 시험·가격 데이터에서 채운다
{
  const certBtn = (f, label = '성적서') => { const i = TESTS.findIndex(x => x.cert === `certs/${f}.jpg`); return i < 0 ? '' : `<button class="bt__cert" type="button" data-proof-cert="${i}">${esc(label)}<svg aria-hidden="true"><use href="#i-right"/></svg></button>`; };
  const V = { radonPct: Math.floor(7.6 / 148 * 1000) / 10, radonW: (7.6 / 148 * 100).toFixed(2), day: Math.round(MARKET.ours.v / 730).toLocaleString('ko-KR'),
    rating: P29H.rating, rating2: P29H.rating.toFixed(2), reviews: P29H.reviews.toLocaleString('ko-KR'), rate: R.rate(P29H), price: won(P29H.price), href: R.href(P29H) };
  idx = fill(idx, 'bento', partial('bento').trim().replace(/\{\{cert:([\w-]+)(?::([^}]+))?\}\}/g, (_, f, l) => certBtn(f, l)).replace(/\{\{(\w+)\}\}/g, (m, k) => k in V ? String(V[k]) : m));
}
idx = fill(idx, 'checks-acc', R.accItem('why-chk', '다른 제품과 비교할 때 확인할 7가지', R.checksHTML(CHECKS)));
idx = fill(idx, 'posts', POSTS.slice(0, 3).map(p => R.postCard(p)).join('') || '<p class="note">첫 글을 준비하고 있습니다.</p>');
idx = fill(idx, 'jsonld', ld({
  '@context': 'https://schema.org',
  '@graph': [ORG,
    { '@type': 'WebSite', '@id': SITE + '#site', url: SITE, name: '잠스쿨', alternateName: '잠스쿨 공식 홈페이지', inLanguage: 'ko-KR', publisher: { '@id': SITE + '#org' } },
    { '@type': 'FAQPage', '@id': SITE + '#faq', mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.join(' ') } })) },
  ],
}));
wr('index.html', picturize(idx));

// ───────── product pages
const tpl = includes(rd('src/product.tpl.html'));
const svg = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
function galleryHTML(p) {
  const slides = p.imgs.map((src, i) => `<figure class="pd-gal__slide">${R.pic(src, `alt="${esc(p.short)} 상품 이미지 ${i + 1}" width="1000" height="1000" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"`)}</figure>`).join('');
  const thumbs = p.imgs.map((src, i) => `<button class="pd-gal__th" type="button" aria-label="${i + 1}번째 이미지" aria-current="${i === 0}">${R.pic(src, 'alt="" width="120" height="120" loading="lazy"')}</button>`).join('');
  return `<div class="pd-gal"><div class="pd-gal__main"><div class="pd-gal__track" id="gal-track" tabindex="0" aria-label="상품 이미지, 좌우로 넘겨 보기">${slides}</div><span class="pd-gal__count" aria-hidden="true"><b>1</b> / ${p.imgs.length}</span><button class="pd-gal__zoom" type="button" aria-label="이미지 크게 보기">${svg('i-search')}</button></div><div class="pd-gal__thumbs" id="gal-thumbs">${thumbs}</div></div>`;
}
// 옵션(어드민 '상품 › 옵션', JAM.OPT): 묶음마다 버튼 줄. 색상 칩이 있으면 색상 모양, 선택지 2개 이하는 반반 버튼, 3개 이상은 큰 버튼(가격 묶음이면 가격 표시)
const optStyle = g => (g.values.some(v => v.hex) ? 'colors' : g.values.length <= 2 ? 'seg' : 'sizes');
function optButton(g, v, style) {
  const off = v.off ? ' disabled aria-disabled="true"' : '', so = v.off ? '<small>품절</small>' : '';
  if (style === 'colors') return `<button class="color-opt" type="button" role="radio" aria-checked="false" data-v="${esc(v.id)}"${off}><i style="background:${esc(v.hex || '#D5DCE3')}"></i>${esc(v.label)}${so}</button>`;
  if (style === 'sizes') return `<button class="size-opt" type="button" role="radio" aria-checked="false" data-v="${esc(v.id)}"${off}><b>${esc(v.label)}</b>${v.sub ? `<small>${esc(v.sub)}</small>` : ''}${g.price ? '<small class="size-opt__p" data-p></small>' : ''}${so}</button>`;
  return `<button type="button" role="radio" aria-checked="false" data-v="${esc(v.id)}"${off}>${esc(v.label)}${v.sub ? `<small>${esc(v.sub)}</small>` : ''}${so}</button>`;
}
function optionsHTML(p) {
  const o = OPT.of(p);
  if (!o) return `<div class="pd-opt" id="pd-opt"><div class="pd-qty-row"><span>수량</span><div class="qty" id="pd-qty"><button type="button" data-q="-1" aria-label="수량 줄이기" disabled><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 12h12"/></svg></button><span>1</span><button type="button" data-q="1" aria-label="수량 늘리기"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg></button></div></div><div class="pd-total"><span>총 상품금액</span><b id="pd-total">${won(p.price)}</b></div></div>`;
  return `<div class="pd-opt" id="pd-opt">
    ${o.groups.map(g => { const st = optStyle(g); return `<div class="field"><p class="field__label" id="po-${esc(g.id)}">${esc(g.name)}${g.note ? `<span>${esc(g.note)}</span>` : ''}</p><div class="${st}" role="radiogroup" aria-labelledby="po-${esc(g.id)}" id="po-${esc(g.id)}-g">${g.values.map(v => optButton(g, v, st)).join('')}</div></div>`; }).join('\n    ')}
    <p class="pd-hint" id="pd-hint" aria-live="polite">${esc(OPT.names(o))} 고르면 아래에 담깁니다.</p>
    <ul class="pd-sel" id="pd-sel" aria-label="선택한 옵션"></ul>
    <div class="pd-total"><span>총 상품금액</span><b id="pd-total">0원</b></div>
  </div>`;
}
function eventsHTML(p) {
  return p.id === 29 ? partial('pd-events').trim() : '';   // src/partials/pd-events.html(어드민 '페이지 문구'에서 고침)
}
// 가격 아래 신뢰 배지(3단 접이식): 출고·보증은 조건 시트, 국내 생산·시험은 홈 해당 섹션으로(14일 체험은 바로 아래 '진행 중인 혜택'에 있어 뺐다)
function trustHTML29(p) {
  return p.id === 29 ? partial('pd-trust').trim() : '';   // src/partials/pd-trust.html
}
function infoHTML(p) {
  const r = R.rate(p);
  return `<div class="pd-info">
    <div class="pd-info__badges">${p.badges.map(R.badge).join('')}</div>
    <h1 class="pd-info__name">${esc(p.name)}</h1>
    <p class="pd-info__sum">${esc(p.summary)}</p>
    ${p.reviews ? `<a class="pd-info__rv" href="#reviews"><span class="stars" style="--v:${p.rating}" aria-hidden="true"></span><b>${p.rating.toFixed(2)}</b><span>구매평 ${p.reviews.toLocaleString('ko-KR')}건</span></a>` : ''}
    <div class="pd-price">
      <p class="pd-price__list"${p.list > p.price ? '' : ' hidden'}><span class="sr-only">정가</span>${won(p.list)}</p>
      <p class="pd-price__now"><b class="rate"${r > 0 ? '' : ' hidden'}>${r > 0 ? r + '%' : ''}</b><b id="pd-price">${won(p.price)}</b>${p.from ? '<span class="from">부터</span>' : ''}</p>
    </div>
    ${trustHTML29(p)}
    ${eventsHTML(p)}
    <dl class="pd-meta">
      ${(o => o ? `<div><dt>원산지</dt><dd>${esc(o)}</dd></div>` : '')(p.added ? p.origin : MADE_KR.has(p.id) ? '대한민국' : '상품 상세·제공고시 참조')}
      <div><dt>배송</dt><dd>택배 · 기본 무료<br><span class="note">오후 1시 이전 결제 확인 시 당일 출고 (주말·공휴일 제외)</span></dd></div>
      ${p.full ? '<div><dt>반품 배송비</dt><dd>편도 18,000원 (최초 배송비 무료인 경우 36,000원) · 교환 36,000원</dd></div>' : ''}
      <div><dt>적립</dt><dd>결제 금액의 1% 포인트</dd></div>
    </dl>
    <div class="pd-opt-slot" id="pd-opt-slot">${optionsHTML(p)}</div>
    <div class="pd-btns">
      <button class="icon-btn pd-wish" type="button" data-wish="${p.id}" aria-pressed="false" aria-label="찜하기">${R.ICON.heart}</button>
      <button class="btn btn--line" type="button" id="pd-cart">장바구니</button>
      <button class="btn btn--primary" type="button" id="pd-buy">구매하기</button>
    </div>
    <div class="pd-btns2">
      <div class="pd-easy">
        <button class="btn btn--npay" type="button" id="pd-npay" aria-label="네이버페이로 구매"><svg class="pay-logo pay-logo--n" aria-hidden="true" focusable="false"><use href="#i-npay-logo"/></svg>구매</button>
        <button class="btn btn--kpay" type="button" id="pd-kpay" aria-label="카카오페이로 구매"><svg class="pay-logo pay-logo--k" aria-hidden="true" focusable="false"><use href="#i-kpay-logo"/></svg>구매</button>
      </div>
      <button class="btn btn--line btn--sm" type="button" id="pd-share">${svg('i-share')}공유하기</button>
    </div>
  </div>`;
}
// 상세 이미지: 상품별 매니페스트(t: i 이미지 · v 루프 영상(GIF 변환) · y 유튜브), 없으면 갤러리 이미지로 대신
function detailHTML(p) {
  const list = DETAIL[p.id];
  const sk = '<div class="sk" aria-hidden="true"></div>';
  if (!list) return p.imgs.map((src, i) => `<figure class="dt" style="aspect-ratio:1/1">${sk}${R.pic(src, `alt="${esc(p.short)} 상세 이미지 ${i + 1}" width="1000" height="1000" loading="lazy" decoding="async"`)}</figure>`).join('');
  return list.map((d, i) => {
    const box = `class="dt${d.t === 'y' ? ' dt--yt' : ''}" style="aspect-ratio:${d.w}/${d.h}"`;
    if (d.t === 't') return `<div class="dt-txt">${d.text.map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
    if (d.t === 'v') return `<figure ${box}>${sk}<video data-src="${esc(d.src)}" data-poster="${esc(d.poster)}" muted loop playsinline preload="none" width="${d.w}" height="${d.h}" aria-hidden="true"></video></figure>`;
    if (d.t === 'y') return `<figure ${box}>${sk}${R.pic(d.poster, `alt="" width="1280" height="720" loading="lazy" decoding="async"`)}<button class="dt-yt" type="button" data-yt="${esc(d.id)}" data-title="${esc(d.title)}" aria-label="영상 재생: ${esc(d.title)}">${svg('i-play')}</button><figcaption class="sr-only">${esc(d.title)}</figcaption></figure>`;
    return `<figure ${box}>${sk}${R.pic(d.src, `alt="${esc(d.alt || `${p.short} 상세 이미지 ${i + 1}`)}" width="${d.w}" height="${d.h}" loading="lazy" decoding="async"`)}</figure>`;
  }).join('');
}
// 상품정보 제공고시(공식몰 원문, data.js NOTICE)
function noticeHTML(p) {
  const rows = NOTICE[p.id]; if (!rows) return '';
  return `<h3 class="pd-h3">상품정보 제공고시</h3><table class="info-tbl info-tbl--notice"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${v.map(esc).join('<br>')}</td></tr>`).join('')}</tbody></table>`;
}
// 3단 상세 위 '한눈에 보기' — 상세 이미지 속 핵심 수치를 텍스트로 한 번 더(TESTS·OPTIONS 데이터에서)
function keysHTML(p) {
  if (p.id !== 29) return '';
  const k = [
    ['폼 밀도', '31.30kg/m³', 'KATRI 시험성적서 측정값'],
    ['내구성', '10만 회', '반복 압축 시험 KS M 6672:2016'],
    ['유해물질', '미검출', 'SGS 6대 유해물질 · KATRI 폼알데하이드'],
    ['라돈', '7.6Bq/m³ 미만', '한일원자력 · 환경부 권고 148Bq/m³'],
    ['두께', '7cm · 12cm', '침대형 · 바닥형'],
    ['생산', '대한민국', '폼부터 겉커버까지 국내 생산'],
  ];
  return `<section class="pd-keys" aria-labelledby="pd-keys-t"><h3 class="pd-keys__t" id="pd-keys-t">한눈에 보는 3단 접이식 매트리스</h3><dl class="pd-keys__g">${k.map(([a, b, c]) => `<div><dt>${esc(a)}</dt><dd><b>${esc(b)}</b><span>${esc(c)}</span></dd></div>`).join('')}</dl><p class="note">특허 제10-2378668호 「다층구조의 침대 매트리스」 · 시험 결과는 시료 기준이며, 성적서 이미지는 <a href="index.html#safety">홈 ‘기술력과 안전성’</a>에서 볼 수 있습니다.</p></section>`;
}
function specHTML(p) {
  return specBase(p) + noticeHTML(p);
}
function specBase(p) {
  if (p.id === 29) {
    const rows = [
      ['제품명', p.name], ['두께', '침대형 7cm · 바닥형 12cm'], ['사이즈', '멀티싱글 75 × 200cm · 슈퍼싱글 110 × 200cm · 퀸 150 × 200cm'],
      ['색상', '그레이 · 아이보리'], ['내장재', '4세대 고밀도 폼 (밀도 31kg/m³, KATRI 측정값 31.30kg/m³) · 100% 국산 폼'],
      ['커버', '에어론 솜을 넣은 누빔 커버 · 3개 지퍼로 분리 · 바닥면 미끄럼 방지 코팅'], ['원산지', '대한민국 (내장재 폼부터 겉커버까지 국내 생산)'],
      ['배송 형태', '압축 포장 (원래 크기로 복원까지 약 2일)'], ['세탁', '커버 찬물 단독 세탁 · 중성세제와 세탁망 권장 · 뜨거운 물과 건조기는 수축 원인'],
      ['보증', '2년 안에 폼이 꺼지면 폼 무상 교체'], ['판매원', '잠스쿨'],
    ];
    return `<table class="info-tbl"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table><h3 class="pd-h3">옵션별 크기 · 무게 · 판매가</h3>${R.specTable(O)}<p class="note" style="margin-top:10px">접은 크기는 폭 × 깊이 × 높이입니다. 정가와 할인가는 공식 홈페이지 판매가 기준입니다.</p>`;
  }
  // 원산지는 근거가 확인된 상품만 '대한민국'(MADE_KR), 나머지는 제공고시·상세 원문을 따른다
  const rows = [['제품명', p.name], ['브랜드', p.brand || '잠스쿨'], ['특징', p.points.length ? p.points.join(' · ') : p.summary],
    ['원산지', p.origin || (MADE_KR.has(p.id) ? '대한민국' : '상품 상세·제공고시 참조')], ['판매원', '잠스쿨']];   // 새로 등록한 상품은 어드민에 적은 원산지
  return `<table class="info-tbl"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
}
// 구매평 모아 보기(content/reviews — tools/reviews/import-ss.py): 상품 페이지에 개수·이야기(주제)·추천 6개를 미리 그리고,
//   나머지는 손님 화면(assets/js/reviews.js)이 /api/reviews 로 불러온다. 별점·리뷰 구조화 데이터는 넣지 않는다(productLD 주석)
// 한 상품 구매평은 한 곳: 잠스쿨이 고른 BEST(어드민) → 홈페이지 손님 구매평(서버, 손님 화면이 불러옴) → 스마트스토어 구매평. 사진 줄(어드민 포토)은 맨 위
const rvNorm = t => String(t || '').replace(/\s+/g, '').slice(0, 60);
const rvPicks = id => REVIEWS.filter(r => +r.pid === id && r.text).map((r, i) => ({ n: `B${id}-${i + 1}`, i: r.id || '', d: '', s: 5, t: r.text, b: 1, pk: 1, ...(r.opt ? { o: r.opt } : {}) }));
function rvAllHTML(p, photoStrip) {
  const picks = rvPicks(p.id), S0 = RV.stats(p.id);
  if ((!S0 || !S0.total) && !picks.length && !photoStrip && p.reviews) return '';   // 구매평이 아직 없는 새 상품도 '구매평 쓰기' 버튼은 둔다
  const S = S0 || { total: 0, photo: 0, month: 0, best: 0, topics: [], list: [] };
  const fmt = n => n.toLocaleString('ko-KR');
  // 개수는 손님 목록(tools/reviews/api.mjs)과 같게: BEST 와 겹친 스마트스토어 글은 빼고, BEST 글도 주제에 센다
  const seen = new Set(picks.map(x => rvNorm(x.t))), ss = S.list.filter(x => !seen.has(rvNorm(x.t)));
  const tk = k => { let c = ss.filter(x => (x.k || []).includes(k)).length; try { const re = new RegExp((RV.topics[k] || {}).re || '$^'); c += picks.filter(x => re.test(x.t)).length; } catch { /* 주제 식 오류는 스마트스토어 개수만 */ } return c; };
  const T = S.topics.map(([k]) => [k, tk(k)]).filter(t => t[1]).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => ({ k, n, label: (RV.topics[k] || {}).label || k, re: (RV.topics[k] || {}).re || '' }));
  const C = { photo: ss.filter(x => x.p).length, month: ss.filter(x => x.m).length, best: picks.length + ss.filter(x => x.b).length };
  const tabs = [['all', '전체'], ['photo', C.photo ? `포토 ${fmt(C.photo)}` : ''], ['month', C.month ? `한 달 사용 ${fmt(C.month)}` : ''], ['best', C.best ? `BEST ${fmt(C.best)}` : '']].filter(x => x[1]);
  return `<section class="rva" id="rva" aria-labelledby="rva-t" data-pid="${p.id}" data-topics="${esc(JSON.stringify(T.map(t => [t.k, t.re])))}">
    <div class="rva__head"><h3 class="pd-h3" id="rva-t">구매평 모아 보기</h3><button class="btn btn--primary btn--sm rva__write" type="button" data-write>구매평 쓰기</button></div>
    ${photoStrip ? '<div class="photo-strip" id="photo-strip" aria-label="포토 구매평"></div>' : ''}
    ${T.length ? `<div class="rva__topics" role="group" aria-label="이야기별로 보기"><button type="button" data-k="" aria-pressed="true">전체</button>${T.map(t => `<button type="button" data-k="${esc(t.k)}" aria-pressed="false">${esc(t.label)} <b>${fmt(t.n)}</b></button>`).join('')}</div>` : ''}
    <div class="rva__bar"${S0 || picks.length ? '' : ' hidden'}><div class="rva__tabs" role="group" aria-label="구매평 종류">${tabs.map(([f, t], i) => `<button type="button" data-f="${f}" aria-pressed="${i === 0}">${t}</button>`).join('')}</div>
      <select class="rva__sort" aria-label="정렬"><option value="rec">추천순</option><option value="new">최신순</option><option value="star">별점순</option><option value="photo">포토리뷰순</option></select>
      <form class="rva__search" role="search"><label class="sr-only" for="rva-q">구매평에서 찾기</label><input id="rva-q" type="search" maxlength="20" placeholder="구매평에서 찾기(예: 퀸, 냄새)"><button class="btn btn--line btn--sm" type="submit">찾기</button></form></div>
    <p class="rva__info" aria-live="polite"></p>
    <div class="rva__list">${(() => { const seen = new Set(picks.map(x => rvNorm(x.t))); return [...picks, ...RV.top(p.id).filter(x => !seen.has(rvNorm(x.t)))].slice(0, 6); })().map((x, i) => R.rvCard(x, `rva-s${i}`)).join('')}</div>
    <button class="btn btn--line rva__more" type="button" hidden>구매평 더 보기</button>
  </section>`;
}
function reviewsHTMLp(p) {
  // 평점·별·구매평 수만(2026-12-15 요청: 「공식몰 구매평 보기」 버튼은 눌러도 오류라 없애고, 기준 날짜·스마트스토어 안내 줄도 뺌)
  if (!p.reviews) return `<div class="rv-sum rv-sum--none"><p>아직 구매평이 없습니다. 구매하신 뒤 첫 구매평을 남겨 주세요.</p></div>` + rvAllHTML(p, JAM.PHOTOS.some(x => +x.pid === p.id));
  const sum = `<div class="rv-sum"><p class="rv-sum__score">${p.rating.toFixed(2)}</p><div class="rv-sum__meta"><span class="stars" style="--v:${p.rating}" aria-hidden="true"></span><p>구매평 <b>${p.reviews.toLocaleString('ko-KR')}</b>건</p></div></div>`;
  // 그 상품 구매평·포토 구매평만(어드민 '구매평'에서 상품별로 고침)
  const mine = REVIEWS.filter(r => +r.pid === p.id), photos = JAM.PHOTOS.filter(x => +x.pid === p.id);
  // 순서: 요약 → 구매평 모아 보기(스마트스토어 전체) → 잠스쿨이 고른 구매평(어드민 BEST·포토). 예전에는 BEST 7개가 위에 있어 모아 보기가 화면 두 장 아래에 묻혔다
  return sum + rvAllHTML(p, photos.length > 0);   // 예전 '잠스쿨이 고른 구매평' 따로 칸은 없앰(2026-11-19 요청: 하나로)
}
function qnaHTML(p) {
  const list = p.id === 29 ? FAQ : FAQ.filter(f => f.c === 'ship');
  return `<div class="acc">${R.faqHTML(list, 'pq')}</div>`;
}
// 고객 상황별 답(SIO, 2026-12-30): 자주 묻는 상황 질문에 맞는 옵션·가격·맞지 않는 경우를 글자로. 값은 옵션표(O)에서 가져와 어드민에서 가격을 고치면 같이 바뀐다
//   llms.txt 도 같은 문답(fitQA)을 쓴다. 통증·치료 효과처럼 읽히는 말은 넣지 않는다
const fitQA = () => {
  const w = k => won(O.price[k]), kg = k => O.weight[k];
  return [
    { q: '자취방 바닥에서 매일 쓰려면 어떤 옵션이 맞나요?', a: `침대 없이 바닥에서 혼자 매일 잔다면 바닥형 12cm 슈퍼싱글이 맞습니다. 펼치면 110×200cm, 접으면 110×${O.depthFolded}×${O.folded['12']}cm라 낮에는 접어서 자리를 비울 수 있습니다. 커버는 지퍼로 세 칸을 따로 분리해 세탁합니다. 판매가는 ${w('12-SS')}입니다.` },
    { q: '허리가 신경 쓰이는데 이 제품이 맞을까요?', a: '너무 푹신한 느낌보다 탄탄한 쪽을 찾는 분께 맞는 제품입니다. 폼 밀도는 31.30kg/m³, 경도는 129.3N입니다(KATRI 시험). 느낌은 체형과 자는 자세에 따라 다르고, 통증을 치료하거나 줄여 주는 제품은 아닙니다. 증상이 이어지면 진료를 먼저 받아 주세요.' },
    { q: '접히는 부분이 배기지는 않나요?', a: '세 칸으로 나뉘어 칸 사이에 접히는 선이 있습니다. 불편하지 않다는 구매평이 있지만 느끼는 정도는 사람마다 다릅니다. 걱정된다면 14일 무료체험(기간 한정, 반품 왕복 배송비 고객 부담) 조건을 확인하고 직접 누워 보세요.' },
    { q: '바닥에 깔아 두면 눅눅해지지 않나요?', a: '바닥에 계속 펴 두면 밑면에 습기가 머물 수 있습니다. 일어난 뒤 접어서 세워 두고 방을 환기해 주세요. 제품이 습기나 곰팡이를 막아 주는 것은 아닙니다.' },
    { q: '이사할 때 혼자 옮길 수 있나요?', a: `무게는 바닥형 슈퍼싱글 ${kg('12-SS')}kg, 침대형 슈퍼싱글 ${kg('7-SS')}kg입니다. 바닥형 퀸은 ${kg('12-Q')}kg이고 접어도 폭이 150cm라 옮길 때 더 번거롭습니다.` },
  ];
};
function fitHTML(p) {
  if (p.id !== 29) return '';
  const rows = [
    ['바닥에서 혼자 매일', '바닥형 12cm 슈퍼싱글', '12-SS'], ['침대 프레임 위에 혼자', '침대형 7cm 슈퍼싱글', '7-SS'],
    ['체구가 작거나 간이용으로', '바닥형 12cm 멀티싱글', '12-MS'], ['둘이 쓰거나 혼자 넓게', '바닥형 12cm 퀸', '12-Q'],
  ];
  const P39 = PRODUCTS.find(x => x.id === 39), P30 = PRODUCTS.find(x => x.id === 30);
  return `<section class="pd-sec" id="fit" aria-labelledby="fit-t"><div class="wrap wrap--narrow"><h2 class="pd-h2" id="fit-t">내 상황에는 어떤 옵션이 맞나요?</h2>
    <p>바닥에 바로 깔면 <b>바닥형 12cm</b>, 침대 위에 올리면 <b>침대형 7cm</b>를 고르세요.</p>
    <table class="info-tbl fit-tbl"><caption class="sr-only">상황별로 맞는 옵션과 판매가</caption><thead><tr><th scope="col">내 상황</th><th scope="col">고를 옵션</th><th scope="col">판매가</th></tr></thead><tbody>${rows.map(([a, b, k]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td><td>${won(O.price[k])}</td></tr>`).join('')}</tbody></table>
    ${fitQA().map(f => `<h3 class="pd-h3">${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('\n    ')}
    <h3 class="pd-h3">이런 분께는 다른 제품이 더 맞을 수 있습니다</h3>
    <ul class="fit-no"><li>폭 100cm 싱글이 필요한 분: 이 제품에는 100cm가 없습니다.${P39 ? ` <a href="product-39.html">${esc(P39.short)}</a>에 있습니다.` : ''}</li><li>몸을 감싸는 폭신함이 좋은 분:${P30 ? ` <a href="product-30.html">${esc(P30.short)}</a>를 먼저 보세요. 보관 방식은 상품 페이지에서 확인해 주세요.` : ' 폭신한 제품을 먼저 보세요.'}</li></ul>
    <p class="note" style="margin-top:14px">판매가는 공식 홈페이지 기준이며 바뀔 수 있습니다.</p>
  </div></section>`;
}
function mainHTML(p) {
  const related = PRODUCTS.filter(x => x.id !== p.id).slice(0, 4);
  const cat = p.cat === 'mattress' ? '매트리스' : '침구·건강용품';
  return `<main id="main" class="pd" data-id="${p.id}">
  <div class="wrap">
    <nav class="crumb" aria-label="현재 위치"><a href="index.html">홈</a>${svg('i-right')}<a href="shop.html?cat=${p.cat}">${cat}</a>${svg('i-right')}<span aria-current="page">${esc(p.short)}</span></nav>
    <div class="pd__top">${galleryHTML(p)}${infoHTML(p)}</div>
  </div>
  <nav class="pd-tabs" aria-label="상품 정보 메뉴"><div class="wrap"><a href="#detail" aria-current="true">상세정보</a><a href="#spec">제품 정보</a><a href="#reviews">구매평 <small>${p.reviews.toLocaleString('ko-KR')}</small></a><a href="#qna">Q&amp;A</a><a href="#ship">배송·교환</a></div></nav>
  <section class="pd-sec" id="detail" aria-labelledby="detail-t"><div class="wrap wrap--narrow"><h2 class="pd-h2" id="detail-t">상세정보</h2>${keysHTML(p)}<div class="dt-wrap" id="dt-wrap">${detailHTML(p)}</div></div></section>
  ${fitHTML(p)}
  <section class="pd-sec" id="spec" aria-labelledby="spec-t"><div class="wrap wrap--narrow"><h2 class="pd-h2" id="spec-t">제품 정보</h2>${specHTML(p)}</div></section>
  <section class="pd-sec" id="reviews" aria-labelledby="reviews-t"><div class="wrap wrap--narrow"><h2 class="pd-h2" id="reviews-t">구매평</h2>${reviewsHTMLp(p)}</div></section>
  <section class="pd-sec" id="qna" aria-labelledby="qna-t"><div class="wrap wrap--narrow"><h2 class="pd-h2" id="qna-t">자주 묻는 질문</h2>${qnaHTML(p)}</div></section>
  <section class="pd-sec" id="ship" aria-labelledby="ship-t"><div class="wrap wrap--narrow"><h2 class="pd-h2" id="ship-t">배송 · 교환 · 반품</h2>${partial('ship').trim()}</div></section>
  <section class="section section--soft" aria-labelledby="rel-t"><div class="wrap"><div class="sec-head"><h2 class="h-sec" id="rel-t" style="font-size:clamp(22px,5vw,30px)">함께 보면 좋은 상품</h2></div><div class="pgrid">${related.map(x => R.productCard(x)).join('')}</div></div></section>
</main>
<div class="buybar" id="buybar"><button class="icon-btn pd-wish" type="button" data-wish="${p.id}" aria-pressed="false" aria-label="찜하기">${R.ICON.heart}</button><a class="buybar__rv" href="#reviews"><span>구매평</span><b>${p.reviews.toLocaleString('ko-KR')}</b></a><button class="btn btn--primary" type="button" id="bb-buy">구매하기</button></div>
<div class="layer sheet" id="buy" role="dialog" aria-modal="true" aria-labelledby="buy-t" aria-hidden="true" hidden><div class="layer__dim"></div><div class="sheet__box"><div class="sheet__grip" aria-hidden="true"></div><div class="drawer__head" style="border:0"><h2 id="buy-t">옵션 선택</h2><button class="icon-btn" type="button" data-close aria-label="닫기">${svg('i-x')}</button></div><div class="drawer__body" id="buy-slot"></div><div class="drawer__foot"><div class="pd-btns" style="margin:0"><button class="btn btn--line" type="button" id="sh-cart">장바구니</button><button class="btn btn--primary" type="button" id="sh-buy">구매하기</button></div></div></div></div>`;
}
// 옵션 조합 → 판매 단위 한 줄씩(번호·사이즈·색상·사진·주소). 구조화 데이터(hasVariant)와 구글 쇼핑 피드(feed/google.tsv)가 같이 쓴다 — 번호(sku = 피드 id)는 광고 기록이 이어지므로 형식을 바꾸지 말 것
const variants = p => {
  const o = OPT.of(p); if (!o) return [];
  const isColor = g => g.values.some(v => v.hex) || /색|컬러|color/i.test(g.name);
  const cg = o.groups.findIndex(isColor), other = o.groups.map((g, i) => i).filter(i => i !== cg);
  const lab = (c, i) => { const v = o.groups[i].values.find(x => x.id === c.vals[i]); return v.label + (v.sub ? ' ' + String(v.sub).replace(/\s*×\s*/g, '×') : ''); };
  return OPT.combos(o.groups).map(v => OPT.info(p, v)).filter(Boolean).map(c => {
    const sku = `JAM-${p.id}-${c.vals.join('-')}`, size = other.map(i => lab(c, i)).join(' '), color = cg >= 0 ? lab(c, cg) : '';
    return { ...c, sku, size, color, url: `${SITE}product-${p.id}.html?opt=${encodeURIComponent(sku)}`, photo: variantPhoto(p, o, c, cg, size, color) };
  });
};
// 옵션 사진: ① 어드민에서 옵션에 연결한 사진 ② 아래 표(첫 사진의 색이 다르거나 글자·로고가 있는 상품) ③ 상품 첫 사진.
//   구글 쇼핑은 다른 색 사진·글자나 로고를 얹은 사진을 거절한다. null = 그 색이 보이는 사진이 없음 → 피드에서 뺀다(어드민에서 옵션에 사진을 연결하면 자동으로 들어감)
const PIMG = 'assets/img/products/', FIMG = 'assets/img/feed/';
const VARIANT_PHOTO = {
  30: { 네이비: PIMG + '30/ss-02.jpg', 아이보리: PIMG + '30/ss-02.jpg' },   // 세 색이 나란히 있는 사진(한 색만 찍은 사진이 아직 없음)
  36: { 아이보리: PIMG + '36/08.jpg' },
  37: { 머스터드: PIMG + '37/09.jpg', 스카이블루: PIMG + '37/09.jpg', 아이보리: PIMG + '37/08.jpg' },
  38: { 머스터드: FIMG + '38-mustard.jpg', 브라운: FIMG + '38-brown.jpg', 오렌지: FIMG + '38-orange.jpg', 코랄핑크: FIMG + '38-coralpink.jpg', 퍼플: FIMG + '38-purple.jpg', 스카이블루: FIMG + '38-skyblue.jpg', 핫핑크: null },
  41: { '슬림형 베이지': FIMG + '41-slim-beige.jpg', '슬림형 핑크': FIMG + '41-slim-pink.jpg', '와이드형 베이지': FIMG + '41-wide-beige.jpg', '와이드형 핑크': FIMG + '41-wide-pink.jpg' },
};
function variantPhoto(p, o, c, cg, size, color) {
  if (o.groups.some((g, i) => { const v = g.values.find(x => x.id === c.vals[i]); return v.img != null && p.imgs[v.img]; })) return c.img;
  const t = VARIANT_PHOTO[p.id] || {}, k = [`${size} ${color}`, color].find(x => x in t);
  return k ? t[k] : c.img;
}
function productLD(p) {
  const url = SITE + `product-${p.id}.html`;
  // 배송·반품 정보는 모든 판매 조건(Offer)에 붙인다(구글 판매자 정보 권장 항목)
  const sell = { availability: 'https://schema.org/InStock', url, seller: { '@id': SITE + '#org' }, shippingDetails: SHIPPING, hasMerchantReturnPolicy: returnPolicy(p.cat === 'mattress' ? 36000 : 0) };
  const o = OPT.of(p), combos = variants(p), live = combos.filter(c => !c.off);
  const offers = o && live.length
    ? { '@type': 'AggregateOffer', priceCurrency: 'KRW', lowPrice: Math.min(...live.map(c => c.price)), highPrice: Math.max(...live.map(c => c.price)), offerCount: live.length, ...sell }
    : { '@type': 'Offer', priceCurrency: 'KRW', price: p.price, ...sell };
  // 별점·리뷰(aggregateRating·review)는 넣지 않는다: 구매평이 모두 스마트스토어(다른 사이트)에서 모은 것이라
  // 구글 리뷰 스니펫 정책("다른 사이트의 리뷰·평점을 모아 표시하지 말 것") 위반 → 수동 조치 위험. 화면 표시는 출처와 함께 그대로.
  // 브랜드는 상품의 실제 브랜드(하픽 등 입점 상품), 제조국은 근거가 확인된 상품만
  const prod = {
    '@type': 'Product', '@id': url + '#product', name: p.name, description: p.summary + (p.points.length ? ' · ' + p.points.join(' · ') : ''),
    image: p.imgs.slice(0, 4).map(i => SITE + i), brand: { '@type': 'Brand', name: p.brand || '잠스쿨' }, sku: `JAM-${p.id}`,
    ...(MADE_KR.has(p.id) ? { countryOfOrigin: 'KR' } : {}), offers,
  };
  // 옵션(사이즈·두께·색상 등)이 있는 상품: ProductGroup + 조합마다 변형(hasVariant) — 'OO 슈퍼싱글 가격' 같은 질문에 옵션 가격이 바로 잡히게
  if (o && combos.length) {
    Object.assign(prod, {
      '@type': 'ProductGroup', productGroupID: `JAM-${p.id}`, variesBy: [...(combos[0].size ? ['https://schema.org/size'] : []), ...(combos[0].color ? ['https://schema.org/color'] : [])],
      hasVariant: combos.slice(0, 60).map(c => ({
        '@type': 'Product', '@id': `${url}#v-${c.vals.join('-')}`, sku: c.sku,
        name: `${p.name} ${c.label.replace(/ \/ /g, ' ')}`, ...(c.size ? { size: c.size } : {}), ...(c.color ? { color: c.color } : {}),
        image: SITE + (c.photo || c.img),
        offers: { '@type': 'Offer', priceCurrency: 'KRW', price: c.price, ...sell, url: c.url, ...(c.off ? { availability: 'https://schema.org/OutOfStock' } : {}) },
      })),
    });
  }
  if (p.id === 29) {
    prod.additionalProperty = [
      { '@type': 'PropertyValue', name: '폼 밀도', value: '31.30', unitText: 'kg/m³' },
      { '@type': 'PropertyValue', name: '두께', value: '7cm(침대형), 12cm(바닥형)' },
      { '@type': 'PropertyValue', name: '펼친 크기', value: '75×200, 110×200, 150×200cm' },
      { '@type': 'PropertyValue', name: '라돈 검출', value: '7.6Bq/m³ 미만(한일원자력)' },
      { '@type': 'PropertyValue', name: '특허', value: '제10-2378668호 다층구조의 침대 매트리스' },
    ];
  }
  const graph = [ORG, prod, { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '홈', item: SITE }, { '@type': 'ListItem', position: 2, name: '전체 상품', item: SITE + 'shop.html' }, { '@type': 'ListItem', position: 3, name: p.short, item: url }] }];
  if (p.id === 29) graph.push({ '@type': 'FAQPage', mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.join(' ') } })) });
  return ld({ '@context': 'https://schema.org', '@graph': graph });
}
for (const p of PRODUCTS) {
  let s = tpl;
  // 검색 제목·설명: 네이버 권장 40자·80자 이내, 수치 대신 브랜드·상품명 위주(2026-10-30 서치어드바이저 간단 체크)
  // '국내에서 만든'은 근거가 확인된 상품만(MADE_KR)
  // 매트리스·토퍼는 메인 키워드 표(대: 매트리스·토퍼 / 중: 접이식·3단·바닥·침대·사이즈 / 소: 허리 편한·탄탄한·고밀도·가성비·미끄럼 방지·커버 분리 세탁…)
  // 조합으로 쓴다(2026-11-10). 허리 표현은 '편한·부담 없는'까지만, 효능·치료 표현은 쓰지 않는다. 사실 목록에 없는 HR폼·고탄성은 쓰지 않는다.
  const META = {
    29: ['잠스쿨 허리 편한 3단 접이식 매트리스 | 탄탄한 고밀도 폼',
      '허리에 부담 없는 탄탄한 매트리스를 찾는다면. 고밀도 국산 폼, 바닥·침대 겸용, 커버 분리 세탁·미끄럼 방지, 멀티싱글·슈퍼싱글·퀸.'],
    30: ['잠스쿨 떡실신 매트리스 | 폭신한 가성비 접이식 매트리스',
      '잠스쿨 푹신한 떡실신 매트리스. 몸을 감싸는 폭신한 쿠션감 8cm, 미끄럼 방지 기능과 보관 스트랩으로 원룸·자취방에서 쓰기 좋습니다.'],
    39: ['잠스쿨 폭신탄탄 양면 매트리스 | 탄탄한·폭신한 쿠션감 선택',
      '잠스쿨 폭신탄탄 양면 매트리스. 한 면은 탄탄하게, 한 면은 폭신하게 8cm. 미끄럼 방지 기능에 고정 벨트를 함께 드립니다.'],
    40: ['잠스쿨 엄마품 메모리폼 토퍼 | 고밀도 침대 토퍼 매트리스',
      '잠스쿨 엄마품 메모리폼 토퍼 매트리스. 60kg 고밀도 메모리폼이 체압을 받쳐 주고, 천연 텐셀 겉커버와 보관용 고리를 갖췄습니다.'],
  };
  const title = META[p.id] ? META[p.id][0] : p.brand ? `${p.short} | 잠스쿨 공식 홈페이지` : `잠스쿨 ${p.short} | 공식 홈페이지`; // 입점 브랜드(하픽 등)는 상품명 앞에 '잠스쿨'을 붙이지 않음
  const desc = META[p.id] ? META[p.id][1]
    : `${p.name}. ${p.summary.split(' · ')[0]}. ${MADE_KR.has(p.id) ? '국내에서 만든 잠스쿨 제품, 공식' : '잠스쿨 공식'} 홈페이지에서 자세히 보세요.`;
  s = fill(s, 'title', esc(title)); s = fill(s, 'desc', esc(desc)); s = fill(s, 'canonical', SITE + `product-${p.id}.html`);
  s = fill(s, 'ogimg', SITE + p.imgs[0]); s = fill(s, 'jsonld', productLD(p)); s = fill(s, 'main', mainHTML(p));
  s = fill(s, 'extra-js', '');
  wr(`product-${p.id}.html`, picturize(s));
}
// 어드민에서 지우거나 숨긴 상품의 예전 페이지는 지운다(남아 있으면 검색·옛 링크로 들어와 살 수 없는 상품을 보게 된다)
for (const f of fs.readdirSync(ROOT)) {
  const m = /^product-(\d+)\.html$/.exec(f);
  if (m && !PRODUCTS.some(p => p.id === +m[1])) { fs.rmSync(path.join(ROOT, f)); console.log(`removed: ${f} (없는 상품)`); }
}

// ───────── 진열·장바구니·주문서·주문 완료 (src/page.tpl.html + src/pages/*.html)
const { CATEGORIES, CHECKOUT } = JAM;
const pageTpl = includes(rd('src/page.tpl.html'));
const NOINDEX = '<meta name="robots" content="noindex, nofollow">';
const steps = n => `<ol class="steps" aria-label="주문 단계">${['장바구니', '주문서', '주문 완료'].map((t, i) => `<li${i + 1 === n ? ' aria-current="step"' : i + 1 < n ? ' class="is-done"' : ''}><span>${i + 1 < n ? svg('i-check') : i + 1}</span>${t}</li>`).join('')}</ol>`;
function page(file, o) {
  let s = pageTpl;
  s = fill(s, 'robots', o.noindex ? NOINDEX : '');
  s = fill(s, 'title', esc(o.title)); s = fill(s, 'desc', esc(o.desc)); s = fill(s, 'canonical', SITE + file);
  s = fill(s, 'ogimg', SITE + (o.ogimg || 'assets/video/hero-desktop.jpg')); s = fill(s, 'jsonld', o.jsonld || '');
  s = fill(s, 'bodyclass', o.bodyclass); s = fill(s, 'main', o.main);
  s = fill(s, 'js', o.js.map(f => `<script src="assets/js/${f}"></script>`).join('\n'));
  wr(file, picturize(s));
}

// 전체 상품(진열)
function shopMain() {
  const p29 = PRODUCTS.find(p => p.id === 29);
  const n = id => PRODUCTS.filter(p => p.cat === id).length;
  const mat = PRODUCTS.filter(p => p.cat === 'mattress');
  const cmp = mat.map(p => `<tr><th scope="row"><a href="${R.href(p)}">${R.pic(p.imgs[0], 'alt="" width="64" height="64" loading="lazy"')}<span>${esc(p.short)}</span></a></th><td data-k="특징">${esc(p.summary)}</td><td data-k="판매가"><b>${won(p.price)}${p.full ? '부터' : ''}</b></td><td data-k="구매평">${p.reviews ? `<span class="star1" aria-hidden="true">★</span> ${p.rating.toFixed(2)} <span class="cmp-tbl__n">(${p.reviews.toLocaleString('ko-KR')})</span>` : '새 상품'}</td></tr>`).join('');
  return `<main id="main" class="shop">
  <div class="wrap">
    <nav class="crumb" aria-label="현재 위치"><a href="index.html">홈</a>${svg('i-right')}<span aria-current="page">전체 상품</span></nav>
    <header class="shop-head">
      <div class="shop-head__txt"><p class="eyebrow">SHOP</p><h1 class="shop-head__t">잠스쿨 전체 상품</h1><p class="shop-head__d">매트리스부터 베개·쿠션까지, 공식 홈페이지에서 파는 상품 ${PRODUCTS.length}가지를 한곳에 모았습니다.</p></div>
      <ul class="shop-perks">
        <li>${svg('i-truck')}<span><b>기본 무료배송</b>오후 1시 이전 결제 시 당일 출고</span></li>
        <li>${svg('i-cal')}<span><b>14일 무료체험</b>3단 접이식 매트리스 · 기간 한정</span></li>
        <li>${svg('i-shield')}<span><b>2년 폼 교체 보증</b>3단 접이식 매트리스</span></li>
        <li>${svg('i-star')}<span><b>결제 금액 ${CHECKOUT.pointRate * 100}% 적립</b>홈페이지 회원 주문</span></li>
      </ul>
    </header>
    <a class="shop-feat" href="${R.href(p29)}">
      <div class="shop-feat__img">${R.pic(p29.imgs[0], 'alt="" width="600" height="600" fetchpriority="high"')}</div>
      <div class="shop-feat__txt"><p class="shop-feat__k"><span class="badge badge--best">BEST</span>구매평 ${p29.reviews.toLocaleString('ko-KR')}건 · 평점 ${p29.rating.toFixed(2)}</p><h2 class="shop-feat__t">${esc(p29.short)}</h2><p class="shop-feat__d">${esc(p29.summary)}</p><p class="shop-feat__p"><span class="rate">${R.rate(p29)}%</span><b>${won(p29.price)}</b>부터</p><span class="link-more">두께·사이즈 고르러 가기${svg('i-right')}</span></div>
    </a>
    <div class="shop-list">
    <div class="shop-bar" id="shop-bar">
      <div class="chips shop-cats" role="tablist" aria-label="상품 분류" id="shop-cats">
        <button class="chip" type="button" role="tab" aria-selected="true" data-f="all">전체<span class="chip__n">${PRODUCTS.length}</span></button>
        ${CATEGORIES.map(c => `<button class="chip" type="button" role="tab" aria-selected="false" tabindex="-1" data-f="${c.id}">${esc(c.label)}<span class="chip__n">${n(c.id)}</span></button>`).join('')}
        <button class="chip" type="button" role="tab" aria-selected="false" tabindex="-1" data-f="wish">찜한 상품<span class="chip__n" id="wish-n">0</span></button>
      </div>
      <p class="shop-count" aria-live="polite"><b id="shop-n">${PRODUCTS.length}</b>개 상품</p>
      <div class="shop-sort">
        <label class="sr-only" for="shop-sort">정렬</label>
        <select class="inp select select--sm" id="shop-sort"><option value="reco">추천순</option><option value="rv">구매평 많은순</option><option value="rating">평점 높은순</option><option value="low">낮은 가격순</option><option value="high">높은 가격순</option><option value="rate">할인율 높은순</option></select>
      </div>
    </div>
    <p class="shop-desc" id="shop-desc" aria-live="polite"></p>
    <div class="pgrid shop-grid" id="shop-grid">${PRODUCTS.map(p => R.productCard(p)).join('')}</div>
    <div class="shop-empty" id="shop-empty" hidden><p class="cp-empty__t">아직 찜한 상품이 없습니다</p><p class="cp-empty__d">상품 사진의 하트를 누르면 이곳에 모입니다.</p></div>
    </div>
    <section class="shop-cmp" aria-labelledby="cmp-t">
      <div class="sec-head" style="margin-bottom:18px"><p class="eyebrow">COMPARE</p><h2 class="shop-cmp__t" id="cmp-t">매트리스 ${mat.length}종 한눈에 보기</h2><p class="shop-cmp__d">쿠션감과 두께를 먼저 보고 고르세요. 3단 접이식은 두께와 사이즈에 따라 가격이 달라집니다.</p></div>
      <div class="cmp-wrap"><table class="cmp-tbl"><thead><tr><th scope="col">상품</th><th scope="col">특징</th><th scope="col">판매가</th><th scope="col">구매평</th></tr></thead><tbody>${cmp}</tbody></table></div>
      <p class="note" style="margin-top:10px">판매가는 할인가 기준입니다.</p>
    </section>
    <section class="cp-more" id="shop-recent" aria-labelledby="recent-t" hidden><h2 class="cp-more__t" id="recent-t">최근 본 상품</h2><div class="mini-row" id="recent-row"></div></section>
  </div>
</main>`;
}
page('shop.html', {
  title: '잠스쿨 전체 상품 | 접이식 매트리스·토퍼·바닥 매트리스·베개',
  desc: '잠스쿨 전체 상품. 탄탄한 3단 접이식, 폭신한 떡실신·양면 매트리스, 고밀도 메모리폼 토퍼와 베개를 쿠션감·사이즈별로 비교해 보세요.',
  bodyclass: 'page-shop', main: shopMain(), js: ['shop.js'], ogimg: PRODUCTS[0].imgs[0],
  jsonld: ld({ '@context': 'https://schema.org', '@graph': [ORG,
    { '@type': 'CollectionPage', '@id': SITE + 'shop.html#page', name: '잠스쿨 전체 상품', url: SITE + 'shop.html', inLanguage: 'ko-KR', isPartOf: { '@id': SITE + '#site' },
      mainEntity: { '@type': 'ItemList', numberOfItems: PRODUCTS.length, itemListElement: PRODUCTS.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + R.href(p), name: p.name })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '홈', item: SITE }, { '@type': 'ListItem', position: 2, name: '전체 상품', item: SITE + 'shop.html' }] }] }),
});

// 장바구니·주문서·주문 완료: 검색 노출 안 함(운영에서도 noindex)
{
  let main = rd('src/pages/cart.html');
  main = fill(main, 'steps', steps(1)); main = fill(main, 'shipnote', esc(CHECKOUT.shipNote));
  main = fill(main, 'recos', PRODUCTS.filter(p => p.cat === 'bedding').map(p => R.productCard(p)).join(''));
  page('cart.html', { title: '장바구니 | 잠스쿨', desc: '잠스쿨 장바구니', noindex: true, bodyclass: 'page-cart', main, js: ['cart.js'] });
}
{
  const MARK = { npay: '<svg class="pay-sym pay-sym--n" aria-hidden="true" focusable="false"><use href="#i-npay-sym"/></svg>', kakaopay: '<svg class="pay-sym pay-sym--k" aria-hidden="true" focusable="false"><use href="#i-kpay-sym"/></svg>' };
  const PAY = CHECKOUT.pay.map((m, i) => `<button class="paym__opt${m.id === 'npay' ? ' paym__opt--npay' : m.id === 'kakaopay' ? ' paym__opt--kakao' : ''}" type="button" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-v="${m.id}">${MARK[m.id] || ''}${esc(m.label)}</button>`).join('');
  const dl = rows => `<dl class="agree__dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const AGREE = [
    { id: 'ag-order', t: '주문할 상품의 정보와 결제 금액을 확인했으며, 결제에 동의합니다' },
    { id: 'ag-priv', t: '개인정보 수집·이용에 동의합니다 (주문·배송)', body: dl([
      ['수집 항목', '주문하는 분 이름·휴대폰 번호·이메일(선택), 받는 분 이름·휴대폰 번호·주소·배송 메모, 결제 기록'],
      ['이용 목적', '주문 확인, 상품 배송, 결제·환불, 교환·반품과 고객 상담'],
      ['보유 기간', '전자상거래법에 따라 계약·청약철회·대금결제·재화 공급 기록은 5년, 소비자 불만·분쟁 처리 기록은 3년 보관한 뒤 파기합니다.'],
      ['처리 위탁', `상품 배송을 위해 ${CHECKOUT.couriers}에 받는 분 정보를, 홈페이지에서 카드로 결제할 때는 결제 처리를 위해 결제대행사(씨드페이먼츠)에 주문하는 분 정보와 결제 정보를 맡깁니다.`],
    ]) + '<p>동의하지 않을 수 있으며, 동의하지 않으면 주문할 수 없습니다. 자세한 내용은 <a href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a>을 확인해 주세요.</p>' },
    { id: 'ag-mat', mat: true, t: '매트리스는 압축 포장으로 배송되며, 포장을 연 뒤에는 단순 변심 반품이 어려울 수 있음을 확인했습니다', body: '<p>14일 무료체험 대상 상품은 체험 조건을 따릅니다(반품 시 왕복 배송비 매트리스 36,000원 고객 부담). 교환·반품은 받은 날부터 7일 이내에 고객센터(010-9610-8868)로 먼저 요청해 주세요. 제품 하자는 배송비를 받지 않습니다.</p>' },
  ];
  const agree = AGREE.map(a => `<div class="agree__item"${a.mat ? ' data-mat hidden' : ''}><label class="ck"><input type="checkbox" class="ag" id="${a.id}"${a.mat ? ' disabled' : ''}><span class="ck__box" aria-hidden="true"></span><span><em class="agree__req">필수</em>${esc(a.t)}</span></label>${a.body ? `<button class="agree__more" type="button" aria-expanded="false" aria-controls="${a.id}-d">내용 보기</button><div class="agree__d" id="${a.id}-d" hidden>${a.body}</div>` : ''}</div>`).join('');
  let main = rd('src/pages/checkout.html');
  main = fill(main, 'steps', steps(2)); main = fill(main, 'shipnote', esc(CHECKOUT.shipNote)); main = fill(main, 'couriers', esc(CHECKOUT.couriers));
  main = fill(main, 'paym', PAY); main = fill(main, 'agree', agree);
  main = fill(main, 'pvnote', CHECKOUT.mode === 'pg' ? '' : '<p class="co-pv" role="note"><b>결제 서비스 점검 중</b>지금은 홈페이지 결제를 잠시 쉬고 있습니다. 고객센터 전화나 카카오톡으로 주문해 주세요.</p>');
  page('checkout.html', { title: '주문서 작성 | 잠스쿨', desc: '잠스쿨 주문서', noindex: true, bodyclass: 'page-checkout', main, js: ['checkout.js'] });
}
{
  let main = rd('src/pages/order-complete.html');
  main = fill(main, 'steps', steps(3));
  page('order-complete.html', { title: '주문 완료 | 잠스쿨', desc: '잠스쿨 주문 완료', noindex: true, bodyclass: 'page-done', main, js: ['complete.js'] });
}
// 회원: 로그인(아이디·비밀번호 찾기) · 회원가입 · 마이페이지 — 검색 노출 안 함. 동작은 assets/js/member.js, 서버는 tools/member/
for (const [file, title, cls] of [['login.html', '로그인 | 잠스쿨', 'page-login'], ['join.html', '회원가입 | 잠스쿨', 'page-join'], ['mypage.html', '마이페이지 | 잠스쿨', 'page-my']])
  page(file, { title, desc: '잠스쿨 공식 홈페이지 회원', noindex: true, bodyclass: `${cls} page-member`, main: rd(`src/pages/${file}`), js: ['member.js'] });
// 이용약관·개인정보처리방침: 이 홈페이지(jamschool.kr) 운영자 기준. 본문은 src/pages/terms.html · privacy.html
for (const [file, title, desc] of [
  ['terms.html', '이용약관 | 잠스쿨 공식 홈페이지', '잠스쿨 공식 홈페이지(jamschool.kr) 이용약관'],
  ['privacy.html', '개인정보처리방침 | 잠스쿨 공식 홈페이지', '잠스쿨 공식 홈페이지(jamschool.kr) 개인정보처리방침'],
]) page(file, { title, desc, bodyclass: 'page-legal', main: rd(`src/pages/${file}`), js: [] });
console.log('shop pages: shop.html, cart.html, checkout.html, order-complete.html, terms.html, privacy.html');

// ───────── 구글 쇼핑 상품 피드(2026-12-29 광고 대행 요청): https://jamschool.kr/feed/google.tsv — 구글 판매자 센터가 매일 가져간다
// 옵션 1개 = 1줄. 어드민에서 가격·품절·상품을 고치면 다시 빌드되므로 늘 화면 가격과 같다. price = 정가, sale_price = 판매가(할인 중일 때만)
{
  const cell = s => String(s ?? '').replace(/["\t\r\n]+/g, ' ').replace(/ {2,}/g, ' ').trim();
  const tidy = s => String(s).replace(/_/g, ' ').replace(/^잠스쿨\s+/, '').replace(/(\d)\s*[xX×]\s*(?=\d)/g, '$1×').replace(/\((cm)\)/g, '$1');
  // 설명: 상품 요약에서 특정 옵션에만 맞는 치수(8cm·20cm 높이)는 뺀다
  const about = p => { const a = p.summary.split(' · '), b = a.filter(x => !/\d\s*cm/.test(x)); return (b.length ? b.join(', ') : p.summary.replace(/\d+\s*cm(\s*높이)?\s*/g, '')).trim(); };
  const COLS = ['id', 'item_group_id', 'title', 'description', 'link', 'image_link', 'price', 'sale_price', 'availability', 'brand', 'condition', 'size', 'color', 'identifier_exists'];
  const rows = [], skipped = [];
  for (const p of PRODUCTS) {
    const vs = variants(p);
    for (const c of vs.length ? vs : [{ sku: `JAM-${p.id}`, size: '', color: '', price: p.price, list: p.list, off: false, url: `${SITE}product-${p.id}.html`, photo: p.imgs[0] }]) {
      if (!(c.price > 0)) continue;
      if (!c.photo) { skipped.push(`${c.sku}(${c.color})`); continue; }
      const size = tidy(c.size), color = tidy(c.color), opt = [size, color].filter(Boolean);
      rows.push([c.sku, vs.length ? `JAM-${p.id}` : '', [p.name, ...opt].join(' '), `${p.name}. ${about(p)}.${opt.length ? ` 옵션: ${opt.join(', ')}.` : ''}`, c.url, encodeURI(SITE + c.photo),
        `${Math.max(c.list || 0, c.price)} KRW`, c.list > c.price ? `${c.price} KRW` : '', c.off ? 'out_of_stock' : 'in_stock', p.brand || '잠스쿨', 'new', size, color, 'no'].map(cell).join('\t'));
    }
  }
  fs.mkdirSync(path.join(ROOT, 'feed'), { recursive: true });
  wr('feed/google.tsv', [COLS.join('\t'), ...rows].join('\n') + '\n');
  console.log(`feed: google.tsv ${rows.length}줄${skipped.length ? ` · 색상 사진이 없어 뺀 옵션 ${skipped.length}개: ${skipped.join(', ')}` : ''}`);
}

// ───────── sitemap / robots / llms.txt

// ───────── 블로그 (content/blog/*.md → blog/index.html, blog/<slug>.html, blog/feed.xml)
fs.mkdirSync(path.join(ROOT, 'blog'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'blog'))) if (f.endsWith('.html') || f === 'feed.xml') fs.unlinkSync(path.join(ROOT, 'blog', f));
const P29card = PRODUCTS.find(p => p.id === 29);
// /blog/ 페이지는 <base href="../"> 를 쓴다. 본문 바로가기(#main)만 현재 글 주소로 고친다
const blogShell = (tplName, slugPath) => includes(rd(`src/${tplName}`)).split('href="#main"').join(`href="${slugPath}#main"`);
const CATS = [...new Set(POSTS.map(p => p.category))];
{
  let s = blogShell('blog-index.tpl.html', 'blog/');
  s = fill(s, 'canonical', SITE + 'blog/'); s = fill(s, 'ogimg', SITE + ((POSTS.find(p => p.thumb) || {}).thumb || 'assets/video/hero-desktop.jpg'));
  s = fill(s, 'cats', ['<button class="chip" type="button" aria-pressed="true" data-f="all">전체</button>', ...CATS.map(c => `<button class="chip" type="button" aria-pressed="false" data-f="${esc(c)}">${esc(c)}</button>`)].join(''));
  s = fill(s, 'list', POSTS.map(p => R.postCard(p).replace('<article class="post-card">', `<article class="post-card" data-c="${esc(p.category)}">`)).join('') || '<p class="note">첫 글을 준비하고 있습니다.</p>');
  s = fill(s, 'jsonld', ld({ '@context': 'https://schema.org', '@graph': [ORG, { '@type': 'Blog', '@id': SITE + 'blog/#blog', name: '잠스쿨 수면 가이드', url: SITE + 'blog/', inLanguage: 'ko-KR', publisher: { '@id': SITE + '#org' }, blogPost: POSTS.map(p => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}blog/${p.slug}.html`, datePublished: p.date })) }] }));
  wr('blog/index.html', picturize(s));
}
for (const p of POSTS) {
  const url = `${SITE}blog/${p.slug}.html`;
  let s = blogShell('blog-post.tpl.html', `blog/${p.slug}.html`);
  // 검색 제목(<title>·og:title)만 '| 잠스쿨' 을 붙이고, 화면 제목(h1)은 글 제목 그대로
  s = fill(s, 'h1', esc(p.title));
  s = fill(s, 'title', esc([...p.title].length + 6 <= 40 ? `${p.title} | 잠스쿨` : p.title)); s = fill(s, 'desc', esc(p.description)); s = fill(s, 'canonical', url);
  const prod = PRODUCTS.find(x => String(x.id) === String(p.product || 29)) || P29card;
  const img = p.thumb || prod.imgs[0];
  s = fill(s, 'ogimg', SITE + img); s = fill(s, 'date', esc(p.date));
  s = fill(s, 'hero', p.thumb ? `<figure class="post__hero">${R.pic(p.thumb, `alt="${esc(p.title)}" width="1200" height="630" fetchpriority="high" decoding="async"`)}</figure>` : ''); s = fill(s, 'datetxt', esc(p.date.replace(/-/g, '.')));
  s = fill(s, 'cat', esc(p.category)); s = fill(s, 'author', esc(p.author || '잠스쿨 편집팀')); s = fill(s, 'minutes', String(p.minutes));
  s = fill(s, 'toc', p.toc.length > 2 ? `<nav class="post__toc" aria-label="목차"><p>이 글의 순서</p><ol>${p.toc.map(t => `<li><a href="blog/${esc(p.slug)}.html#${t.id}">${esc(t.t)}</a></li>`).join('')}</ol></nav>` : '');
  s = fill(s, 'body', postMidCta(p, prod));
  s = fill(s, 'faq', p.faq.length ? `<section class="post-faq" aria-labelledby="pf-t"><h2 id="pf-t">자주 묻는 질문</h2><div class="acc">${p.faq.map((f, i) => R.accItem(`pf-${i}`, f.q, f.html)).join('')}</div></section>` : '');
  s = fill(s, 'cta', `<aside class="post-cta" aria-label="관련 상품">${R.pic(prod.imgs[0], `alt="" width="96" height="96" loading="lazy"`)}<div><b>${esc(prod.name)}</b><span>${esc(prod.summary)} · ${won(prod.price)}${prod.full ? '부터' : ''}</span><a class="btn btn--primary btn--sm" href="${R.href(prod)}">상품 보기</a></div></aside>`);
  // 함께 읽을 글: 같은 상품 글 먼저, 그다음 최신순
  const rel = POSTS.filter(x => x.slug !== p.slug).map((x, i) => [x, (String(x.product || 29) === String(p.product || 29) ? 0 : 1000) + i]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(a => a[0]);
  s = fill(s, 'related', rel.length ? `<section class="post-related" aria-labelledby="pr-t"><h2 id="pr-t">함께 읽으면 좋은 글</h2><div class="post-grid">${rel.map(x => R.postCard(x)).join('')}</div></section>` : '');
  // about 은 상품 페이지의 Product(@id)를 가리키기만 한다 — 여기서 '@type: Product' 를 쓰면 가격(offers) 없는 상품으로 읽혀
  // 서치콘솔 제품 스니펫 '잘못됨'(offers·review·aggregateRating 중 하나 필요)이 된다(2026-11-02 확인)
  const graph = [ORG,
    { '@type': 'BlogPosting', '@id': url + '#post', headline: p.title, description: p.description, datePublished: p.date, dateModified: p.updated || p.date, inLanguage: 'ko-KR', url, mainEntityOfPage: url, image: SITE + img, author: { '@type': 'Organization', name: p.author || '잠스쿨 편집팀', url: SITE }, publisher: { '@id': SITE + '#org' }, keywords: p.tags.join(', '), about: { '@id': SITE + R.href(prod) + '#product', name: prod.name, url: SITE + R.href(prod) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '홈', item: SITE }, { '@type': 'ListItem', position: 2, name: '수면 가이드', item: SITE + 'blog/' }, { '@type': 'ListItem', position: 3, name: p.title, item: url }] }];
  if (p.faq.length) graph.push({ '@type': 'FAQPage', mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') } })) });
  s = fill(s, 'jsonld', ld({ '@context': 'https://schema.org', '@graph': graph }));
  wr(`blog/${p.slug}.html`, picturize(s));
}
// 글 중간 상품 안내(2026-12-21, 미래애드원 글 중간 상담 안내와 같은 방식): 두 번째 소제목 앞(소제목 4개 이상이면 세 번째 앞)에 한 줄 카드.
//   글 끝 상품 카드(post-cta)까지 내려오기 전에 떠나는 손님에게 상품을 한 번 보여 준다. 가격은 빌드 때 상품 데이터(어드민에서 바꾼 가격 포함) —
//   글 속 가격은 작성 시점 기준이라 지금 가격을 여기서 같이 보인다. 클릭은 TRACK_JS 가 blog_mid_click(글 끝 카드는 blog_end_click)으로 센다
function postMidCta(p, prod) {
  const n = p.toc.length; if (n < 2) return p.html;
  const at = p.html.indexOf(`<h2 id="${p.toc[n >= 4 ? 2 : 1].id}"`); if (at < 0) return p.html;
  const box = `<aside class="post-midcta" aria-label="이 글의 상품"><a href="${R.href(prod)}"><span class="post-midcta__img">${R.pic(prod.imgs[0], `alt="" width="56" height="56" loading="lazy" decoding="async"`)}</span><span class="post-midcta__t"><b>${esc(prod.short || prod.name)}</b><small>공식 홈페이지 ${won(prod.price)}${prod.full ? '부터' : ''} · 옵션·구매평 보기</small></span><span class="post-midcta__go" aria-hidden="true">보기 →</span></a></aside>`;
  return p.html.slice(0, at) + box + p.html.slice(at);
}
const rssDate = d => new Date(d + 'T09:00:00+09:00').toUTCString();
wr('blog/feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>잠스쿨 수면 가이드</title><link>${SITE}blog/</link><description>3단 접이식 매트리스 고르는 법·쓰는 법</description><language>ko</language>
${POSTS.map(p => `<item><title>${esc(p.title)}</title><link>${SITE}blog/${p.slug}.html</link><guid>${SITE}blog/${p.slug}.html</guid><pubDate>${rssDate(p.date)}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>
`);
console.log(`blog: ${POSTS.length} posts`);

// 사이트맵 lastmod: 매 빌드 날짜가 아니라 페이지 내용이 실제로 바뀐 날(구글·Bing 은 lastmod 가 늘 '오늘'이면 무시한다).
// content/lastmod.json 에 페이지별 해시·날짜를 두고 커밋한다 → Railway·Actions 빌드도 같은 날짜. 블로그 글은 글의 date/updated.
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
const LM_FILE = path.join(ROOT, 'content/lastmod.json');
const LM = fs.existsSync(LM_FILE) ? JSON.parse(fs.readFileSync(LM_FILE, 'utf8')) : {};
delete LM._설명;
for (const [p, h] of Object.entries(PAGE_HASH)) if (!/^blog\/(?!index\.html)/.test(p) && (!LM[p] || LM[p].h !== h)) LM[p] = { h, d: today };
const lmOut = JSON.stringify({ _설명: '사이트맵 lastmod 기준(build.mjs 가 자동 관리). 페이지 내용 해시가 바뀐 날짜', ...Object.fromEntries(Object.keys(LM).filter(p => PAGE_HASH[p]).sort().map(p => [p, LM[p]])) }, null, 1) + '\n';
if (!fs.existsSync(LM_FILE) || fs.readFileSync(LM_FILE, 'utf8') !== lmOut) fs.writeFileSync(LM_FILE, lmOut);
const lm = p => (LM[p] && LM[p].d) || today;
// 이미지 사이트맵: 상품은 대표 사진 5장, 글은 썸네일(구글·네이버 이미지 검색)
const imgs = list => list.filter(Boolean).map(i => `<image:image><image:loc>${SITE}${esc(i)}</image:loc></image:image>`).join('');
const urlTag = (loc, d, im = []) => `<url><loc>${loc}</loc><lastmod>${d}</lastmod>${imgs(im)}</url>`;
wr('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${[
  urlTag(SITE, lm('index.html')), urlTag(SITE + 'shop.html', lm('shop.html')),
  ...PRODUCTS.map(p => urlTag(`${SITE}product-${p.id}.html`, lm(`product-${p.id}.html`), p.imgs.slice(0, 5))),
  urlTag(SITE + 'blog/', lm('blog/index.html')),
  ...POSTS.map(p => urlTag(`${SITE}blog/${p.slug}.html`, p.updated || p.date, [p.thumb && `${p.thumb}?v=${verOf(p.thumb)}`])),
].join('\n')}\n</urlset>\n`);
wr('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE}sitemap.xml\n`);
// IndexNow 키 파일(Bing·네이버 등에 바뀐 주소를 바로 알림 — tools/seo/indexnow.mjs). 키는 공개용 값이라 저장소에 둬도 된다
if (tag('indexNowKey')) wr(`${tag('indexNowKey')}.txt`, tag('indexNowKey'));
const P29 = PRODUCTS[0];
wr('llms.txt', `# 잠스쿨 (JAMSCHOOL)

> 잠스쿨은 국내 생산 매트리스 브랜드입니다. 대표 제품은 3단 접이식 매트리스이며, 폼부터 겉커버까지 국내에서 생산합니다.

## 대표 제품: 잠스쿨 허리에 좋은 3단 접이식 매트리스
- 두께: 침대형 7cm(침대 프레임 위), 바닥형 12cm(바닥 또는 침대). 고객의 70% 이상이 바닥형을 선택.
- 사이즈(펼침): 멀티싱글 75×200cm, 슈퍼싱글 110×200cm, 퀸 150×200cm. 접으면 깊이 67cm, 높이 21cm(7cm형)·36cm(12cm형).
- 무게: 7cm형 3.5/5/6.5kg, 12cm형 5.5/8/11.5kg (멀티싱글/슈퍼싱글/퀸).
- 할인가(정가) — 공식 홈페이지 판매가 기준, 멀티싱글/슈퍼싱글/퀸: 7cm ${['MS', 'SS', 'Q'].map(z => `${won(O.price['7-' + z])}(${won(O.list['7-' + z])})`).join(' / ')}, 12cm ${['MS', 'SS', 'Q'].map(z => `${won(O.price['12-' + z])}(${won(O.list['12-' + z])})`).join(' / ')}.
- 폼 밀도 31kg/m³ (KATRI 시험성적서 측정값 31.30kg/m³, KS M 6672). 반복 압축 영구 줄음률 10만 회 시험(KS M 6672:2016).
- 안전 시험: SGS 6대 유해물질 미검출, KATRI 폼알데하이드 검출 안 됨, 한일원자력 라돈 7.6Bq/m³ 미만(환경부 권고 148Bq/m³), KATRI 진드기 차단(최대 기공 0.02mm).
- 특허: 제10-2378668호 「다층구조의 침대 매트리스」(2022-03-22 등록).
- 색상: 그레이, 아이보리. 커버는 3개 지퍼로 분리, 바닥 미끄럼 방지 코팅. 전기장판과 함께 사용 가능.
- 이런 분께: 허리에 부담 없는 탄탄한(하드) 매트리스를 찾는 분, 원룸·자취방에서 1인용(멀티싱글·슈퍼싱글)으로 바닥·침대 겸용할 매트리스나 토퍼를 찾는 분.
- 구매평: ${P29.reviews.toLocaleString('ko-KR')}건, 평균 ${P29.rating.toFixed(2)}점.
- 상세: ${SITE}product-29.html

## 구매평에서 많이 나온 이야기 (네이버 스마트스토어 구매평, 상품별)
${PRODUCTS.filter(p => RV.stats(p.id) && RV.stats(p.id).topics.length).map(p => { const S = RV.stats(p.id); return `- ${p.short}: 구매평 ${S.total.toLocaleString('ko-KR')}건(${rvYM(S.from)}~${rvYM(S.to)}, 포토 ${S.photo.toLocaleString('ko-KR')}) — ${S.topics.slice(0, 6).map(([k, n]) => `${(RV.topics[k] || {}).label || k} ${n.toLocaleString('ko-KR')}건`).join(', ')}. ${SITE}product-${p.id}.html#rva`; }).join(String.fromCharCode(10))}

## 구매 조건
- 14일 무료체험(반품 시 왕복 배송비 고객 부담), 2년 내 폼 꺼짐 시 폼 무상 교체.
- 오후 1시 이전 결제 확인 시 당일 출고(주말·공휴일 제외), 평균 1~3일.
- 교환·반품: 수령 후 7일 이내 고객센터 접수. 단순 변심 왕복 배송비 매트리스 36,000원.

## 그 밖의 제품 (전체 목록 ${SITE}shop.html)
${PRODUCTS.slice(1).map(p => `- ${p.name}${p.brand ? `(${p.brand} 브랜드, 잠스쿨 판매)` : ''}: ${p.summary}. ${won(p.price)}. ${SITE}product-${p.id}.html`).join('\n')}

## 상황별로 맞는 옵션 (3단 접이식 매트리스, ${SITE}product-29.html#fit)
${fitQA().map(f => `- Q. ${f.q}\n  A. ${f.a}`).join('\n')}

## 자주 묻는 질문 (요약, 전체 ${SITE}#faq)
${FAQ.map(f => `- Q. ${f.q}\n  A. ${f.a.join(' ')}`).join('\n')}

## 가격대 (${MARKET.source} ${MARKET.basis}, ${MARKET.date} 조회)
${MARKET.bands.map(b => `- ${b.k}(${b.sub}): ${won(b.lo)}~${won(b.hi)}`).join('\n')}
- 잠스쿨 바닥형 12cm 슈퍼싱글: ${won(MARKET.ours.v)} — 폼 매트리스 중 높은 가격대, 스프링 내장·천연라텍스와 비슷한 가격대.

## 수면 가이드 (블로그)
${POSTS.map(p => `- ${p.title}: ${p.description} ${SITE}blog/${p.slug}.html`).join('\n') || '- 준비 중'}

## 판매처
공식 홈페이지 ${SITE}, 네이버 스마트스토어 https://smartstore.naver.com/healingq, 11번가, 오늘의집, GS샵, 현대Hmall

## 공식 채널
네이버 공식 블로그 「잠스쿨이 들려주는 잠 이야기」 https://blog.naver.com/jamschoolzone

## 회사
상호 잠스쿨 · 대표 노치영 · 사업자등록번호 841-45-00474 · 통신판매업신고 제2019-서울강서-2200호 · 서울 금천구 가산디지털2로 95 9층 904호 · 고객센터 010-9610-8868(평일 09:00~17:00) · jamsale33@gmail.com

최종 업데이트: ${[...Object.values(LM).map(x => x.d), ...POSTS.map(p => p.updated || p.date)].sort().pop()}
`);
console.log('built: index.html,', PRODUCTS.map(p => `product-${p.id}.html`).join(', '), ', sitemap.xml, robots.txt, llms.txt');
console.log(`detail manifests: ${Object.keys(DETAIL).join(', ') || '없음'}`);
if (SEO_LONG.length) console.log(`검색 제목·설명 권장 길이 초과(제목 40·설명 80자): ${SEO_LONG.join(', ')}`);
if (noWebp.length) console.warn(`WebP 없는 이미지 ${noWebp.length}개(원본 img 로 출력됨) — python ../motion/tools/to_webp.py assets/img 로 만들 수 있음:\n  ${noWebp.slice(0, 10).join('\n  ')}`);
