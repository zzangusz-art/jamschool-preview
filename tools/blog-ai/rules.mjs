// 수면 가이드 글 규칙(생성기 generate.mjs 와 관리자 어드민이 같이 쓴다): 타사명·금지 표현·카테고리·대표 키워드 검사
// 외부 링크는 공식 홈·공식몰·스마트스토어만 허용
export const OWN_LINK = /^https?:\/\/(?:jamschool\.kr|jamschool\.co\.kr|smartstore\.naver\.com\/healingq)/;

export const COMPETITORS = ['엘라비아', '엠마', '딥코어', '나혼자살림', '센스맘', '탑토퍼', '꼬메벨로', '슬릭스', '알파침대', '에스베딩', '뜨란채', '삼익', '포세뜨', '캐나다프리모', '자미스', '베드리움', '스너그홈', '아라홈', '더릭스', '동서가구', '이너스', '한샘', '몽스홈', '숙면연구소', '에넥스', '로디아스', '시몬스', '에이스침대', '지누스', '슬립퍼', '몽제', '삼분의일', '코웨이', '템퍼', '이브자리', '까사미아'];
export const BANNED = [
  [/치료|완치|교정 ?효과|질환|처방|의학적|임상|의사가 추천|특효|효능/, '의료·효능 표현'],
  [/(?:통증|증상|디스크|요통|허리 ?병).{0,8}(?:사라|없어지|줄어|완화|해소|낫|좋아지|개선)/, '통증·증상 개선 단정'],
  [/최고의|최상의|업계 ?1위|국내 ?1위|유일한|유일하게|단연|압도적|완벽한|혁신적인|놀라운/, '최상급·과장 표현'],
  [/100% ?(?:효과|만족)|부작용(?:이)? 없|평생 사용|영구적/, '보장성 과장'],
  [/알아보겠습니다|살펴보겠습니다|결론적으로|요약하자면|꿀팁|🙂|😊|👍|✨|💡/, '상투 표현·이모지'],
];
export const CATEGORIES = ['구매 가이드', '사용 팁', '제품 이야기', '생활 공간'];

// 제목 유사도: 공백 뺀 글자 2개 묶음의 자카드 계수
const bigrams = s => { const t = s.replace(/\s+/g, ''); const set = new Set(); for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2)); return set; };
export const similar = (a, b) => { const A = bigrams(a), B = bigrams(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n || 1); };
export const norm = s => String(s || '').replace(/\s+/g, '');
const count = (hay, needle) => needle ? hay.split(needle).length - 1 : 0;
export function checkKeyword(meta, body, keyword, posts) {
  const errs = [];
  if (!keyword) return errs;
  const first = (body || '').trim().split(/\n\s*\n/)[0] || '';
  if (!norm(meta.title).includes(norm(keyword))) errs.push(`제목에 대표 키워드 "${keyword}" 없음`);
  if (!norm(first).includes(norm(keyword))) errs.push(`첫 문단에 대표 키워드 "${keyword}" 없음`);
  const n = count(norm(body), norm(keyword));
  if (n < 2 || n > 10) errs.push(`대표 키워드 본문 ${n}회 — 2~10회`);
  for (const p of posts) {
    if (p.slug === meta.slug) continue;
    if (p.keyword && norm(p.keyword) === norm(keyword)) errs.push(`이미 같은 대표 키워드로 발행된 글: ${p.slug}`);
    const sim = similar(meta.title || '', p.title || '');
    if (sim >= 0.5) errs.push(`제목이 기존 글과 비슷함(${sim.toFixed(2)}): ${p.title}`);
  }
  return errs;
}

