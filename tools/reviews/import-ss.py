# 네이버 스마트스토어 구매평 엑셀 → 홈페이지 구매평 데이터(content/reviews/<상품번호>.json, summary.json)
#   python tools/reviews/import-ss.py <엑셀 폴더> [--stats]            전부 다시 정리(폴더의 엑셀만으로 새로 만든다)
#   python tools/reviews/import-ss.py --add <엑셀 파일·폴더> [...]       지금 데이터에 더하기(같은 리뷰글번호는 새 내용으로, 블라인드된 글은 뺀다)
#     어드민 '구매평 관리 › 스마트스토어 구매평 올리기'는 같은 규칙(tools/reviews/ss-rows.mjs)으로 서버 볼륨에 바로 더한다 — 이 스크립트는 저장소 데이터(빌드에 미리 그림)
#   - 스마트스토어 '리뷰 관리 › 엑셀 다운로드' 파일(열: 상품번호·상품명·리뷰구분·구매자평점·포토/영상·리뷰상세내용·…·리뷰글번호·관련리뷰상세내용·전시상태·베스트리뷰)
#   - 같은 리뷰(리뷰글번호)는 한 번만, 블라인드·content/reviews/hidden.json 에 적은 리뷰글번호는 뺀다
#   - 스마트스토어 상품번호 → 홈페이지 상품 번호(content/reviews/ss-map.json, 서버와 함께 씀). 위탁 판매 상품(체온계·비데 등)과 홈페이지에 없는 상품(커버 단품·전기매트 등)은 뺀다
#   - 주제 분류는 content/reviews/topics.json(글에 그 말이 들어 있으면 그 주제). 주문번호·이름은 저장하지 않는다(아이디는 스마트스토어가 가린 그대로)
import sys, os, re, json, glob, collections, datetime
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(SITE, 'content', 'reviews')
PHOTO_BASE = 'https://phinf.pstatic.net/checkout.phinf/'

SS_MAP = {k: int(v) for k, v in json.load(open(os.path.join(OUT, 'ss-map.json'), encoding='utf-8'))['map'].items()}
COLS = ['상품번호', '상품명', '리뷰구분', '구매자평점', '포토/영상', '리뷰상세내용', '리뷰도움수', '등록자', '리뷰등록일', '리뷰글번호', '관련리뷰글번호', '관련리뷰상세내용', '전시상태', '베스트리뷰']

def clean(t, n=4000):
    t = str(t or '').replace('\r\n', '\n').replace('\r', '\n')
    t = re.sub(r'[​-‏  ﻿]', '', t)
    t = re.sub(r'https?://\S+|www\.\S+', '', t)
    t = re.sub(r'01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}', '(전화번호 가림)', t)
    t = re.sub(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '(메일 가림)', t)
    t = re.sub(r'[ \t]+', ' ', t)
    t = re.sub(r' *\n *', '\n', t)
    t = re.sub(r'\n{3,}', '\n\n', t)
    return t.strip()[:n]

