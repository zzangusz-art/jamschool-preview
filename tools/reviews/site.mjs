// 손님이 홈페이지에서 쓴 구매평 — 저장: DATA_DIR/reviews/site.json(글) · DATA_DIR/reviews/img/(사진). 저장소(GitHub)가 아니라 서버 볼륨이라 바로 반영된다
//   이 홈페이지는 회원가입 없이 비회원 주문만 받는다. 그래서
//     · 홈페이지에서 산 손님: 주문번호+휴대폰(또는 주문 조회 주소)으로 구매 확인 → 바로 게시('홈페이지 구매' 표시), 주문 상품마다 한 번
//     · 공식몰 회원·스마트스토어 등 다른 곳에서 산 손님: 구매처·이름을 받고 '승인 대기' → 관리자가 게시
//   이름은 가려서 보인다(김*수). 사진은 손님 브라우저가 줄인 JPEG 만 받는다(최대 3장, 장당 1.5MB)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { clean as ssClean } from './ss-rows.mjs';   // 전화번호·메일·주소 링크 가리기(스마트스토어 엑셀과 같은 규칙)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = () => process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'reviews') : (process.env.SITE_REVIEWS_DIR || path.join(ROOT, '.data', 'reviews'));
const FILE = () => path.join(DIR(), 'site.json'), IMG = () => path.join(DIR(), 'img');
export class ReviewError extends Error { constructor(m, status = 400) { super(m); this.status = status; } }
const bad = (m, s) => { throw new ReviewError(m, s); };
export const SOURCES = { site: '홈페이지', mall: '이전 공식몰(jamschool.co.kr)', smartstore: '네이버 스마트스토어', etc: '그 밖의 판매처' };
export const STATUS = { shown: '게시', pending: '승인 대기', hidden: '숨김' };