// 작성 기준 v2(AEO&GEO/블로그_작성기준_v2.md): date 가 V2_FROM 이상인 글에만 적용한다(그 전 글은 v1 기준 그대로)
export const V2_FROM = '2026-12-11';
export const isV2 = date => String(date || '') >= V2_FROM;
const QUESTION = /\?|？|나요|까|무엇|어떻게|왜|얼마|차이/;
const plainLine = l => l.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*/g, '').replace(/^\s*(?:>|[-*]|\d+[.)])\s*/, '').trim();
export function checkV2(body, keyword) {
  const errs = [];
  const b = String(body || '').replace(/\r/g, '').trim();
  const len = b.replace(/\s+/g, '').length;
  if (len < 2000 || len > 5500) errs.push(`[v2] 본문 길이 ${len}자(공백 제외), 2,000~5,500자(목표 2,500~4,000자)`);
  const lines = b.split('\n');
  const heads = lines.filter(l => /^##\s/.test(l)).map(l => l.replace(/^##\s+/, '').trim());
  // 첫 문단(직답) 바로 다음이 "## 한눈에 보기", 그 아래 목록 3~5줄
  const blocks = b.split(/\n\s*\n/);
  if (/^#/.test(blocks[0] || '')) errs.push('[v2] 첫 문단(질문에 대한 직답)이 소제목보다 먼저 와야 함');
  if (!/^##\s+한눈에 보기\s*$/.test((blocks[1] || '').split('\n')[0])) errs.push('[v2] 첫 문단 바로 다음에 "## 한눈에 보기" 필요');
  else {
    const sec = b.split(/^##\s+한눈에 보기\s*$/m)[1].split(/^##\s/m)[0];
    const items = sec.split('\n').filter(l => /^\s*(?:[-*]|\d+[.)])\s+/.test(l)).length;
    if (items < 3 || items > 5) errs.push(`[v2] 한눈에 보기 목록 ${items}줄, 3~5줄`);
  }
  if (heads.length < 6 || heads.length > 9) errs.push(`[v2] ## 소제목 ${heads.length}개, 6~9개(한눈에 보기·자주 묻는 질문 포함)`);
  const main = heads.filter(h => !/^한눈에 보기$|^자주 묻는 질문/.test(h));
  const q = main.filter(h => QUESTION.test(h)).length;
  if (!main.length || q * 2 < main.length) errs.push(`[v2] 질문형 소제목 ${q}/${main.length}개, 본문 소제목의 절반 이상을 질문형으로`);
  // 소제목 사이 구간 900자(공백 제외) 이하
  let sec = [], n = 0;
  const flush = () => { const c = sec.join('').replace(/\s+/g, '').length; if (c > 900) errs.push(`[v2] ${n ? `${n}번째 소제목 아래` : '첫 소제목 앞'} 구간 ${c}자, 900자 이하로 나누기`); sec = []; };
  for (const l of lines) { if (/^#{2,6}\s/.test(l)) { flush(); n++; } else sec.push(l); }
  flush();
  if (!/^\|.*\|\s*\n\|\s*:?-{2,}/m.test(b)) errs.push('[v2] 마크다운 표 1개 이상 필요');
  if (!/^##\s+자주 묻는 질문/m.test(b) || (b.split(/^##\s+자주 묻는 질문.*$/m)[1].match(/^###\s+Q\./mg) || []).length < 3) errs.push('[v2] "## 자주 묻는 질문"에 ### Q. 3개 이상 필요');
  const links = new Set([...b.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(h => !/^https?:/.test(h) || OWN_LINK.test(h)));
  if (links.size < 2) errs.push(`[v2] 내부 링크 ${links.size}개, 2개 이상`);
  // 반복: 같은 문장(공백 제외 15자 이상) 2번, 같은 6어절 묶음 3번 이상이면 실패(소제목·표 줄 제외, 대표 키워드가 든 묶음 제외)
  const text = lines.filter(l => l.trim() && !/^#/.test(l) && !/^\|/.test(l)).map(plainLine);
  const seen = new Map();
  for (const s of text.flatMap(l => l.split(/(?<=[.!?。])\s+/))) { const k = norm(s); if (k.length >= 15) seen.set(k, (seen.get(k) || 0) + 1); }
  const dup = [...seen].filter(([, c]) => c >= 2).map(([k]) => k);
  if (dup.length) errs.push(`[v2] 같은 문장 반복: "${dup[0].slice(0, 30)}"${dup.length > 1 ? ` 외 ${dup.length - 1}개` : ''}`);
  const sh = new Map(), kw = norm(keyword);
  for (const l of text) {
    const w = l.split(/\s+/).map(x => x.replace(/^[("'“‘]+|[)"'”’.,!?·:;]+$/g, '')).filter(Boolean);
    for (let i = 0; i + 6 <= w.length; i++) { const k = w.slice(i, i + 6).join(' '); if (kw && norm(k).includes(kw)) continue; sh.set(k, (sh.get(k) || 0) + 1); }
  }
  const rep = [...sh].filter(([, c]) => c >= 3);
  if (rep.length) errs.push(`[v2] 같은 6어절 묶음 ${rep[0][1]}회: "${rep[0][0]}"${rep.length > 1 ? ` 외 ${rep.length - 1}개` : ''}`);
  return errs;
}

// 사람이 쓴 글(어드민) 검사: 발행을 막는 것(block)과 고치면 좋은 것(warn)으로 나눈다
export function checkPost(md, meta, body, posts = []) {
  const block = [], warn = [];
  for (const [re, why] of BANNED) { const m = md.match(re); if (m) block.push(`금지 표현(${why}): "${m[0]}"`); }
  for (const c of COMPETITORS) if (md.includes(c)) block.push(`타사 상품·브랜드명: ${c}`);
  if (/수니홈|sooneehome/i.test(md)) block.push('타사 상품·브랜드명: 수니홈');
  for (const m of md.matchAll(/https?:\/\/[^\s)]+/g)) if (!OWN_LINK.test(m[0])) block.push(`외부 링크: ${m[0]}`);
  warn.push(...checkKeyword(meta, body, meta.keyword, posts));
  const len = (body || '').replace(/\s+/g, '').length;
  if (len < 800) warn.push(`본문 ${len}자(공백 제외) — 800자 이상이면 검색에 유리`);
  if ((body.match(/^##\s/mg) || []).length < 3) warn.push('## 소제목 3개 이상이면 목차가 붙고 읽기 쉬움');
  if (!/^##\s+자주 묻는 질문/m.test(body)) warn.push('"## 자주 묻는 질문" 섹션이 있으면 AI 검색·FAQ 노출에 유리');
  if (meta.title && [...meta.title].length > 34) warn.push(`제목 ${[...meta.title].length}자 — 34자 이내면 검색 결과에서 잘리지 않음`);
  if (meta.description && [...meta.description].length > 80) warn.push(`설명 ${[...meta.description].length}자 — 80자 이내 권장`);
  return { block, warn };
}
