// 잠스쿨 구글 노출 — 서치콘솔 '하루 단위' 실측(2026-12-10~, 구글 검색 화면 캡처 대신: 11-27 무렵부터 측정용 브라우저가 「로봇이 아닙니다」 화면에 막힘, 우회하지 않음)
//   node tools/monitor/gsc-day.mjs [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--date 실행일]
//   기본: 서치콘솔에 데이터가 들어온 마지막 날짜까지, 그 전 6일을 다시 읽는다(서치콘솔은 2~3일 늦게 채워지고 며칠 동안 숫자가 바뀜)
//   처음 채우기: --from 2026-10-30
// 저장(날짜 = 서치콘솔 '데이터 날짜', 미국 태평양 시간 기준):
//   측정/서치콘솔/일별.csv    date,clicks,impr,ctr,pos         — 사이트 전체
//   측정/서치콘솔/검색어.csv  date,query,clicks,impr,ctr,pos   — 그날 노출된 검색어 전부
//   측정/AI검색/추이.csv       engine=google, kind=gsc 행(queries.json 24개) — 그날 같은 검색어(띄어쓰기 무시)로 노출 1회 이상이면 site=1, rank=평균 게재순위(반올림)
//   측정/서치콘솔/<실행일>-실적.png 화면 한 장(근거)
// 브라우저: 여러 홈페이지가 함께 쓰는 캡처용 크롬 프로필(구글 로그인, 바탕화면/하나회원권 홈페이지/측정/AI검색/.chrome-profile)과 같은 잠금 파일.
//   다른 캡처가 돌면 끝날 때까지 기다린다. 읽기만 한다. 같은 틀: 7. 창업미디어/tools/ai-visibility/gsc-day.mjs
import fs from 'node:fs';
import path from 'node:path';
import { AI_DIR, CFG, MEASURE, PROJECT, addDays, arg, findChrome, kstDate, readCsv, writeRows } from './lib.mjs';

const { default: puppeteer } = await import('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = s => console.log(`[${new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 19)}] ${s}`);
const ymd = d => d.replace(/-/g, '');
const RUN = arg('date', kstDate());
const DIR = path.join(MEASURE, '서치콘솔'); fs.mkdirSync(DIR, { recursive: true });
const RID = 'https://jamschool.kr/';
const START = '2026-10-30';   // 추이.csv 측정 첫날
const norm = s => String(s).replace(/\s+/g, '').toLowerCase();
const HANA_AI = path.join(path.resolve(PROJECT, '..', '..', '..'), '하나회원권 홈페이지', '측정', 'AI검색');
const PROFILE = path.join(HANA_AI, '.chrome-profile'), LOCK = path.join(HANA_AI, '.capture.lock');

// 잠금(하나회원권·미래애드원·창업가이드 등과 공용)
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (let i = 0; ; i++) {
  let pid = 0; try { pid = Number(fs.readFileSync(LOCK, 'utf8')); } catch { }
  if (!pid || pid === process.pid || !alive(pid)) break;
  if (i === 0) log(`다른 캡처가 실행 중(pid ${pid}) — 기다림`);
  if (i >= 120) { log('2시간 기다려도 끝나지 않아 종료'); process.exit(1); }
  await sleep(60000);
}
fs.writeFileSync(LOCK, String(process.pid));
process.on('exit', () => { try { if (Number(fs.readFileSync(LOCK, 'utf8')) === process.pid) fs.unlinkSync(LOCK); } catch { } });

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: false, userDataDir: PROFILE, defaultViewport: { width: 1440, height: 1100 }, args: ['--window-size=1460,1000', '--lang=ko-KR', '--no-first-run', '--no-default-browser-check'] });
const page = await browser.newPage();
const num = s => { const t = String(s).replace(/,/g, '').trim(); const m = t.match(/^([\d.]+)\s*(천|만)?$/); return m ? +m[1] * (m[2] === '만' ? 1e4 : m[2] === '천' ? 1e3 : 1) : NaN; };
async function open(from, to, breakdown) {
  await page.goto(`https://search.google.com/search-console/performance/search-analytics?resource_id=${encodeURIComponent(RID)}&start_date=${ymd(from)}&end_date=${ymd(to)}&metrics=CLICKS%2CIMPRESSIONS%2CCTR%2CPOSITION&breakdown=${breakdown}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 12; i++) { await sleep(1500); if (await page.evaluate(() => /총 노출수|Total impressions/.test(document.body.innerText))) break; }
  await sleep(2500); await page.keyboard.press('Escape').catch(() => { });
  if (/accounts\.google\.com|signin/i.test(page.url())) throw new Error('구글 로그인 필요(캡처용 크롬 프로필)');
  if (!await page.evaluate(() => /총 노출수|Total impressions/.test(document.body.innerText))) throw new Error('서치콘솔 실적 화면을 읽지 못함(권한 또는 로딩)');
}
// 표를 모든 쪽 넘겨 가며 읽는다: { name, clicks, imp, ctr(%), pos }
async function readTable() {
  const rows = [], seen = new Set();
  for (let pg = 0; pg < 80; pg++) {
    const got = await page.evaluate(() => {
      const t = [...document.querySelectorAll('table')].map(t => ({ t, n: t.querySelectorAll('tbody tr').length })).sort((a, b) => b.n - a.n)[0];
      return t ? [...t.t.querySelectorAll('tbody tr')].map(r => [...r.querySelectorAll('td')].map(td => td.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean)) : [];
    });
    let added = 0;
    for (const c of got) {
      if (c.length < 5) continue;
      const k = c.join('|'); if (seen.has(k)) continue; seen.add(k); added++;
      const [name, clicks, imp, ctr, pos] = [c[0], ...c.slice(-4)];
      rows.push({ name, clicks: num(clicks), imp: num(imp), ctr: parseFloat(String(ctr).replace('%', '')), pos: parseFloat(pos) });
    }
    const next = await page.$('[aria-label="다음 페이지"]:not([aria-disabled="true"]):not([disabled]), [aria-label="Next page"]:not([aria-disabled="true"]):not([disabled])');
    if (!next || !added) break;
    await next.click().catch(() => { }); await sleep(1500);
  }
  return rows;
}
const parseDate = s => { const m = s.match(/(\d{2,4})\.\s*(\d{1,2})\.\s*(\d{1,2})/); return m ? `${m[1].length === 2 ? '20' + m[1] : m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };

// csv: 날짜 단위로 갈아 끼움
const cell = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
function upsert(f, head, dates, newLines) {
  let ls = []; try { ls = fs.readFileSync(f, 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/).slice(1).filter(Boolean); } catch { }
  const ds = new Set(dates);
  const all = [...ls.filter(l => !ds.has(l.slice(0, 10))), ...newLines].sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)));
  fs.writeFileSync(f, '﻿' + [head, ...all].join('\n') + '\n', 'utf8');
}

