// 네이버 스마트스토어 구매평 엑셀 행 → 홈페이지 구매평 한 건 — tools/reviews/import-ss.py 와 같은 규칙(같은 결과가 나와야 한다, test-reviews 가 확인)
//   어드민 '구매평 관리 › 스마트스토어 구매평 올리기'(api.mjs ssUpload)가 쓴다. 주문번호·이름은 저장하지 않는다(아이디는 스마트스토어가 가린 그대로)
//   한 건: { n 리뷰글번호, i 아이디, d 날짜, s 별점, t 글, p 사진, m 한 달 사용, b BEST, h 도움 수, r 처음 쓴 글(한 달 사용), k 주제 }
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readXlsx } from '../admin/xlsx.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = () => process.env.REVIEWS_DIR || path.join(ROOT, 'content', 'reviews');
export const PHOTO_BASE = 'https://phinf.pstatic.net/checkout.phinf/';
export const COLS = ['상품번호', '상품명', '리뷰구분', '구매자평점', '포토/영상', '리뷰상세내용', '리뷰도움수', '등록자', '리뷰등록일', '리뷰글번호', '관련리뷰글번호', '관련리뷰상세내용', '전시상태', '베스트리뷰'];
export class SsError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }

let MAP = { m: -1, map: {}, names: {} };
export function ssMap() {
  const f = path.join(DIR(), 'ss-map.json'); let m = 0; try { m = fs.statSync(f).mtimeMs; } catch { m = 0; }
  if (m !== MAP.m) { let j = {}; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { j = {}; } MAP = { m, map: j.map || {}, names: j.names || {} }; }
  return MAP;
}

// import-ss.py clean() 과 같게: 줄바꿈 맞추기 · 보이지 않는 글자 빼기 · 주소·전화·메일 가리기 · 빈칸 정리 · 글자 수(코드 포인트) 자르기
export function clean(t, n = 4000) {
  t = String(t ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  t = t.replace(/[\u200b-\u200f\u2028\u2029\ufeff]/g, '');
  t = t.replace(/https?:\/\/\S+|www\.\S+/g, '');
  t = t.replace(/01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}/g, '(전화번호 가림)');
  t = t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '(메일 가림)');
  t = t.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
  return [...t.trim()].slice(0, n).join('');
}
const len = s => [...s].length;
// 추천순 점수(import-ss.py 와 같은 식·같은 더하기 순서): BEST > 포토 > 한 달 사용 > 글 길이 > 도움 > 최근
export const score = x => (x.b ? 100 : 0) + (x.p ? 30 : 0) + (x.m ? 15 : 0) + Math.min(len(x.t), 250) / 5 + Math.min(x.h || 0, 20) * 2 + (parseInt(x.d.slice(0, 4), 10) - 2022) * 4;
export const recCmp = (a, b) => (score(b) - score(a)) || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0) || (String(a.n) < String(b.n) ? -1 : String(a.n) > String(b.n) ? 1 : 0);

// 엑셀 → { rows: 고유 글 수, recs: [{ pid, rec }], blind: [리뷰글번호], skipped: { 이유: 수 } }
//   같은 리뷰글번호가 여러 번이면 마지막 것. topicsOf(pid, 글) = 주제(api.mjs 와 같은 topics.json)
export function parseSs(buf, topicsOf) {
  let rows;
  try { rows = readXlsx(buf); } catch (e) { throw new SsError(e.message || '엑셀을 읽지 못했습니다'); }
  const head = (rows[0] || []).map(h => String(h || '').trim()), ix = Object.fromEntries(COLS.map(c => [c, head.indexOf(c)]));
  const miss = COLS.filter(c => ix[c] < 0);
  if (miss.length) throw new SsError(`스마트스토어 '리뷰 관리'에서 받은 엑셀이 아닙니다(없는 열: ${miss.slice(0, 4).join(', ')}${miss.length > 4 ? ' 등' : ''})`);
  const byNo = new Map();
  for (const r of rows.slice(1)) { const no = String(r[ix['리뷰글번호']] ?? '').trim(); if (no) { byNo.delete(no); byNo.set(no, r); } }
  const { map } = ssMap(), recs = [], blind = [], skipped = {};
  const skip = k => { skipped[k] = (skipped[k] || 0) + 1; };
  const v = (r, c) => r[ix[c]] ?? '';
  for (const [no, r] of byNo) {
    if (String(v(r, '전시상태')) !== '정상') { blind.push(no); skip('블라인드·숨김'); continue; }
    const pid = map[String(v(r, '상품번호')).trim()];
    if (!pid) { skip(`홈페이지에 없는 상품 · ${String(v(r, '상품명')).slice(0, 40)}`); continue; }
    const text = clean(v(r, '리뷰상세내용'));
    if (!text) { skip('내용 없음'); continue; }
    const m = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(String(v(r, '리뷰등록일')));
    if (!m) { skip('날짜 없음'); continue; }
    const photo = String(v(r, '포토/영상')).trim();
    const rec = { n: /^\d+$/.test(no) ? +no : no, i: [...String(v(r, '등록자')).trim()].slice(0, 20).join(''), d: `${m[1]}-${m[2]}-${m[3]}`, s: Math.trunc(+v(r, '구매자평점')) || 5, t: text };
    if (photo.startsWith(PHOTO_BASE)) rec.p = photo.slice(PHOTO_BASE.length); else if (photo.startsWith('https://')) rec.p = photo;
    if (String(v(r, '리뷰구분')) === '한달사용') rec.m = 1;
    if (String(v(r, '베스트리뷰')) === 'Y') rec.b = 1;
    const h = Math.trunc(+v(r, '리뷰도움수')) || 0; if (h) rec.h = h;
    const rel = clean(v(r, '관련리뷰상세내용'), 300); if (rec.m && rel) rec.r = rel;
    const k = topicsOf ? topicsOf(pid, text) : []; if (k.length) rec.k = k;
    recs.push({ pid, rec });
  }
  return { rows: byNo.size, recs, blind, skipped };
}
