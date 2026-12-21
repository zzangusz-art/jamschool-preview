// 구매평 API — tools/serve.mjs 가 /api/reviews* 를 여기로 넘긴다
//   GET  /api/reviews?pid=30&f=all|photo|month|best|r4|site&k=<주제>&q=<찾을 말>&sort=rec|new|star|photo&page=1&n=10   상품 페이지 '구매평'(하나로 합친 목록)
//   GET  /api/reviews/img/<파일>                       손님이 올린 구매평 사진
//   POST /api/reviews/verify { o,t | no,tel }          구매 확인(홈페이지 주문) → 쓸 수 있는 상품
//   POST /api/reviews/write  { pid, stars, text, photos[], o,t | src,name }   구매평 쓰기(tools/reviews/site.mjs)
//   한 상품의 목록 = 잠스쿨이 고른 BEST(어드민 '구매평' › BEST 구매평) → 홈페이지 손님 구매평(게시) → 네이버 스마트스토어 구매평(content/reviews + 어드민에서 올린 엑셀 + 어드민에서 직접 넣은 글, 추천순으로 섞음, 숨긴 글 제외)
//   스마트스토어 파일은 tools/reviews/import-ss.py 가 추천순으로 저장한다. 고른 조건별 순서는 300개까지 기억하고, 글이 바뀌면 다시 만든다
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as SITE from './site.mjs';
import { parseSs, recCmp, ssMap, SsError } from './ss-rows.mjs';
import { clientIp } from '../client-ip.mjs';
export { SsError };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = () => process.env.REVIEWS_DIR || path.join(ROOT, 'content', 'reviews');
let SUM = null, TOP = null, HID = { m: -1, set: new Set() }, JAM = { stamp: '', jam: null };
const DATA = new Map(), IDX = new Map();
const mtime = f => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
// 숨긴 스마트스토어 글(어드민 '구매평 관리' › 숨기기 → content/reviews/hidden.json)
//   + 어드민에서 바로 숨긴 글(서버 볼륨 DATA_DIR/reviews/ss-admin.json, site.mjs ssHide)
export function repoHidden() {
  const f = path.join(DIR(), 'hidden.json'), m = mtime(f);
  if (m !== HID.m) { let a = []; try { a = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { a = []; } HID = { m, set: new Set((Array.isArray(a) ? a : []).map(String)) }; }
  return HID.set;
}
let HSET = { key: '', set: new Set() };
export function hiddenSet() {
  const R = repoHidden(), S = SITE.ssState(), key = `${HID.m}|${SITE.version()}`;
  if (HSET.key !== key) HSET = { key, set: new Set([...R, ...Object.keys(S.hidden), ...Object.keys(SITE.ssAdded().blind)]) };   // + 올린 엑셀에서 블라인드된 글
  return HSET.set;
}
const summary = () => { if (!SUM) { try { SUM = JSON.parse(fs.readFileSync(path.join(DIR(), 'summary.json'), 'utf8')); } catch { SUM = { products: {} }; } } return SUM; };
const topics = () => { if (!TOP) { try { TOP = JSON.parse(fs.readFileSync(path.join(DIR(), 'topics.json'), 'utf8')); } catch { TOP = { topics: {}, sets: {}, products: {} }; } } return TOP; };
export const topicsOf = (pid, text) => { const T = topics(), set = T.sets[T.products[String(pid)]] || []; return set.filter(k => { try { return new RegExp(T.topics[k].re).test(text); } catch { return false; } }); };
// 잠스쿨이 고른 BEST 구매평(data.js + 어드민 고친 값). 파일이 바뀌면 다시 읽는다
function jam() {
  const files = ['assets/js/data.js', 'content/site.json'].map(f => path.join(ROOT, f)), stamp = files.map(mtime).join(':');
  if (JAM.stamp !== stamp) {
    try {
      let ov = {}; try { ov = JSON.parse(fs.readFileSync(files[1], 'utf8')); } catch { ov = {}; }
      const ctx = { window: { WEBP: new Set(), JAM_OVERRIDES: ov } }; ctx.globalThis = ctx.window; vm.createContext(ctx);
      vm.runInContext(fs.readFileSync(files[0], 'utf8').replace(/typeof window !== 'undefined' \? window : globalThis/, 'window'), ctx);
      JAM = { stamp, jam: ctx.window.JAM };
    } catch (e) { console.error('[reviews] data.js', e.message); JAM = { stamp, jam: { REVIEWS: [] } }; }
  }
  return JAM.jam;
}
const norm = t => String(t || '').replace(/\s+/g, '').slice(0, 60);
function data(pid) {
  hiddenSet(); jam();
  const v = `${SITE.version()}|${JAM.stamp}|${HID.m}`;
  const hit = DATA.get(pid); if (hit && hit.v === v) return hit;
  let ss = []; try { ss = JSON.parse(fs.readFileSync(path.join(DIR(), `${pid}.json`), 'utf8')); } catch { ss = []; }
  // 어드민에서 올린 스마트스토어 엑셀(site.mjs ssAdded): 저장소에 있는 글은 새 내용으로 바꾸고(다른 상품으로 옮겨졌으면 뺌), 없는 글은 더한 뒤 추천순으로 다시 줄 세운다
  const AI = SITE.ssAdded().items, mineA = Object.keys(AI).filter(no => AI[no].pid === +pid);
  if (Object.keys(AI).length) {
    const inRepo = new Set(); let touched = false;
    const rec = o => { const { pid: _p, ...x } = o; return x; };
    ss = ss.flatMap(x => { const o = AI[String(x.n)]; if (!o) return [x]; inRepo.add(String(x.n)); touched = true; return o.pid === +pid ? [rec(o)] : []; });
    const extra = mineA.filter(no => !inRepo.has(no)).map(no => rec(AI[no]));
    if (extra.length || touched) ss = [...ss, ...extra].sort(recCmp);
  }
  // 잠스쿨이 직접 넣은 글(site.mjs manualPublic): 추천순 자리에 섞는다. 같은 내용(앞 60자, 10자 이상)의 스마트스토어 글이 이미 있으면 그 글만 보인다
  const dup = new Set(), MAN = SITE.manualPublic(pid);
  if (MAN.length) {
    const ssT = new Set(ss.map(x => norm(x.t)));
    const man = MAN.filter(x => { const t = norm(x.t); if (t.length >= 10 && ssT.has(t)) { dup.add(x.n); return false; } return true; }).map(x => ({ ...x, k: topicsOf(pid, x.t) }));
    if (man.length) ss = [...ss, ...man].sort(recCmp);
  }
  const picks = (JAM.jam.REVIEWS || []).filter(r => String(r.pid) === String(pid) && r.text).map((r, i) => ({ n: `B${pid}-${i + 1}`, i: r.id || '', d: '', s: 5, t: r.text, b: 1, pk: 1, ...(r.opt ? { o: r.opt } : {}), k: topicsOf(pid, r.text) }));
  const mine = SITE.publicItems(pid).map(x => ({ ...x, k: topicsOf(pid, x.t) }));
  const seen = new Set(picks.map(x => norm(x.t)));
  const RP = SITE.ssState().reply;   // 스마트스토어 글에 단 잠스쿨 답글
  const list = [...picks, ...mine, ...ss.filter(x => !seen.has(norm(x.t))).map(x => RP[x.n] ? { ...x, rp: RP[x.n].text } : x)];
  const idx = list.map((x, i) => i);
  const out = { v, list, dup,
    byNew: idx.slice().sort((a, b) => (list[b].d || '').localeCompare(list[a].d || '') || a - b),
    byStar: idx.slice().sort((a, b) => (list[b].s - list[a].s) || a - b),
    byPhoto: idx.slice().sort((a, b) => ((list[b].p ? 1 : 0) - (list[a].p ? 1 : 0)) || a - b) };
  DATA.set(pid, out);
  return out;
}
const F = { all: () => true, photo: x => !!x.p, month: x => !!x.m, best: x => !!x.b, r4: x => x.s === 4, site: x => !!x.w };
// vis: 'show'(손님: 숨긴 스마트스토어 글 빼기) | 'all'(어드민: 다) | 'hidden'(어드민: 숨긴 글만)
function order(pid, f, k, sort, vis = 'show') {
  const H = hiddenSet(), D = data(pid), key = `${pid}|${D.v}|${f}|${k}|${sort}|${vis}`;
  if (IDX.has(key)) { const val = IDX.get(key); IDX.delete(key); IDX.set(key, val); return val; }
  const { list } = D, base = sort === 'new' ? D.byNew : sort === 'star' ? D.byStar : sort === 'photo' ? D.byPhoto : list.map((x, i) => i);
  const hv = i => { const h = typeof list[i].n === 'number' && H.has(String(list[i].n)); return vis === 'all' ? true : vis === 'hidden' ? h : !h; };
  const out = base.filter(i => hv(i) && F[f](list[i]) && (!k || (list[i].k || []).includes(k)));
  IDX.set(key, out); if (IDX.size > 300) IDX.delete(IDX.keys().next().value);
  return out;
}
export function query(params, { admin = false } = {}) {
  const S = summary(), pid = String(params.get('pid') || '');
  // 구매평이 아직 없는 새 상품(어드민 '새 상품 등록')도 빈 목록으로 답한다 — 404 면 상품 페이지가 '구매평 쓰기' 버튼까지 숨긴다
  if (!S.products[pid] && !data(pid).list.length && !(jam().PRODUCTS || []).some(p => String(p.id) === pid)) return { status: 404, body: { error: '구매평이 없는 상품입니다' } };
  const f = F[params.get('f')] ? params.get('f') : 'all', sort = ['new', 'star', 'photo'].includes(params.get('sort')) ? params.get('sort') : 'rec';
  const k = String(params.get('k') || ''), q = String(params.get('q') || '').trim().slice(0, 20).toLowerCase();
  const T = topics(), set = T.sets[T.products[pid]] || [];
  if (k && !set.includes(k)) return { status: 400, body: { error: '없는 주제입니다' } };
  const n = Math.min(30, Math.max(1, parseInt(params.get('n'), 10) || 10)), page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const { list } = data(pid);
  let idx = order(pid, f, k, sort, admin ? (params.get('vis') === 'hidden' ? 'hidden' : 'all') : 'show');
  if (q) idx = idx.filter(i => list[i].t.toLowerCase().includes(q) || (admin && String(list[i].n) === q));
  const H = hiddenSet(), items = idx.slice((page - 1) * n, page * n).map(i => admin ? { ...list[i], hid: H.has(String(list[i].n)) || undefined } : list[i]);
  return { status: 200, body: { total: idx.length, page, pages: Math.ceil(idx.length / n), n, site: SITE.publicItems(pid).length, items, ...(params.get('c') === '1' ? { counts: countsOf(pid) } : {}) } };
}
// 손님 화면 종류·이야기 숫자(c=1): 빌드가 미리 쓴 숫자를 서버 목록(올린 엑셀·숨긴 글·홈페이지 손님 글까지)으로 고친다
const CNT = new Map();
export function countsOf(pid) {
  const D = data(String(pid)), hit = CNT.get(String(pid)); if (hit && hit.v === D.v) return hit.c;
  const c = { photo: 0, month: 0, best: 0, topics: {} };
  for (const i of order(String(pid), 'all', '', 'rec', 'show')) { const x = D.list[i]; if (x.p) c.photo++; if (x.m) c.month++; if (x.b) c.best++; for (const k of x.k || []) c.topics[k] = (c.topics[k] || 0) + 1; }
  CNT.set(String(pid), { v: D.v, c }); return c;
}

// ── 어드민 '스마트스토어 구매평 올리기': 스마트스토어 '리뷰 관리' 엑셀을 그대로 받아 서버 볼륨(site.mjs ssAdded)에 더한다 — 1분 안 반영
//   같은 리뷰글번호: 내용이 같으면 건너뜀, 바뀌었으면 새 내용으로. 블라인드된 글(전시상태 ≠ 정상)은 숨김. 홈페이지에 없는 상품·커버 단품 등은 뺀다(ss-map.json)
//   엑셀 파일 자체는 저장하지 않는다(주문번호가 들어 있음)
const SAME_KEYS = ['n', 'i', 'd', 's', 't', 'p', 'm', 'b', 'h', 'r'];
const canon = x => JSON.stringify(SAME_KEYS.map(k => x[k] ?? null));
function repoIndex() {
  const out = new Map();
  for (const f of (() => { try { return fs.readdirSync(DIR()); } catch { return []; } })()) {
    if (!/^\d+\.json$/.test(f)) continue;
    let a = []; try { a = JSON.parse(fs.readFileSync(path.join(DIR(), f), 'utf8')); } catch { a = []; }
    for (const x of a) out.set(String(x.n), { pid: +f.slice(0, -5), ...x });
  }
  return out;
}
export function ssUpload(buf, { file = '', user = {} } = {}) {
  const P = parseSs(buf, topicsOf);
  if (!P.rows) throw new SsError('엑셀에 구매평이 없습니다');
  const A = SITE.ssAdded(), items = { ...A.items }, blind = { ...A.blind }, repo = repoIndex(), at = new Date().toISOString();
  const res = { at, by: String(user.name || user.id || '').slice(0, 30), file: String(file || '').replace(/[\\/]/g, '').slice(0, 80), rows: P.rows,
    added: 0, changed: 0, same: 0, blind: 0, skipped: { ...P.skipped }, products: {}, from: '', to: '' };
  for (const { pid, rec } of P.recs) {
    const no = String(rec.n), cur = items[no] || repo.get(no), wasBlind = !!blind[no];
    delete blind[no];   // 블라인드가 풀린 글은 다시 보인다
    if (!res.from || rec.d < res.from) res.from = rec.d; if (!res.to || rec.d > res.to) res.to = rec.d;
    if (cur && cur.pid === pid && canon(cur) === canon(rec)) { if (wasBlind) res.changed++; else res.same++; continue; }
    items[no] = { pid, ...rec };
    if (cur) res.changed++; else { res.added++; res.products[pid] = (res.products[pid] || 0) + 1; }
  }
  let known = 0;
  for (const no of P.blind) if (items[no] || repo.has(no)) { known++; if (!blind[no]) { blind[no] = { at }; res.blind++; } }
  if (known) { const k = '블라인드·숨김', left = (res.skipped[k] || 0) - known; if (left > 0) res.skipped[k] = left; else delete res.skipped[k]; }
  SITE.ssAddedWrite({ items, blind, uploads: [res, ...A.uploads] });
  DATA.clear(); IDX.clear(); CNT.clear();
  return res;
}
// 어드민 표시: 올린 기록 · 가장 최근 스마트스토어 구매평 날짜(다음에 그 뒤부터 내려받으면 된다) · 상품 이름
export function ssInfo() {
  const A = SITE.ssAdded(), S = summary();
  let last = ''; for (const p of Object.values(S.products || {})) if (p.to > last) last = p.to;
  for (const x of Object.values(A.items)) if (x.d > last) last = x.d;
  return { uploads: A.uploads.slice(0, 10), last, added: Object.keys(A.items).length, names: ssMap().names };
}
// 어드민: 리뷰글번호로 한 건(BEST 로 올리기)
// 직접 넣은 글이 같은 내용의 스마트스토어 글 때문에 상품 페이지에서 빠졌는지(어드민 표시용)
export const manualDup = (pid, id) => data(String(pid)).dup.has(id);
export function one(pid, no) { const { list } = data(String(pid)); return list.find(x => String(x.n) === String(no)) || null; }
export const summaryOf = () => summary();
export const topicSets = () => topics();

// ── 쓰기: 구매 확인은 결제 주문 모듈이 한다(serve.mjs 가 connect 로 넣어 준다)
let ORDER = null;   // ({ o, t, no, tel }) → { moid, token, buyerName, items:[{id,name,opt}], can } | null
let NOTIFY = null;  // (review) → 관리자 알림
export function connect({ reviewOrder, notifyReview }) { ORDER = reviewOrder; NOTIFY = notifyReview; }
const LIM = new Map();
const limited = (ip, max) => { const now = Date.now(), a = (LIM.get(ip) || []).filter(t => now - t < 600e3); a.push(now); LIM.set(ip, a); if (LIM.size > 5000) LIM.clear(); return a.length > max; };
function readBody(req, max) {
  return new Promise((ok, no) => { const chunks = []; let n = 0; req.on('data', c => { n += c.length; if (n > max) { no(Object.assign(new Error('너무 큽니다'), { status: 413 })); req.destroy(); } else chunks.push(c); }); req.on('end', () => ok(Buffer.concat(chunks))); req.on('error', no); });
}
const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); res.end(JSON.stringify(body)); };
function verifyOut(o) {
  const done = new Set(SITE.all().filter(r => r.moid === o.moid).map(r => r.pid));
  return { o: o.moid, t: o.token, can: o.can, items: o.items.map(x => ({ pid: x.id, name: x.name, opt: x.opt || '', done: done.has(+x.id) })) };
}
async function handleWrite(req, res, p) {
  if (limited(p + '|' + clientIp(req), p === '/api/reviews/write' ? 6 : 15)) return json(res, 429, { error: '잠시 뒤 다시 시도해 주세요(10분에 몇 번까지만 됩니다).' });
  let d; try { d = JSON.parse((await readBody(req, 7 * 1024 * 1024)).toString('utf8')); } catch (e) { return json(res, e.status || 400, { error: e.status === 413 ? '사진이 너무 큽니다' : '요청 형식 오류' }); }
  if (!ORDER) return json(res, 503, { error: '지금은 구매평을 쓸 수 없습니다' });
  if (p === '/api/reviews/verify') {
    const o = ORDER({ o: d.o, t: d.t, no: d.no, tel: d.tel });
    if (!o) return json(res, 404, { error: '주문번호와 휴대폰 번호가 맞는 주문이 없습니다' });
    return json(res, 200, verifyOut(o));
  }
  let order = null;
  if (d.o || d.t) {
    order = ORDER({ o: d.o, t: d.t });
    if (!order) return json(res, 404, { error: '주문 정보를 찾을 수 없습니다' });
    if (!order.can) return json(res, 400, { error: '상품을 보낸 뒤부터 구매평을 쓸 수 있습니다' });
  }
  try {
    const r = SITE.add(d, order);
    DATA.delete(String(r.pid));
    console.log('[reviews] 새 구매평', r.id, r.pid, r.status, r.photos.length);
    try { if (NOTIFY) NOTIFY(r); } catch { /* 알림 실패는 무시 */ }
    return json(res, 200, { ok: true, id: r.id, status: r.status });
  } catch (e) { if (e instanceof SITE.ReviewError) return json(res, e.status, { error: e.message }); throw e; }
}
// serve.mjs 연결: 처리했으면 true
export async function handleReviews(req, res) {
  const u = new URL(req.url || '/', 'http://x');
  if (u.pathname !== '/api/reviews' && !u.pathname.startsWith('/api/reviews/')) return false;
  try {
    if (u.pathname.startsWith('/api/reviews/img/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const f = SITE.imgFile(decodeURIComponent(u.pathname.slice('/api/reviews/img/'.length)));
      if (!f) { res.writeHead(404, { 'Cache-Control': 'no-store' }); res.end(); return true; }
      const st = fs.statSync(f);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': st.size, 'Cache-Control': 'public, max-age=2592000, immutable', 'X-Robots-Tag': 'noindex' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(f).pipe(res);
      return true;
    }
    if ((u.pathname === '/api/reviews/verify' || u.pathname === '/api/reviews/write') && req.method === 'POST') { await handleWrite(req, res, u.pathname); return true; }
    if (u.pathname !== '/api/reviews') { json(res, 404, { error: '없는 요청' }); return true; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET' }); res.end(); return true; }
    const r = query(u.searchParams), body = JSON.stringify(r.body);
    res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': r.status === 200 ? 'public, max-age=60' : 'no-store', 'X-Robots-Tag': 'noindex' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) { console.error('[reviews]', e); if (!res.headersSent) json(res, 500, { error: '구매평을 불러오지 못했습니다' }); }
  return true;
}
export const _test = { reset: () => { SUM = null; TOP = null; DATA.clear(); IDX.clear(); CNT.clear(); HID = { m: -1, set: new Set() }; HSET = { key: '', set: new Set() }; JAM = { stamp: '', jam: null }; } };
