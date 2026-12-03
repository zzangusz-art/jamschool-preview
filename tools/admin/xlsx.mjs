// 아주 작은 엑셀(.xlsx) 만들기 — 의존성 없이(zip 은 직접, 압축은 node:zlib)
//   xlsx(시트이름, 행들, { widths }) → Buffer. 첫 행은 머리글(굵게·옅은 바탕, 고정)
//   글자는 모두 '텍스트' 칸으로 넣는다 → 전화번호·우편번호 앞자리 0 이 사라지지 않는다. 숫자(number)만 숫자 칸
import zlib from 'node:zlib';

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = buf => { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

export function zip(files) {
  const parts = [], central = []; let off = 0;
  const now = new Date(Date.now() + 9 * 3600e3);
  const dosTime = (now.getUTCHours() << 11) | (now.getUTCMinutes() << 5) | (now.getUTCSeconds() >> 1);
  const dosDate = ((now.getUTCFullYear() - 1980) << 9) | ((now.getUTCMonth() + 1) << 5) | now.getUTCDate();
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8'), raw = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, 'utf8');
    const comp = zlib.deflateRawSync(raw), crc = crc32(raw);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, name, comp); central.push(ch, name);
    off += lh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

// XML 에 쓸 수 없는 제어 문자는 빼고, &<>" 는 바꾼다
const x = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const col = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

export function xlsx(sheetName, rows, { widths = [] } = {}) {
  const sheetRows = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = `${col(ci)}${ri + 1}`;
    if (typeof v === 'number' && Number.isFinite(v) && ri > 0) return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr" s="${ri ? 2 : 1}"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const cols = widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="${NS}" xmlns:r="${RNS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${sheetRows}</sheetData></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="10"/><name val="맑은 고딕"/><family val="3"/></font><font><b/><sz val="10"/><name val="맑은 고딕"/><family val="3"/></font></fonts>`
    + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF2F6"/><bgColor indexed="64"/></patternFill></fill></fills>'
    + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
    + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const name = x(String(sheetName || 'Sheet1').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="${NS}" xmlns:r="${RNS}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
    { name: 'xl/styles.xml', data: styles },
  ]);
}

// ── 엑셀 읽기(첫 시트 → 행 배열, 칸은 모두 글자) — 스마트스토어 구매평 엑셀 올리기(tools/reviews/api.mjs ssUpload)가 쓴다
//   zip 목차(central directory)로 위치·크기를 찾는다(스마트스토어 파일은 로컬 머리에 크기가 0 인 data descriptor 방식).
//   압축은 저장(0)·deflate(8)만. 풀린 크기는 파일마다 maxOut 까지(압축 폭탄 막기)
export class XlsxError extends Error {}
const XE = m => { throw new XlsxError(m); };
export function unzip(buf, want, { maxOut = 80 * 1024 * 1024 } = {}) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) XE('엑셀 파일이 아닙니다');
  let e = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) XE('엑셀 파일이 아닙니다(.xlsx 만 올릴 수 있습니다)');
  const n = buf.readUInt16LE(e + 10), out = new Map(); let p = buf.readUInt32LE(e + 16);
  for (let k = 0; k < n; k++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) XE('엑셀 파일이 깨졌습니다');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lho = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl); p += 46 + nl + el + cl;
    if (!want(name)) continue;
    if (lho + 30 > buf.length || buf.readUInt32LE(lho) !== 0x04034b50) XE('엑셀 파일이 깨졌습니다');
    const at = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28), raw = buf.subarray(at, at + csize);
    if (raw.length !== csize) XE('엑셀 파일이 깨졌습니다');
    try { out.set(name, method === 0 ? raw : method === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: maxOut }) : XE('읽을 수 없는 압축 방식입니다')); }
    catch (err) { if (err instanceof XlsxError) throw err; XE('엑셀 파일을 풀지 못했습니다(너무 크거나 깨짐)'); }
  }
  return out;
}
const unx = s => s.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|(lt|gt|amp|quot|apos));/g, (m, hx, dc, nm) => hx ? String.fromCodePoint(parseInt(hx, 16)) : dc ? String.fromCodePoint(+dc) : { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[nm])
  .replace(/_x([0-9A-Fa-f]{4})_/g, (m, hx) => String.fromCharCode(parseInt(hx, 16)));
const txt = s => unx((s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').match(/<t\b[^>]*>[\s\S]*?<\/t>|<t\b[^>]*\/>/g) || []).map(t => t.replace(/^<t\b[^>]*>|<\/t>$|^<t\b[^>]*\/>$/g, '')).join(''));
const colIx = ref => { let n = 0; for (const c of String(ref).replace(/\d+$/, '')) n = n * 26 + (c.charCodeAt(0) - 64); return n - 1; };
export function readXlsx(buf) {
  const files = unzip(buf, nm => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(nm));
  const wb = (files.get('xl/workbook.xml') || XE('엑셀 파일이 아닙니다(통합 문서 없음)')).toString('utf8');
  const rid = (/<sheet\b[^>]*\br:id="([^"]+)"/.exec(wb) || [])[1], rels = (files.get('xl/_rels/workbook.xml.rels') || Buffer.alloc(0)).toString('utf8');
  const rel = (rels.match(/<Relationship\b[^>]*>/g) || []).find(t => (/\bId="([^"]*)"/.exec(t) || [])[1] === rid);
  let target = rel && (/\bTarget="([^"]+)"/.exec(rel) || [])[1];
  target = target ? (target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '')) : 'xl/worksheets/sheet1.xml';
  const sheet = (files.get(target) || XE('엑셀 첫 시트를 찾지 못했습니다')).toString('utf8');
  const ss = files.get('xl/sharedStrings.xml'), shared = ss ? (ss.toString('utf8').match(/<si\b[^>]*>[\s\S]*?<\/si>|<si\b[^>]*\/>/g) || []).map(txt) : [];
  const rows = [];
  for (const m of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = []; let ci = 0;
    for (const c of (m[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = c[1], ref = (/\br="([A-Z]+\d+)"/.exec(a) || [])[1], t = (/\bt="([^"]+)"/.exec(a) || [])[1] || 'n', body = c[2] || '';
      if (ref) ci = colIx(ref);
      const v = (/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body) || [])[1];
      const val = t === 's' ? (shared[+v] ?? '') : t === 'inlineStr' ? txt((/<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body) || ['', ''])[1]) : v == null ? '' : unx(v);
      r[ci++] = val;
    }
    const at = +(/\br="(\d+)"/.exec(m[1]) || [])[1];
    if (at > 0) rows[at - 1] = r; else rows.push(r);
  }
  return Array.from(rows, r => Array.from(r || [], v => v ?? ''));
}