def main():
    args, stats, add = [a for a in sys.argv[1:] if not a.startswith('--')], '--stats' in sys.argv, '--add' in sys.argv
    if not args: print('사용: import-ss.py <엑셀 폴더> | --add <엑셀 파일·폴더> ...'); sys.exit(1)
    topics = json.load(open(os.path.join(OUT, 'topics.json'), encoding='utf-8'))
    T = {k: re.compile(v['re']) for k, v in topics['topics'].items()}
    hidden = set(json.load(open(os.path.join(OUT, 'hidden.json'), encoding='utf-8'))) if os.path.exists(os.path.join(OUT, 'hidden.json')) else set()
    rows, files = {}, []
    for a in (args if add else args[:1]): files += sorted(glob.glob(os.path.join(a, '*.xlsx'))) if os.path.isdir(a) else [a]
    if not files: print('엑셀 파일이 없습니다', args); sys.exit(2)
    for f in files:
        ws = openpyxl.load_workbook(f, read_only=True).worksheets[0]
        ws.reset_dimensions()   # 2026-12 스마트스토어 파일은 크기 표시가 A1 뿐이라 그대로 읽으면 첫 칸만 나온다
        it = ws.iter_rows(values_only=True); head = [str(h or '').strip() for h in next(it)]
        ix = {c: head.index(c) for c in COLS if c in head}
        miss = [c for c in COLS if c not in ix]
        if miss: print('열이 없음', os.path.basename(f), miss); sys.exit(2)
        for r in it:
            no = str(r[ix['리뷰글번호']] or '').strip()
            if no: rows[no] = {c: r[ix[c]] for c in COLS}
    out, skipped = collections.defaultdict(list), collections.Counter()
    old = {'files': [], 'skipped': {}}
    if add:   # 지금 데이터에서 시작: 같은 리뷰글번호는 빼고 새 내용으로 다시 넣는다
        old = json.load(open(os.path.join(OUT, 'summary.json'), encoding='utf-8'))
        for f in glob.glob(os.path.join(OUT, '*.json')):
            if re.fullmatch(r'\d+\.json', os.path.basename(f)): out[int(os.path.basename(f)[:-5])] = [x for x in json.load(open(f, encoding='utf-8')) if str(x['n']) not in rows]
    added = collections.Counter()
    for no, r in rows.items():
        pid = SS_MAP.get(str(r['상품번호']).strip())
        if str(r['전시상태'] or '') != '정상': skipped['블라인드·숨김'] += 1; continue
        if no in hidden: skipped['어드민에서 숨김'] += 1; continue
        if not pid: skipped[f"홈페이지에 없는 상품 · {str(r['상품명'])[:40]}"] += 1; continue
        text = clean(r['리뷰상세내용'])
        if not text: skipped['내용 없음'] += 1; continue
        d = str(r['리뷰등록일'] or '')
        m = re.match(r'(\d{4})\.(\d{2})\.(\d{2})', d)
        if not m: skipped['날짜 없음'] += 1; continue
        photo = str(r['포토/영상'] or '').strip()
        rec = {'n': int(no) if no.isdigit() else no, 'i': str(r['등록자'] or '').strip()[:20], 'd': f'{m[1]}-{m[2]}-{m[3]}', 's': int(r['구매자평점'] or 5), 't': text}
        if photo.startswith(PHOTO_BASE): rec['p'] = photo[len(PHOTO_BASE):]
        elif photo.startswith('https://'): rec['p'] = photo
        if str(r['리뷰구분'] or '') == '한달사용': rec['m'] = 1
        if str(r['베스트리뷰'] or '') == 'Y': rec['b'] = 1
        h = int(r['리뷰도움수'] or 0)
        if h: rec['h'] = h
        rel = clean(r['관련리뷰상세내용'], 300)
        if rec.get('m') and rel: rec['r'] = rel
        sets = topics['sets'][topics['products'][str(pid)]]
        k = [t for t in sets if T[t].search(text)]
        if k: rec['k'] = k
        out[pid].append(rec); added[pid] += 1
    # 추천순: BEST > 포토 > 한 달 사용 > 글 길이 > 도움 > 최근(정렬 키는 저장하지 않음)
    score = lambda x: (100 if x.get('b') else 0) + (30 if x.get('p') else 0) + (15 if x.get('m') else 0) + min(len(x['t']), 250) / 5 + min(x.get('h', 0), 20) * 2 + (int(x['d'][:4]) - 2022) * 4
    if add: skipped.update(old.get('skipped') or {})
    summary = {'source': '네이버 스마트스토어 구매평', 'files': (old.get('files') or []) + [os.path.basename(f) for f in files], 'updated': datetime.date.today().isoformat(), 'products': {}, 'skipped': dict(skipped.most_common())}
    os.makedirs(OUT, exist_ok=True)
    for pid, lst in sorted(out.items()):
        lst.sort(key=lambda x: (-score(x), x['d'], str(x['n'])))
        C = collections.Counter(t for x in lst for t in x.get('k', []))
        sets = topics['sets'][topics['products'][str(pid)]]
        days = sorted(x['d'] for x in lst)
        summary['products'][str(pid)] = {
            'total': len(lst), 'photo': sum(1 for x in lst if x.get('p')), 'month': sum(1 for x in lst if x.get('m')), 'best': sum(1 for x in lst if x.get('b')),
            'r5': sum(1 for x in lst if x['s'] == 5), 'r4': sum(1 for x in lst if x['s'] == 4), 'from': days[0], 'to': days[-1],
            'years': dict(sorted(collections.Counter(x['d'][:4] for x in lst).items())),
            'topics': [[t, C[t]] for t in sorted(sets, key=lambda t: -C[t]) if C[t]],
        }
        with open(os.path.join(OUT, f'{pid}.json'), 'w', encoding='utf-8') as fp:
            json.dump(lst, fp, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(OUT, 'summary.json'), 'w', encoding='utf-8') as fp:
        json.dump(summary, fp, ensure_ascii=False, indent=1)
    tot = sum(len(v) for v in out.values())
    if add: print(f'더한 엑셀 {len(rows)}건(고유) → 넣음 {sum(added.values())}건(' + ', '.join(f'{p}:{n}' for p, n in sorted(added.items())) + f') · 홈페이지 전체 {tot}건')
    else: print(f'원본 {len(rows)}건(고유) → 홈페이지 {tot}건, 뺀 것 {sum(skipped.values())}건')
    for pid, p in summary['products'].items(): print(pid, p['total'], '포토', p['photo'], '한달', p['month'], 'BEST', p['best'], p['from'], '~', p['to'], ' '.join(f'{topics["topics"][t]["label"]}{n}' for t, n in p['topics'][:8]))
    if stats:
        import random; random.seed(1)
        for pid in ['29', '30', '36']:
            lst = out[int(pid)]
            for t, _ in summary['products'][pid]['topics'][:10]:
                xs = [x for x in lst if t in x.get('k', [])]
                print(f'\n== {pid} {topics["topics"][t]["label"]} ({len(xs)})')
                for x in random.sample(xs, min(3, len(xs))): print('  -', x['t'][:90].replace('\n', ' '))

if __name__ == '__main__':
    main()
