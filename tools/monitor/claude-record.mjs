// Claude 주 1회 직접 캡처 결과를 판정해 추이.csv 에 넣는다(2026-12-10~)
//   node tools/monitor/claude-record.mjs [--date YYYY-MM-DD]
// 왜 직접 캡처: 측정용 브라우저(자동 조작)는 claude.ai 확인 화면에 막히고, API 측정은 ANTHROPIC_API_KEY 가 있을 때만(ai-check.mjs 가 매일 kind=api 로 잼).
//   그래서 주 1회(예약 작업 jamschool-claude-weekly) 사람이 쓰는 크롬의 claude.ai 에서 queries.json 의 chat:true 질문 12개를 직접 묻고 화면·답변을 남긴다.
// 입력: 측정/AI검색/<날짜>/claude_<질문>.txt — 첫 줄 '질문: …', 그다음 답변 본문, 마지막에 '[출처]' 아래 한 줄에 하나씩 '제목 주소'
//       claude_<질문>.png 또는 .jpg — 답변 화면(있으면)
// 판정: lib.mjs judge(ai-check 의 API 판정과 같음) — 공식 홈(jamschool.kr)·공식몰/스마트스토어·상호 언급·경쟁사·우리 링크 순서
// 결과: 추이.csv 의 그날 claude·capture 행을 갈아 끼우고(API 행은 그대로) <날짜>/claude-result.json 을 남긴다.
import fs from 'node:fs';
import path from 'node:path';
import { AI_DIR, CFG, arg, judge, kstDate, safe, writeRows } from './lib.mjs';

const date = arg('date', kstDate());
const dir = path.join(AI_DIR, date);
const QS = CFG.queries.filter(x => x.chat);
const res = QS.map(x => {
  const f = path.join(dir, `claude_${safe(x.q)}.txt`);
  const base = { date, engine: 'claude', kind: 'capture', query: x.q, type: x.type, file: path.basename(f) };
  if (!fs.existsSync(f)) return { ...base, missing: true };
  const t = fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
  const [body, src = ''] = t.split(/\n\[출처\]\s*\n/);
  const text = body.replace(/^질문:.*\n/, '');
  const links = [...src.matchAll(/^(?:\d+\.\s*)?(.*?)\s*(https?:\/\/\S+)\s*$/gm)].map(m => ({ title: m[1], url: m[2] }))
    .concat([...text.matchAll(/https?:\/\/[^\s)\]]+/g)].map(m => ({ title: '', url: m[0] })))
    .filter(l => !/claude\.ai|anthropic\.com/.test(l.url));
  return { ...base, ...judge(text, links, x.q), blocked: false, error: '', png: ['.png', '.jpg'].some(e => fs.existsSync(f.replace(/\.txt$/, e))), links: links.length };
});
const got = res.filter(r => !r.missing);
if (!got.length) { console.log(`Claude ${date}: 측정 파일이 없음(${dir}\\claude_*.txt)`); process.exit(1); }
fs.writeFileSync(path.join(dir, 'claude-result.json'), JSON.stringify(res, null, 1), 'utf8');
writeRows(date, ['claude'], got, ['capture']);
console.log(`Claude ${date}(직접 캡처): 측정 ${got.length}/${QS.length} · 공식 홈 ${got.filter(r => r.site).length} · 공식몰·스마트스토어 ${got.filter(r => r.mall).length} · 상호 언급 ${got.filter(r => r.brand).length}`
  + (got.some(r => r.site) ? `\n  공식 홈 나온 질문: ${got.filter(r => r.site).map(r => r.query).join(', ')}` : '')
  + (res.some(r => r.missing) ? `\n  못 잰 질문: ${res.filter(r => r.missing).map(r => r.query).join(', ')}` : ''));