let err = null, days = [];
const perDay = {};
try {
  // 1) 날짜별(사이트 전체) — 데이터가 들어온 마지막 날짜를 알아낸다
  await open('2026-10-29', addDays(RUN, -1), 'date');
  days = (await readTable()).map(r => ({ d: parseDate(r.name), ...r })).filter(x => x.d).sort((a, b) => a.d.localeCompare(b.d));
  if (!days.length) throw new Error('날짜별 표를 읽지 못함');
  const last = arg('to', days.at(-1).d);
  const from = arg('from', addDays(last, -6));
  await page.screenshot({ path: path.join(DIR, `${RUN}-실적.png`) }).catch(() => { });
  upsert(path.join(DIR, '일별.csv'), 'date,clicks,impr,ctr,pos', days.map(x => x.d), days.map(x => [x.d, x.clicks, x.imp, x.ctr, x.pos].join(',')));
  log(`일별 ${days.length}일 저장(${days[0].d}~${days.at(-1).d})`);
  // 2) 하루씩 검색어별
  for (let d = from; d <= last; d = addDays(d, 1)) {
    await open(d, d, 'query');
    perDay[d] = await readTable();
    log(`${d} 검색어 ${perDay[d].length}개 · 노출 ${perDay[d].reduce((a, x) => a + (x.imp || 0), 0)}`);
  }
} catch (e) { err = String(e.message || e).slice(0, 240); log('오류: ' + err); await page.screenshot({ path: path.join(DIR, `${RUN}-오류.png`) }).catch(() => { }); }
await browser.close();

const pulled = Object.keys(perDay).sort();
if (pulled.length) {
  upsert(path.join(DIR, '검색어.csv'), 'date,query,clicks,impr,ctr,pos', pulled,
    pulled.flatMap(d => perDay[d].map(r => [d, cell(r.name), r.clicks, r.imp, r.ctr, r.pos].join(','))));
  // 추이.csv: 측정 시작일 이후 날짜의 google 행(예전 검색 화면 '차단' 행 포함)을 서치콘솔 판정으로 갈아 끼운다
  for (const d of pulled.filter(d => d >= START)) {
    writeRows(d, ['google'], CFG.queries.map(x => {
      const hit = perDay[d].find(r => norm(r.name) === norm(x.q) && r.imp >= 1);
      return { date: d, engine: 'google', kind: 'gsc', query: x.q, type: x.type, site: !!hit, mall: false, brand: false, rank: hit ? Math.round(hit.pos) : null, competitors: [], blocked: false, error: '' };
    }));
  }
  const lastD = pulled.at(-1), on = CFG.queries.filter(x => perDay[lastD].some(r => norm(r.name) === norm(x.q) && r.imp >= 1)).map(x => x.q);
  const summary = { run: RUN, from: pulled[0], to: lastD, queriesOn: on, total: CFG.queries.length, dayImpr: perDay[lastD].reduce((a, x) => a + (x.imp || 0), 0), dayQueries: perDay[lastD].length, error: err };
  fs.writeFileSync(path.join(DIR, `${RUN}-하루.json`), JSON.stringify(summary, null, 1), 'utf8');
  console.log(`구글(서치콘솔) 데이터 ${pulled[0]}~${lastD} 저장 · ${lastD} 관리 질의 노출 ${on.length}/${CFG.queries.length}${on.length ? ': ' + on.join(', ') : ''}`);
}
if (err || !pulled.length) process.exit(1);
