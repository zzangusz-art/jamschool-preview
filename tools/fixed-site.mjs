// 시험 전용: 서버 모듈이 읽는 content/site.json 을 고정 자료로 바꿔 끼운다(운영 코드에서는 쓰지 않는다)
//   content/site.json 은 관리자가 어드민에서 수시로 바꾸는 운영 값(옵션·가격·BEST 구매평)이라, 그대로 읽는 시험은 코드가 멀쩡해도 깨진다.
//   실제로 2026-12-07 BEST 구매평 추가로 구매평 시험이, 12-22 정착베개 옵션 추가로 결제·회원 시험이 실패했다.
//   서버 모듈이 이 파일을 처음 읽기 전에 부른다. 돌려주는 used() 는 고정 자료를 실제로 읽은 횟수 — 시험에서 0 이 아닌지 확인할 것
//   (서버가 읽는 방법이 바뀌어 운영 값으로 조용히 되돌아가는 일을 막는다).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'site.json');
export function fixSite(data) {
  const text = JSON.stringify(data), read = fs.readFileSync; let n = 0;
  fs.readFileSync = (f, ...a) => { if (typeof f !== 'string' || path.resolve(f) !== SITE) return read(f, ...a); n++; return text; };
  return { used: () => n };
}
// 주문 시험용: 정착베개(43)는 옵션 없는 39,900원 상품, 나머지는 data.js 처음 값(3단 29 는 옵션 상품)
export const ORDER_SITE = { products: { 43: { price: 39900, list: 89200 } }, opts: { 43: null } };