let CACHE = { m: -1, list: [] }, VER = 0;   // VER: 이 서버가 고친 횟수(파일 시각이 같아도 목록 캐시를 새로)
export function all() {
  let m = 0; try { m = fs.statSync(FILE()).mtimeMs; } catch { m = 0; }
  if (m !== CACHE.m) { let a = []; try { a = JSON.parse(fs.readFileSync(FILE(), 'utf8')); } catch { a = []; } CACHE = { m, list: Array.isArray(a) ? a : [] }; }
  return CACHE.list;
}
export const version = () => `${(all(), CACHE.m)}.${(ssState(), SSC.m)}.${(ssAdded(), SAC.m)}.${(manualAll(), MAC.m)}.${VER}`;
function write(list) {
  fs.mkdirSync(DIR(), { recursive: true });
  const tmp = `${FILE()}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(list, null, 1)); fs.renameSync(tmp, FILE());
  CACHE = { m: -1, list: [] }; VER++;
}
const mask = s => { s = String(s || '').replace(/\s+/g, ''); const a = [...s]; return a.length <= 1 ? (a[0] || '') + '*' : a.length === 2 ? a[0] + '*' : a[0] + '*'.repeat(a.length - 2) + a[a.length - 1]; };
const clean = (s, max) => String(s ?? '').normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const newId = () => 'R' + new Date(Date.now() + 9 * 3600e3).toISOString().replace(/\D/g, '').slice(0, 14) + crypto.randomBytes(3).toString('hex').toUpperCase();

// 사진: data:image/jpeg;base64,... → img/<글번호>-<n>.jpg (다 확인한 뒤에 쓴다 — 한 장이라도 틀리면 아무것도 안 씀)
//   사진 주소는 30일 동안 바뀌지 않는다고 알려 주므로(immutable) 한 번 쓴 파일 이름은 다른 사진에 다시 쓰지 않는다
function savePhotos(id, photos) {
  const bufs = (Array.isArray(photos) ? photos : []).slice(0, 3).map(d => {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(d || ''));
    if (!m) bad('사진은 JPG 로 올려 주세요');
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length > 1.5 * 1024 * 1024) bad('사진이 너무 큽니다(장당 1.5MB까지)');
    if (buf[0] !== 0xff || buf[1] !== 0xd8) bad('사진 형식을 확인해 주세요');
    return buf;
  });
  if (bufs.length) fs.mkdirSync(IMG(), { recursive: true });
  return bufs.map((buf, k) => { const name = `${id}-${k + 1}.jpg`; fs.writeFileSync(path.join(IMG(), name), buf); return name; });
}
const rmPhotos = names => { for (const n of names) { if (imgFile(n)) { try { fs.unlinkSync(path.join(IMG(), n)); } catch { /* 이미 없음 */ } } } };
export function imgFile(name) {
  if (!/^R\d{14}[0-9A-F]{6}-[1-3]\.jpg$/.test(String(name || ''))) return null;
  const f = path.join(IMG(), name); return fs.existsSync(f) ? f : null;
}

// 쓰기. order = 구매 확인된 주문({ moid, items:[{id}], buyerName }) 또는 null
export function add(d, order) {
  const pid = +d.pid, stars = Math.round(+d.stars), text = clean(d.text, 1000);
  if (!(pid > 0)) bad('상품을 골라 주세요');
  if (!(stars >= 1 && stars <= 5)) bad('별점을 골라 주세요');
  if ([...text].length < 10) bad('구매평은 10자 이상 써 주세요');
  const list = all();
  let src = 'site', name = '', verified = false, opt = '';
  if (order) {
    const it = order.items.find(x => +x.id === pid); if (!it) bad('이 주문에 없는 상품입니다');
    if (list.some(r => r.moid === order.moid && r.pid === pid && r.status !== 'deleted')) bad('이 상품은 이미 구매평을 쓰셨습니다');
    name = mask(order.buyerName); verified = true; opt = clean(it.opt, 80);
  } else {
    src = SOURCES[d.src] && d.src !== 'site' ? d.src : bad('어디서 사셨는지 골라 주세요');
    const nm = clean(d.name, 10); if ([...nm].length < 2) bad('이름(별명)을 2자 이상 적어 주세요');
    name = mask(nm);
  }
  const id = newId(), photos = savePhotos(id, d.photos);
  const r = { id, pid, stars, text, photos, name, src, verified, ...(order ? { moid: order.moid } : {}), ...(opt ? { opt } : {}), status: verified ? 'shown' : 'pending', at: new Date().toISOString() };
  write([r, ...list]);
  return r;
}
export function update(id, d, user) {
  const list = all().map(r => ({ ...r })), r = list.find(x => x.id === id); if (!r) bad('구매평을 찾을 수 없습니다', 404);
  if (d.status != null) { if (!STATUS[d.status]) bad('상태를 확인해 주세요'); r.status = d.status; r.by = user.id; r.changedAt = new Date().toISOString(); }
  if (d.reply != null) { const t = clean(d.reply, 500); r.reply = t ? { text: t, at: new Date().toISOString(), by: user.name || user.id } : undefined; }
  write(list); return r;
}
// 손님 화면용(구매평 모아 보기 카드와 같은 모양): w = 홈페이지 구매평, v = 구매 확인, src = 구매처 이름, ps = 사진 여러 장, rp = 판매자 답글
export function publicItems(pid) {
  return all().filter(r => r.pid === +pid && r.status === 'shown').map(r => ({
    n: r.id, i: r.name, d: r.at.slice(0, 10), s: r.stars, t: r.text, w: 1, ...(r.verified ? { v: 1 } : { src: SOURCES[r.src] || '' }),
    ...(r.opt ? { o: r.opt } : {}), ...(r.photos.length ? { p: `/api/reviews/img/${r.photos[0]}`, ps: r.photos.map(f => `/api/reviews/img/${f}`) } : {}), ...(r.reply ? { rp: r.reply.text } : {}),
  }));
}
export const counts = () => { const c = { shown: 0, pending: 0, hidden: 0 }; for (const r of all()) c[r.status] = (c[r.status] || 0) + 1; return c; };

// ── 스마트스토어(가져온) 구매평 관리: 숨기기·잠스쿨 답글 — DATA_DIR/reviews/ss-admin.json(서버 볼륨, 배포 없이 바로 반영)
//   { hidden: { <리뷰글번호>: { at, by } }, reply: { <리뷰글번호>: { text, at, by } } }
//   예전 방식(content/reviews/hidden.json 커밋)도 그대로 함께 본다(api.mjs hiddenSet)
const SSF = () => path.join(DIR(), 'ss-admin.json');
let SSC = { m: -1, d: { hidden: {}, reply: {} } };
export function ssState() {
  let m = 0; try { m = fs.statSync(SSF()).mtimeMs; } catch { m = 0; }
  if (m !== SSC.m) {
    let d = {}; try { d = JSON.parse(fs.readFileSync(SSF(), 'utf8')); } catch { d = {}; }
    SSC = { m, d: { hidden: d && typeof d.hidden === 'object' && d.hidden ? d.hidden : {}, reply: d && typeof d.reply === 'object' && d.reply ? d.reply : {} } };
  }
  return SSC.d;
}
function ssWrite(d) {
  fs.mkdirSync(DIR(), { recursive: true });
  const tmp = `${SSF()}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(d, null, 1)); fs.renameSync(tmp, SSF());
  SSC = { m: -1, d: { hidden: {}, reply: {} } }; VER++;
}
const ssNo = no => /^\d{5,}$/.test(String(no || '')) ? String(no) : bad('스마트스토어 구매평 번호를 확인해 주세요');
export function ssHide(no, hide, user) {
  no = ssNo(no); const d = ssState(), next = { hidden: { ...d.hidden }, reply: { ...d.reply } };
  if (hide) next.hidden[no] = { at: new Date().toISOString(), by: user.id }; else delete next.hidden[no];
  ssWrite(next); return { no, hidden: !!hide };
}
export function ssReply(no, text, user) {
  no = ssNo(no); const t = clean(text, 500), d = ssState(), next = { hidden: { ...d.hidden }, reply: { ...d.reply } };
  if (t) next.reply[no] = { text: t, at: new Date().toISOString(), by: user.name || user.id }; else delete next.reply[no];
  ssWrite(next); return { no, reply: t };
}
// ── 어드민에서 올린 스마트스토어 구매평 엑셀(api.mjs ssUpload) — DATA_DIR/reviews/ss-added.json(서버 볼륨, 배포 없이 바로 반영)
//   { items: { <리뷰글번호>: { pid, n, i, d, s, t, p?, m?, b?, h?, r?, k? } }   저장소(content/reviews)에 없는 글 + 내용이 바뀐 글(새 내용으로 덮음)
//     blind: { <리뷰글번호>: { at } }                                            스마트스토어에서 블라인드된 글(숨김)
//     uploads: [ { at, by, file, rows, added, changed, same, blind, skipped, products, from, to } ] }   올린 기록(최근 30번)
const SAF = () => path.join(DIR(), 'ss-added.json');
let SAC = { m: -1, d: { items: {}, blind: {}, uploads: [] } };
export function ssAdded() {
  let m = 0; try { m = fs.statSync(SAF()).mtimeMs; } catch { m = 0; }
  if (m !== SAC.m) {
    let d = {}; try { d = JSON.parse(fs.readFileSync(SAF(), 'utf8')); } catch { d = {}; }
    const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    SAC = { m, d: { items: obj(d && d.items), blind: obj(d && d.blind), uploads: Array.isArray(d && d.uploads) ? d.uploads : [] } };
  }
  return SAC.d;
}
export function ssAddedWrite(d) {
  fs.mkdirSync(DIR(), { recursive: true });
  const tmp = `${SAF()}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify({ items: d.items, blind: d.blind, uploads: d.uploads.slice(0, 30) })); fs.renameSync(tmp, SAF());
  SAC = { m: -1, d: { items: {}, blind: {}, uploads: [] } }; VER++;
}
// ── 잠스쿨이 어드민에서 한 건씩 직접 넣은 구매평(전화·카톡·매장에서 받은 후기, 엑셀로 옮기지 못한 글 등) — DATA_DIR/reviews/manual.json(서버 볼륨, 배포 없이 바로 반영)
//   [ { id, pid, stars, text, day:'YYYY-MM-DD', name, src, srcText?, month?, photos[], status:'shown'|'hidden', reply?, at, by, changedAt?, changedBy? } ]
//   상품 페이지에서는 스마트스토어 글과 같은 추천순 자리에 섞인다(api.mjs data). 같은 내용의 스마트스토어 글이 엑셀로 들어오면 직접 넣은 글은 빠진다
export const MAN_SRC = { smartstore: '네이버 스마트스토어', mall: '이전 공식몰', site: '홈페이지', etc: '그 밖의 곳(직접 적기)', none: '구매처 표시 안 함' };
const MANF = () => path.join(DIR(), 'manual.json');
let MAC = { m: -1, list: [] };
export function manualAll() {
  let m = 0; try { m = fs.statSync(MANF()).mtimeMs; } catch { m = 0; }
  if (m !== MAC.m) { let a = []; try { a = JSON.parse(fs.readFileSync(MANF(), 'utf8')); } catch { a = []; } MAC = { m, list: Array.isArray(a) ? a : [] }; }
  return MAC.list;
}
function manualWrite(list) {
  fs.mkdirSync(DIR(), { recursive: true });
  const tmp = `${MANF()}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(list, null, 1)); fs.renameSync(tmp, MANF());
  MAC = { m: -1, list: [] }; VER++;
}
const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const manualSrcName = r => r.src === 'etc' ? (r.srcText || '') : r.src === 'none' ? '' : (MAN_SRC[r.src] || '');
// 새 글·고치기 공통 확인. 이름에 '*' 가 있으면 이미 가린 이름(스마트스토어 oys6*** 등)이라 그대로, 없으면 가린다(김잠스 → 김*스)
function manualFields(d) {
  const pid = +d.pid, stars = Math.round(+d.stars), text = clean(ssClean(d.text, 2000), 2000), day = String(d.day || '').trim();
  if (!(pid > 0)) bad('상품을 골라 주세요');
  if (!(stars >= 1 && stars <= 5)) bad('별점을 골라 주세요');
  if ([...text].length < 2) bad('구매평 내용을 적어 주세요');
  const t = Date.parse(day + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(t) || new Date(t).toISOString().slice(0, 10) !== day || day < '2015-01-01') bad('글 날짜를 확인해 주세요');
  if (day > kstDay()) bad('글 날짜가 오늘보다 뒤입니다');
  const src = Object.hasOwn(MAN_SRC, d.src) ? d.src : bad('구매처를 골라 주세요');
  const srcText = src === 'etc' ? clean(d.srcText, 20) : '';
  if (src === 'etc' && !srcText) bad('구매처 이름을 적어 주세요(예: 쿠팡)');
  const nm = clean(d.name, 20).replace(/\s+/g, '');
  if (!nm) bad('작성자 이름(별명)을 적어 주세요');
  return { pid, stars, text, day, src, ...(srcText ? { srcText } : {}), name: nm.includes('*') ? nm : mask(nm), ...(d.month ? { month: true } : {}) };
}
export function manualAdd(d, user) {
  const f = manualFields(d), id = newId();
  const r = { id, ...f, photos: savePhotos(id, d.photos), status: 'shown', at: new Date().toISOString(), by: user.id };
  manualWrite([r, ...manualAll()]);
  return r;
}
// d.status('shown'|'hidden') · d.reply(빈 글 = 지움) · d.edit(글 고치기: 위 칸 전부 + keep[남길 사진 이름] + photos[새 사진])
export function manualUpdate(id, d, user) {
  const list = manualAll().map(r => ({ ...r })), i = list.findIndex(x => x.id === id); if (i < 0) bad('구매평을 찾을 수 없습니다', 404);
  let r = list[i], gone = [];
  if (d.status != null) { if (d.status !== 'shown' && d.status !== 'hidden') bad('상태를 확인해 주세요'); r.status = d.status; }
  if (d.reply != null) { const t = clean(d.reply, 500); if (t) r.reply = { text: t, at: new Date().toISOString(), by: user.name || user.id }; else delete r.reply; }
  if (d.edit) {
    const f = manualFields(d), keep = r.photos.filter(n => (Array.isArray(d.keep) ? d.keep : []).includes(n)), add = Array.isArray(d.photos) ? d.photos : [];
    if (keep.length + add.length > 3) bad('사진은 3장까지입니다');
    const photos = [...keep, ...savePhotos(newId(), add)];   // 새 사진은 새 이름으로(바뀐 사진이 예전 사진 주소로 남지 않게)
    gone = r.photos.filter(n => !photos.includes(n));
    const { month: _m, srcText: _s, ...rest } = r;
    r = { ...rest, ...f, photos, changedAt: new Date().toISOString(), changedBy: user.id };
  }
  list[i] = r; manualWrite(list); rmPhotos(gone);
  return r;
}
export function manualDelete(id) {
  const list = manualAll(), r = list.find(x => x.id === id); if (!r) bad('구매평을 찾을 수 없습니다', 404);
  manualWrite(list.filter(x => x.id !== id)); rmPhotos(r.photos);
  return r;
}
// 손님 화면용(스마트스토어 글과 같은 모양 + a = 잠스쿨이 직접 넣은 글)
export function manualPublic(pid) {
  return manualAll().filter(r => r.pid === +pid && r.status === 'shown').map(r => {
    const s = manualSrcName(r);
    return { n: r.id, i: r.name, d: r.day, s: r.stars, t: r.text, a: 1, ...(s ? { src: s } : {}), ...(r.month ? { m: 1 } : {}),
      ...(r.photos.length ? { p: `/api/reviews/img/${r.photos[0]}`, ps: r.photos.map(f => `/api/reviews/img/${f}`) } : {}), ...(r.reply ? { rp: r.reply.text } : {}) };
  });
}
export const _test = { mask, DIR };
