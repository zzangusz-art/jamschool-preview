// 방문 집계 시험 — node tools/admin/test-stats.mjs
//   직접 방문(이전 주소·utm 없음)을 링크 표시·앱 안 브라우저·브라우저 출처 정보로 나누고, 처음 연 페이지를 센다. 검색·사이트 안 이동은 직접 방문에 안 들어감
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'jam-stats-'));
delete process.env.DATA_DIR; process.env.STATS_DIR = TMP;
const { countPage, countEvent, summary, directHow, sendsFetchMeta } = await import('./stats.mjs');
let n = 0; const ok = s => console.log('ok', ++n, s);
const UA = {
  pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  kakao: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 25.9.0',
  naverApp: 'Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/142.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.3)',
  insta: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0',
  oldSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  gsa: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/350.0.0 Mobile/15E148 Safari/604.1',
  threads: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 360.0.0',
  webview: 'Mozilla/5.0 (Linux; Android 14; SM-S921N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/142.0 Mobile Safari/537.36',
};
let ip = 1;
const req = (url, ua, h = {}) => ({ url, headers: { 'user-agent': ua, ...h }, socket: { remoteAddress: `10.0.0.${ip++}` } });
const hit = (url, ua, h, p) => countPage(req(url, ua, h), p || url.split('?')[0], 'jamschool.kr');
try {
  // 1) 나누기 규칙
  const D = (url, ua, h = {}) => directHow(req(url, ua, h), ua, url.split('?')[0].replace(/\.html$/, ''));
  assert.match(D('/order-complete.html?o=JS1&t=a', UA.iphone), /주문 조회 링크/);
  assert.match(D('/product-29.html?write=1&o=JS1&t=a', UA.kakao), /구매평 쓰기 링크/);   // 링크 표시가 앱보다 먼저
  assert.match(D('/?gclid=x', UA.pc), /구글 광고/); assert.match(D('/?fbclid=x', UA.insta), /인스타·페이스북 링크/); assert.match(D('/?NaPm=ct%3Dx', UA.iphone), /네이버 광고·쇼핑/);
  assert.match(D('/', UA.kakao), /카카오톡/); assert.match(D('/', UA.naverApp), /네이버 앱/); assert.match(D('/', UA.insta), /인스타그램 앱/); assert.match(D('/', UA.webview), /그 밖의 앱/);
  assert.match(D('/', UA.pc, { 'sec-fetch-site': 'none' }), /^PC 주소 입력/); assert.match(D('/', UA.iphone, { 'sec-fetch-site': 'none' }), /^휴대폰 주소 입력/);
  assert.match(D('/', UA.pc, { 'sec-fetch-site': 'cross-site' }), /출처를 숨긴/); assert.match(D('/', UA.pc), /^자동 접속 의심/);
  assert.equal(D('/', UA.pc, { 'sec-fetch-site': 'none' }), 'PC 주소 입력·즐겨찾기(첫 화면)');
  assert.equal(D('/product-29.html', UA.iphone, { 'sec-fetch-site': 'none' }), '휴대폰 앱·문자에서 연 링크(상품·글 페이지)');
  assert.equal(D('/blog/x.html', UA.pc, { 'sec-fetch-site': 'none' }), 'PC 주소창·저장한 링크(상품·글 페이지)');
  assert.equal(D('/', UA.oldSafari), '구형 브라우저(표시 없음)'); assert.match(D('/', UA.gsa), /구글 앱/); assert.match(D('/', UA.threads), /스레드 앱/);
  assert.equal(sendsFetchMeta(UA.iphone), true); assert.equal(sendsFetchMeta(UA.oldSafari), false); assert.equal(sendsFetchMeta(UA.macSafari), true); assert.equal(sendsFetchMeta('Mozilla/5.0 (Windows NT 6.1) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0 Safari/537.36'), false);
  ok('나누기(12-18): 첫 화면·상품 페이지 주소 입력, 표시 없음 → 자동 접속 의심·구형 브라우저, 구글 앱·스레드 앱');
  ok('나누기: 주문 조회·구매평 쓰기 주소, 구글·메타·네이버 클릭 표시, 카카오톡·네이버·인스타·그 밖의 앱, 주소 입력(PC·휴대폰)·주소 숨김·알 수 없음');

  // 2) 집계: 직접 방문만 자세히, 검색·사이트 안 이동·봇은 빼고, 처음 연 페이지
  hit('/', UA.kakao); hit('/product-29.html', UA.kakao); hit('/', UA.pc, { 'sec-fetch-site': 'none' });
  hit('/order-complete.html?o=JS1&t=a', UA.iphone, { 'sec-fetch-site': 'none' });
  hit('/product-30.html', UA.iphone, { referer: 'https://m.search.naver.com/search.naver?query=x' });   // 네이버 검색
  hit('/shop.html', UA.pc, { referer: 'https://jamschool.kr/' });                                        // 사이트 안 이동
  hit('/', 'Mozilla/5.0 (compatible; Googlebot/2.1)');                                                   // 봇
  hit('/?utm_source=kakao_channel', UA.kakao);                                                            // 꼬리표 → 캠페인
  const t = summary(1).total;
  assert.equal(t.sources['직접 방문'], 4); assert.equal(t.sources['네이버 검색'], 1); assert.equal(t.sources['캠페인(kakao_channel)'], 1);
  assert.equal(Object.values(t.direct.how).reduce((a, b) => a + b, 0), 4);
  assert.equal(t.direct.how['카카오톡 안 브라우저'], 2); assert.equal(t.direct.how['주문 조회 링크(문자·결제 화면)'], 1);
  assert.deepEqual(t.direct.land, { '/': 2, '/product-29': 1, '/order-complete': 1 });
  assert.ok(summary(1).days[0].direct && summary(1).directFrom);
  assert.deepEqual(t.auto, { pv: 2, uv: 2, devices: { '휴대폰': 1, PC: 1 } });   // 표시 없이 보낸 시험 요청 2개(네이버 검색·사이트 안 이동)만. 앱 안 브라우저·구형은 아님
  ok('집계: 직접 방문 4번만 자세히(카카오톡 2·주소 입력 1·주문 조회 1), 처음 연 페이지, 검색·사이트 안 이동·봇·꼬리표 붙은 링크는 직접 방문 아님');

  // 3) AI 답변(12-18 넓힘): 이름만 있는 꼬리표, 안드로이드 앱 주소, OpenAI 다른 주소, Gemini·Claude·Perplexity 주소
  hit('/product-29.html?utm_source=perplexity', UA.iphone, { 'sec-fetch-site': 'cross-site' });
  hit('/product-29.html?utm_source=chatgpt.com', UA.iphone, { 'sec-fetch-site': 'cross-site' });
  hit('/', UA.webview, { referer: 'android-app://com.anthropic.claude/', 'sec-fetch-site': 'cross-site' });
  hit('/', UA.pc, { referer: 'https://gemini.google.com/', 'sec-fetch-site': 'cross-site' });
  hit('/', UA.pc, { referer: 'https://www.perplexity.ai/search/x', 'sec-fetch-site': 'cross-site' });
  hit('/', UA.pc, { referer: 'https://cdn.platform.openai.com/', 'sec-fetch-site': 'cross-site' });
  hit('/', UA.pc, { referer: 'https://www.bing.com/chat?q=x', 'sec-fetch-site': 'cross-site' });
  hit('/', UA.pc, { referer: 'https://www.bing.com/search?q=x', 'sec-fetch-site': 'cross-site' });
  hit('/', UA.webview, { referer: 'android-app://com.google.android.googlequicksearchbox/', 'sec-fetch-site': 'cross-site' });
  const a = summary(1).total;
  assert.deepEqual(a.ai, { Perplexity: 2, ChatGPT: 2, Claude: 1, Gemini: 1, Copilot: 1 });
  assert.equal(a.sources['AI 답변'], 7); assert.equal(a.sources['Bing'], 1); assert.equal(a.sources['구글'], 1); assert.ok(!Object.keys(a.sources).some(k => /perplexity/.test(k)));
  assert.deepEqual(summary(1).days[0].aiBy, a.ai);
  ok('AI: utm_source=perplexity·chatgpt.com, 안드로이드 Claude 앱, Gemini·Perplexity·OpenAI 주소, Bing 채팅 = AI 7번(Bing 검색·구글 앱은 아님)');

  // 4) 자동 접속 의심: 요즘 브라우저 이름표인데 표시 없음 → 방문자엔 그대로 세고 따로 기록. ChatGPT 에이전트는 봇으로
  const before = summary(1).total;
  hit('/', UA.pc); hit('/product-30.html', UA.pc); hit('/', UA.oldSafari);
  countPage({ url: '/', headers: { 'user-agent': UA.pc, 'signature-agent': '"https://chatgpt.com"', 'sec-fetch-site': 'none' }, socket: { remoteAddress: '10.9.9.9' } }, '/', 'jamschool.kr');
  const b = summary(1).total;
  assert.equal(b.uv - before.uv, 3); assert.equal(b.auto.pv - before.auto.pv, 2); assert.equal(b.auto.uv - before.auto.uv, 2); assert.equal(b.auto.devices.PC - before.auto.devices.PC, 2);
  assert.equal(b.bots['ChatGPT 에이전트'], 1);
  assert.equal(b.direct.how['자동 접속 의심(브라우저 표시 없음)'], 2); assert.equal(b.direct.how['구형 브라우저(표시 없음)'], 1);
  assert.ok(summary(1).autoFrom);
  ok('자동 접속 의심 2명(PC)은 방문자에 남기고 따로 기록, 구형 사파리는 구형 브라우저, ChatGPT 에이전트는 봇');

  // 5) 지난 기록 읽기: '캠페인(perplexity)'·'다른 사이트' OpenAI 주소 → AI, '알 수 없음' → 뜻 있는 이름(파일은 그대로)
  const y = new Date(Date.now() + 9 * 3600e3 - 864e5).toISOString().slice(0, 10);
  const old = { date: y, pv: 9, uv: 5, entries: 9, pages: {}, sources: { '직접 방문': 4, '캠페인(perplexity)': 3, '다른 사이트': 2 }, refs: { 'cdn.platform.openai.com': 2 }, ai: { ChatGPT: 1 }, devices: { PC: 5 }, bots: {}, events: {}, products: {}, orders: { n: 0, sum: 0, items: {}, pay: {} }, direct: { how: { '알 수 없음': 3, 'PC 주소 입력·즐겨찾기': 1 }, land: { '/': 4 } } };
  fs.writeFileSync(path.join(TMP, y + '.json'), JSON.stringify(old));
  const o = summary(2).days[0];
  assert.deepEqual(o.aiBy, { ChatGPT: 3, Perplexity: 3 }); assert.equal(o.sources['AI 답변'], 5); assert.ok(!('다른 사이트' in o.sources)); assert.ok(!('캠페인(perplexity)' in o.sources));
  assert.deepEqual(o.direct.how, { 'PC 주소 입력·즐겨찾기': 1, '브라우저 표시 없음(자동 접속 의심·구형 브라우저)': 3 });
  assert.equal(JSON.parse(fs.readFileSync(path.join(TMP, y + '.json'), 'utf8')).sources['캠페인(perplexity)'], 3);
  ok('지난 기록: 캠페인(perplexity) 3·OpenAI 주소 2 → AI 답변, 알 수 없음 → 브라우저 표시 없음(파일은 그대로)');

  // 6) Gemini 추정(12-28): 방금 '출처를 숨긴 다른 사이트'로 센 방문 + 인용 표시 알림일 때만 1번. AI 답변 합계는 그대로
  const g0 = summary(1).total, G = () => summary(1).total.aiGuess.Gemini || 0, HID = '출처를 숨긴 다른 사이트';
  const visit = (ipn, h, url = '/product-29.html') => { const r = { url, headers: { 'user-agent': UA.pc, ...h }, socket: { remoteAddress: ipn } }; countPage(r, url.split('?')[0], 'jamschool.kr'); return () => countEvent({ headers: { 'user-agent': UA.pc, 'sec-fetch-site': 'same-origin' }, socket: { remoteAddress: ipn } }, { e: 'ai_cite' }); };
  const c1 = visit('10.8.0.1', { 'sec-fetch-site': 'cross-site' }); assert.equal(G(), 0); c1(); assert.equal(G(), 1);
  c1(); assert.equal(G(), 1);                                                                    // 같은 방문을 두 번 알려도 1번
  visit('10.8.0.2', { 'sec-fetch-site': 'none' })(); assert.equal(G(), 1);                        // 메신저로 공유된 강조 표시 링크(주소 입력)는 아님
  visit('10.8.0.3', { 'sec-fetch-site': 'cross-site', referer: 'https://www.google.com/' })(); assert.equal(G(), 1);   // 구글 검색·AI 개요는 구글로
  visit('10.8.0.4', { 'sec-fetch-site': 'cross-site' });                                          // Claude 웹: 숨긴 방문만 늘고 알림 없음
  visit('10.8.0.5', { 'sec-fetch-site': 'cross-site' }); visit('10.8.0.5', { 'sec-fetch-site': 'same-origin', referer: 'https://jamschool.kr/product-29' })(); assert.equal(G(), 1);   // 다른 페이지로 옮긴 뒤의 알림은 버림
  const g1 = summary(1).total;
  assert.equal(g1.direct.how[HID] - (g0.direct.how[HID] || 0), 3); assert.deepEqual(g1.ai, g0.ai); assert.equal(g1.sources['AI 답변'], g0.sources['AI 답변']); assert.deepEqual(g1.events, g0.events);
  assert.deepEqual(summary(1).days[0].aiGuess, { Gemini: 1 }); assert.deepEqual(summary(2).days[0].aiGuess, {}); assert.equal(summary(1).guessFrom, '2026-12-28');
  ok('Gemini 추정: 숨긴 방문 3번 중 인용 표시 1번만, 두 번 알림·주소 입력·구글·옮긴 뒤 알림은 안 셈, AI 답변·클릭 집계는 그대로');
} finally { fs.rmSync(TMP, { recursive: true, force: true }); }
console.log(`\n방문 집계 시험 ${n}개 통과`);
process.exit(0);
