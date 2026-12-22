/* 잠스쿨 공식홈 데이터 — 출처: jamschool.co.kr 공식몰(2026-10-16 확인), 3단 접이식 상세페이지 이미지
   가격·리뷰 수는 변동되므로 운영 시 쇼핑몰 데이터와 연동하거나 이 파일만 갱신한다. */
(function () {
  const IMG = 'assets/img/products/';
  const gallery = (id, n, ext = {}) => Array.from({ length: n }, (_, i) => `${IMG}${id}/${String(i + 1).padStart(2, '0')}.${ext[i + 1] || 'jpg'}`);
  // 스마트스토어 상품 썸네일(대표 → 추가 순). 공식몰 사진 01~ 은 홈·스토리·블로그에서 계속 쓴다.
  const ssGallery = (id, n) => Array.from({ length: n }, (_, i) => `${IMG}${id}/ss-${String(i + 1).padStart(2, '0')}.jpg`);

  const STORE = 'https://smartstore.naver.com/healingq';   // 스마트스토어 홈(상품 링크가 없는 상품은 여기로)
  const STORE_29 = STORE + '/products/7338124791';

  const PRODUCTS = [
    {
      id: 29, cat: 'mattress', key: '3단 접이식 매트리스 탄탄 허리 바닥 침대 토퍼',
      name: '잠스쿨 허리에 좋은 3단 접이식 매트리스',
      short: '3단 접이식 매트리스',
      summary: '31kg/m³ 고밀도 국내산 폼 · 침대형 7cm / 바닥형 12cm',
      list: 269000, price: 139000, badges: ['BEST', 'SALE'],
      rating: 4.87, reviews: 6832, qna: 52,
      imgs: ssGallery(29, 9),
      points: ['14일 무료체험', '2년 폼 무상 교체', '100% 국내 생산', '밀도 31kg/m³'],
      store: STORE_29, full: true,
    },
    {
      id: 30, cat: 'mattress', key: '떡실신 매트리스 푹신 폭신 접이식 8cm',
      name: '잠스쿨 푹신한 떡실신 매트리스', short: '떡실신 매트리스',
      summary: '몸을 감싸는 폭신한 쿠션감 · 8cm',
      list: 105000, price: 64000, badges: ['BEST', '오늘출발'],
      rating: 4.83, reviews: 32194, imgs: ssGallery(30, 10),
      points: ['몸을 감싸주는 폭신한 쿠션감', '미끌림 방지 기능', '편리한 보관을 위한 스트랩 부착', '부드러운 커버 촉감'],
      store: STORE + '/products/4673873956',
    },
    {
      id: 39, cat: 'mattress', key: '폭신탄탄 양면 매트리스 폭탄 리버시블',
      name: '잠스쿨 폭신탄탄 양면 매트리스', short: '폭신탄탄 양면 매트리스',
      summary: '한 면은 폭신하게, 한 면은 탄탄하게 · 8cm',
      list: 189000, price: 109000, badges: ['MD'],
      rating: 4.83, reviews: 1855, imgs: ssGallery(39, 9),
      points: ['폭신한 쿠션감과 탄탄한 쿠션감 선택', '미끌림 방지 기능', '고정 벨트 증정'],
      store: STORE + '/products/5649123568',
    },
    {
      id: 40, cat: 'mattress', key: '엄마품 메모리폼 토퍼 매트리스',
      name: '잠스쿨 엄마품 메모리폼 토퍼 매트리스', short: '엄마품 메모리폼 토퍼',
      summary: '60kg 고밀도 메모리폼 · 천연 텐셀 겉커버',
      list: 297000, price: 209000, badges: ['MD'],
      rating: 4.84, reviews: 856, imgs: gallery(40, 9),
      points: ['체압을 받쳐주는 60kg 고밀도 메모리폼', '천연 텐셀 겉커버', '보관용 고리 부착'],
          },
    {
      id: 43, cat: 'bedding', key: '정착베개 경추 베개 거북목 목',
      name: '잠스쿨 정착베개 기능성 목디스크 거북목 경추 베개', short: '정착베개',
      summary: '경추 라인을 따라 받쳐 주는 베개',
      list: 89200, price: 39900, badges: ['SALE'],
      rating: 4.80, reviews: 194, imgs: gallery(43, 10, { 1: 'png' }),
      points: [],     },
    {
      id: 36, cat: 'bedding', key: '다리베개 다리 쿠션 발베개',
      name: '잠스쿨 다리베개', short: '다리베개',
      summary: '다리를 올리고 쉬는 20cm 높이 쿠션',
      list: 80000, price: 42600, badges: ['MD'],
      rating: 4.86, reviews: 4575, imgs: gallery(36, 12, { 3: 'png', 4: 'png', 5: 'png', 10: 'png' }),
      points: ['폭신한 쿠션감'],     },
    {
      id: 37, cat: 'bedding', key: '거북목 경추 베개 비즈 순면',
      name: '잠스쿨 거북목 경추 베개', short: '거북목 경추 베개',
      summary: '순면 겉커버 · 비즈 양으로 높이 조절',
      list: 19900, price: 12900, badges: ['오늘출발'],
      rating: 4.79, reviews: 522, imgs: gallery(37, 12),
      points: ['순면 100% 겉커버', '메쉬커버로 숨쉬는 속통', '비즈 충전제 양 조절로 높이 조절'],
          },
    {
      id: 38, cat: 'bedding', key: '삼각 등받이쿠션 쇼파 허리 침대',
      name: '잠스쿨 삼각 등받이쿠션', short: '삼각 등받이쿠션',
      summary: '소파·침대에서 기대어 쉬는 삼각 쿠션',
      list: 54900, price: 29900, badges: ['MD'],
      rating: 4.79, reviews: 1366, imgs: gallery(38, 15, { 2: 'png' }),
      points: [],     },
    {
      id: 44, cat: 'bedding', key: '듀라론 쿨매트 여름 냉감',
      name: '잠스쿨 듀라론 쿨매트', short: '듀라론 쿨매트',
      summary: '여름용 냉감 매트',
      list: 79000, price: 44900, badges: ['SALE'],
      rating: 4.66, reviews: 559, imgs: gallery(44, 8),
      points: [],     },
    {
      id: 41, cat: 'bedding', key: '하픽 손목보호대 손목아대',
      name: '하픽 손목보호대', short: '하픽 손목보호대', brand: '하픽',
      summary: '얇은 스트랩형 손목 밴드',
      list: 20900, price: 15900, badges: ['MD'],
      rating: 4.87, reviews: 171, imgs: gallery(41, 9),
      points: [],     },
  ];

  // 3단 접이식 옵션 — 단위 cm, kg, 원. 가격은 3단 상세페이지(스마트스토어 상세와 같은) EVENT 01 가격표의 정가(list)·할인가(price), 2026-10-22 사용자 결정으로 사이트 전체 통일.
  // 공식몰 옵션가(118,000~227,000원, 2026-10-16 수집)는 더 이상 쓰지 않는다. 할인율은 표시값(49%·39%…)이 아니라 정가·할인가로 계산해 내림(네이버 표기 방식).
  const OPTIONS_29 = {
    thickness: [
      { id: '7', label: '침대형', sub: '7cm', note: '침대 프레임 위에 올려 쓰는 두께' },
      { id: '12', label: '바닥형', sub: '12cm', note: '바닥에 바로 깔아도 바닥이 느껴지지 않는 두께' },
    ],
    size: [
      { id: 'MS', label: '멀티싱글', w: 75, note: '체구가 작은 분·아이, 차박·캠핑' },
      { id: 'SS', label: '슈퍼싱글', w: 110, note: '성인 1인' },
      { id: 'Q', label: '퀸', w: 150, note: '2인 또는 성인 1인이 넓게' },
    ],
    color: [
      { id: 'gray', label: '그레이', hex: '#7D8187' },
      { id: 'ivory', label: '아이보리', hex: '#EEE8DC' },
    ],
    price: { '7-MS': 139000, '7-SS': 209000, '7-Q': 239000, '12-MS': 179000, '12-SS': 239000, '12-Q': 269000 },
    list: { '7-MS': 269000, '7-SS': 339000, '7-Q': 369000, '12-MS': 309000, '12-SS': 369000, '12-Q': 399000 },
    weight: { '7-MS': 3.5, '7-SS': 5, '7-Q': 6.5, '12-MS': 5.5, '12-SS': 8, '12-Q': 11.5 },
    folded: { '7': 21, '12': 36 },
    depthFolded: 67, length: 200,
  };

  // 공식몰 베스트 구매평(스마트스토어 연동분) 원문 발췌
  // 공식몰 베스트 구매평(스마트스토어 연동분) 원문 발췌 — 2026-10-19 확인. 맞춤법 등 원문 그대로.
  // 제외: 현재 정책과 다른 '30일 무료 체험'을 적은 후기, 타사 제품을 언급한 후기(비교광고 소지)
  const REVIEWS = [
    { id: 'osy6***', opt: '', text: '기존에 사용하던 매트리스가 오래되어 허리도 자주 뻐근하고 잠을 자도 개운하지 않은 느낌이 들어 잠스쿨 매트리스를 구매하게 되었습니다. 오자마자 바로 사용해 보니 생각했던 것보다 훨씬 편안해서 만족스럽습니다. 처음 누웠을 때는 적당한 탄탄함이 느껴졌는데 몸을 안정적으로 받쳐주는 느낌이라 허리 부담이 덜한 것 같았습니다. 너무 푹 꺼지지도 않고 딱 적당한 쿠션감이라 옆으로 누워도 편했고 뒤척여도 불편함이 없었습니다. 매트리스 마감도 깔끔하고 냄새도 거의 없어 받아서 환기만 잠깐 시킨 뒤 바로 사용할 수 있었습니다. 두께도 적당해서 바닥에 깔아 사용하기 좋았고, 침대 프레임 위에 올려 사용해도 잘 어울렸습니다.' },
    { id: 'jb****', opt: '퀸 · 12cm', text: '퀸사이즈 12cm로 구매해서 사용 중입니다. 일단 가장 마음에 드는 부분은 탄탄한 지지력이에요. 너무 푹 꺼지는 느낌이 아니라 몸을 안정적으로 받쳐줘서 허리 부담이 확실히 덜합니다. 바닥에 바로 깔고 사용해도 충분한 두께라서 따로 토퍼 없이도 편하게 잘 수 있었고, 자고 일어났을 때 허리가 뻐근한 느낌이 거의 없어서 만족도가 높아요. 3단 접이식 구조라 실용성이 정말 좋습니다. 접고 펴는 게 어렵지 않고, 사용하지 않을 때는 깔끔하게 접어서 보관할 수 있어서 공간 활용하기 좋아요.' },
    { id: 'hsk2***', opt: '퀸 · 슈퍼싱글 · 7cm', text: '좁은 집에서 공간 활용을 위해 접이식 매트리스를 찾다가 퀸사이즈와 슈퍼싱글을 함께 구매해 사용 중입니다. … 밟으면 서걱거리는 소리가 처음엔 다소 거슬렸는데 적응되니 괜찮고, 매트 복원력이 우수해서 꺼짐 없이 오래 사용할 수 있을 것 같아요. … 집이 습해서 바닥에 매트리스를 깔아두면 금방 눅눅해지는데, 접어서 세워 관리하니 통풍도 잘 되고 걱정이 줄었어요. … 접히는 부분 불편감 無 : 솔직히 이게 가장 고민됐는데, 실제로 누워보니 전혀 불편하지 않았습니다. … 바닥에서 사용하기에 두께7cm도 저는 충분해요.' },
    { id: 'love*****', opt: '', text: '갑작스러운 지방 발령으로 급하게 거주지를 옮기게 되면서, 가장 큰 고민이 침구였습니다. 침대를 들이기엔 애매한 상황이었고, 그렇다고 바닥에서 자자니 허리와 수면의 질이 걱정됐거든요. 그래서 선택한 게 잠스쿨 3단 접이식 매트리스였는데, 결론부터 말하면 침대를 완전히 대체하고도 남는다는 생각이 듭니다. … 막상 사용해보니 지지력이 정말 탄탄해서 허리가 뜨거나 꺼지는 느낌이 전혀 없고, 옆으로 누워도 몸이 한쪽으로 쏠리지 않아 자세가 굉장히 안정적입니다.' },
    { id: 'soka****', opt: '12cm', text: '잠스쿨 3단 접이식 매트리스 토퍼 (12cm)를 3달 전에 구입하고 좋아서 다시 1개 더 재구입하였습니다. 1) 쿠션이 잘 유지 됩니다. 쿠션이 보통은 주저앉아 버리는데, 잠스쿨 토퍼는 3달을 사용했어도 여전히 쿠션이 좋습니다. … 2) 보온성이 좋습니다. … 여름에 사용하기에는 단점이 될 수 있어도 봄, 가을, 겨울에는 좋을 듯 합니다. 3) 보관이 용이합니다. 3단 접이식이라 아침에 접어서 한쪽에 세워 놓고, 저녁에 펼쳐서 사용하면 공간에 대한 불편함이 적습니다. … 4) 배송이 빠릅니다.' },
    { id: '0324*****', opt: '', text: '원래 잠스쿨에서 폭신한 토퍼를 구매해서 3년 이상 사용하다가 이번에 단단한 매트리스가 갖고 싶어 주문하게 되었습니다. … 부피 차지 안 하고 엄청 깔끔하게 포장이 왔습니다. … 보통 매트리스나 토퍼 새로 사면 냄새가 심한데 이 제품은 정말 신기하게도 냄새가 안 나더라고요. … 완전 단단한 제품은 아니지만 적당하게 단단해서 누우면 안정감이 있습니다. … 청소 할 때 접어서 어디 올려놓고 청소기를 밀 수 있어 좋은 것 같습니다.' },
    { id: 'wmk0***', opt: '', text: '배송도 빠르고 좋았어요. … 남편용으로 잠스쿨 하나샀는데 너무 잘 쓰더라구요. 아침이면 쉽게 접어서 놓으니 깔끔하고 가볍구요. … 두개 깔고 자니 좋네요. 허리가 탄탄하게 받쳐주니 좋규 옆으로 누울땐 또 폭 들어가서 어깨가 안아파요. … 커버가 고급이라 뭘 안깔고 자도 되니 좋아요.' },
  ];
  // 공식몰 포토 구매평(짧은 글) 원문 — 작성자·별점이 함께 노출되지 않아 표기하지 않음. 아쉬운 점을 적은 후기도 그대로 둔다.
  const SHORT_REVIEWS = [
    '잠스쿨 매트리스 현재 3개째 이용 중입니다. 제가 최초 구매한게 약 4년 정도 된거 같은데, 아직도 매트리스 쿠션감이 그대로 느껴지고, 탄탄 합니다.',
    '매트리스에 다이아몬드 모양의 실밥이 악세사리 등에 걸리거나 해서 잘 튿어 집니다. 그러나 튿어쟈도 사용에는 크게 불편 함이 없습니다.',
    '생각보다 단단하게 지지해줘서 허리가 편안합니다.',
    '아들이 슈퍼싱글 쓰고 있는데 좋아서 안방용 퀸사이즈를 주문했어요',
    '좋으네요 사이즈도 딱이고요 생각보다딱딱하지않고 적당히푹신합니다',
    '충분히 단단해서 옆에서 누가 뒤척거려도 많이 흔들리지 않아서 좋아요 평소에는 접어두어 자리차지 안해서 편리해요',
    '게스트용으로 구매해서 누워봤는데 좋아요',
    '바닥에 미끄럼방지는 좋은데 같은 색상 그레이로 됐으면 좋았을듯요',
    '재구매))좋아서 부모님께 선물했어요. 아주 좋습니다.',
    '저는 침대위에 까는것이 아닌 12cm바닥용으로 했지만 그래도 침대매트리스보다 두께가 낮은데도 불가하고 이 단단함은 침대매트리스 저리가라내요',
    '너무 푹신해서 나중에 엉덩이 쪽이 꺼지지 않을까 우려가되네요. 1년을 써야할듯 합니다.',
  ];
  const PHOTOS = Array.from({ length: 10 }, (_, i) => `assets/img/reviews/r${String(i + 1).padStart(2, '0')}.jpg`);

  // 시험·인증 (상세페이지 성적서 이미지 기준)
  const TESTS = [
    { tag: '밀도', q: '매트리스 밀도 31.30kg/m³', org: 'KATRI 시험연구원', rows: [['시험 항목', '겉보기 밀도 (KS M 6672)'], ['결과', '31.30 kg/m³'], ['표기 기준', '31 ± 2 kg/m³']], cert: 'certs/katri-density.jpg', ref: 'KS M 6672 · 시료 30×30×1.5cm', note: '밀도는 폼이 꺼지는 속도와 수명에 영향을 줍니다.' },
    { tag: '내구성', q: '10만 회 반복 압축 시험', org: 'KATRI 산업환경연구센터', rows: [['시험 항목', '반복 압축 영구 줄음률'], ['시험 방법', 'KS M 6672 : 2016, 100,000회'], ['결과', '영구 줄음률 1%'], ['경도', '129.3 N (KS M 6672 : 2016)']], cert: 'certs/katri-compression.jpg', ref: '성적서 NO. SPHA22-FU000700-1 · 2022. 9. 7. 발급' },
    { tag: '유해물질', q: 'SGS 6대 유해물질 미검출', org: 'SGS', rows: [['대상', '카드뮴·납·수은 등 중금속, PBBs, PBDEs, HBCDD'], ['결과', 'N.D. (검출 한계 미만)']], cert: 'certs/sgs.jpg' },
    { tag: '유해물질', q: '중금속·브롬계 난연제 미검출', org: 'KATRI 산업환경연구센터', rows: [['대상', '카드뮴·납·수은 등 중금속, PBBs·PBDEs'], ['결과', '미검출']], cert: 'certs/katri-heavy.jpg' },
    { tag: '유해물질', q: '폼알데하이드 검출 안 됨', org: 'KATRI 한국의류시험연구원', rows: [['폼알데하이드', '검출 안 됨'], ['아릴아민', '통과 (5mg 미만)'], ['알레르기성 염료', '통과 (5mg 미만)']], cert: 'certs/katri-formaldehyde.jpg' },
    { tag: '라돈', q: '라돈 7.6Bq/m³ 미만', org: '한일원자력', rows: [['결과', '7.6 Bq/m³ 미만'], ['비교 기준', '환경부 실내 라돈 권고 기준 148 Bq/m³'], ['관리', '완제품 라돈 검사를 지속 실시']], cert: 'certs/radon.jpg', ref: '성적서 HN/T-21N-721R · 2021. 11. 11. 시험' },
    { tag: '진드기', q: '진드기 차단 시험 완료', org: 'KATRI 한국의류시험연구원', rows: [['최대 기공 크기', '0.02mm (20㎛)'], ['비교', '진드기 크기 0.2 ~ 10mm']], cert: 'certs/katri-mite.jpg' },
    { tag: '특허', q: '특허 제10-2378668호', org: '특허청', rows: [['발명의 명칭', '다층구조의 침대 매트리스'], ['출원', '2019. 06. 25'], ['등록', '2022. 03. 22']], cert: 'certs/patent.jpg' },
  ];

  const FAQ = [
    { c: 'price', q: '다른 접이식 매트리스보다 비싼 이유가 있나요?', a: ['밀도 31kg/m³(시험성적서 측정값 31.30kg/m³) 국내산 폼을 쓰고, 10만 회 반복 압축 시험과 유해물질·라돈 시험을 거쳤습니다. 2년 폼 교체 보증과 14일 무료체험도 가격에 들어 있습니다.', '다나와 가격비교(슈퍼싱글, 2026년 10월 19일 조회) 기준으로 폼 매트리스 중에서는 높은 가격대이고, 스프링 내장·천연라텍스 3단 매트리스와는 비슷한 가격대입니다.'] },
    { c: 'price', q: '색상에 따라 가격이 다른가요?', a: ['그레이와 아이보리는 가격이 같습니다. 가격은 두께(침대형 7cm·바닥형 12cm)와 사이즈(멀티싱글·슈퍼싱글·퀸)로만 달라집니다.'] },
    { c: 'product', q: '침대형(7cm)과 바닥형(12cm) 중 어떤 걸 골라야 하나요?', a: ['침대 위에서만 쓰신다면 침대형, 침대와 바닥 모두에서 쓰신다면 바닥형을 고르세요.', '바닥형은 쿠션감이 더 좋고 침대 위에서도 쓸 수 있어 고객의 70% 이상이 바닥형을 선택합니다.'] },
    { c: 'size', q: '멀티싱글·슈퍼싱글·퀸 중 어떤 사이즈가 맞나요?', a: ['멀티싱글(75cm)은 체구가 작은 분이나 아이, 차박·캠핑·간이침대용으로 알맞습니다. 슈퍼싱글(110cm)은 성인 1인, 퀸(150cm)은 2인이 쓰거나 성인 1인이 넓게 쓰고 싶을 때 고르세요.', '성인 1인이라면 바닥형 슈퍼싱글을 권합니다.'] },
    { c: 'size', q: '접으면 크기와 무게가 어떻게 되나요?', a: ['접으면 깊이 67cm, 높이는 침대형 21cm · 바닥형 36cm가 됩니다. 폭은 사이즈와 같습니다(75 · 110 · 150cm).', '무게는 침대형 3.5 · 5 · 6.5kg, 바닥형 5.5 · 8 · 11.5kg입니다(멀티싱글 · 슈퍼싱글 · 퀸 순).'] },
    { c: 'product', q: '전기장판과 함께 써도 되나요?', a: ['열에 강한 소재로 만들었습니다. 겨울철 전기장판, 돌침대, 온열 제품과 함께 쓰셔도 됩니다.'] },
    { c: 'product', q: '새 매트리스 냄새가 나나요?', a: ['기본 탈취 → 자연 건조 → 자외선 살균 소독, 3단계 탈취 과정을 거쳐 냄새로 인한 불편은 거의 없습니다.', '냄새에 민감하다면 커버를 분리해 바람이 잘 통하는 곳에서 환기한 뒤 사용해 주세요.'] },
    { c: 'product', q: '받자마자 바로 쓸 수 있나요?', a: ['4단계 유해물질 제거 공정을 거쳐 바로 쓸 수 있습니다. 다만 압축 포장으로 배송되어 원래 크기로 복원되기까지 2일 정도 걸립니다.', '예민하신 분은 겉커버만 울 코스로 세탁·건조한 뒤 사용해 주세요.'] },
    { c: 'product', q: '커버는 어떻게 세탁하나요?', a: ['커버는 3개의 지퍼로 나뉘어 있어 벗기고 세탁하기 쉽습니다. 찬물 단독 세탁, 중성세제와 세탁망 사용을 권합니다.', '뜨거운 물이나 건조기를 쓰면 수축할 수 있고, 세탁 부주의로 인한 훼손은 교환·반품이 어렵습니다.'] },
    { c: 'product', q: '바닥에 깔면 밀리지 않나요?', a: ['커버 바닥면에 미끄럼 방지 코팅이 되어 있어 침대 위나 바닥에서 밀리지 않게 잡아 줍니다.'] },
    { c: 'product', q: '방수커버는 따로 사야 하나요?', a: ['이벤트가 진행 중일 때는 방수 속커버를 매트리스에 씌워 무상으로 보내 드립니다. 수량이 마감된 뒤의 구매 방법은 고객센터로 문의해 주세요.'] },
    { c: 'ship', q: '배송은 얼마나 걸리나요?', a: ['오후 1시 이전 결제(입금) 확인 건은 당일 출고합니다(주말·공휴일 제외). 평균 1~3일 걸리며 로젠택배·대신택배로 보내 드립니다.', '제주·도서산간 지역은 추가 배송비가 발생합니다.'] },
    { c: 'ship', q: '14일 무료체험은 어떻게 이용하나요?', a: ['받은 뒤 14일 동안 충분히 써 보고 만족스럽지 않으면 환불해 드립니다. 반품 시 왕복 배송비는 고객 부담입니다.', '반품 요청 기간이 지났거나 고객 책임으로 상품이 멸실·세탁·훼손된 경우에는 반품이 어렵습니다. 환불은 수거 접수일 기준 3~10일 걸립니다.'] },
    { c: 'ship', q: '교환·반품 배송비는 얼마인가요?', a: ['단순 변심일 때 왕복 배송비는 고객 부담입니다. 매트리스 36,000원(편도 18,000원), 커버류 6,000원(편도 3,000원)이며, 제주·도서산간은 7,000원이 더해집니다. 제품에 하자가 있으면 배송비를 받지 않습니다.', '교환·반품은 수령 후 7일 이내에 고객센터(010-9610-8868)로 먼저 수거를 요청해 주세요. 연락 없이 보내시면 반송될 수 있습니다.'] },
    { c: 'ship', q: '2년 폼 교체 보증은 무엇인가요?', a: ['마음에 들어 사용하셨더라도 2년 안에 폼이 꺼지면 폼을 무상으로 교체해 드립니다.'] },
  ];

  const USES = [
    { k: 'bed', t: '침대 위에', img: 'assets/img/scenes/type-bed.jpg', d: '쓰던 침대 프레임 위에는 7cm 침대형을 올립니다. 꺼진 매트리스 위에 탄탄한 층을 한 겹 더하는 방식입니다.', li: ['침대형 7cm · 접으면 높이 21cm', '바닥 미끄럼 방지 코팅'] },
    { k: 'floor', t: '바닥에', img: 'assets/img/scenes/type-floor.jpg', d: '바닥에 바로 깔 때는 12cm 바닥형. 누웠을 때 바닥이 느껴지지 않는 두께로 정했습니다.', li: ['바닥형 12cm · 접으면 높이 36cm', '전기장판·온열 제품과 함께 사용 가능'] },
    { k: 'sofa', t: '거실 소파로', img: 'assets/img/scenes/sofa-sit.jpg', d: '두 장을 겹쳐 앉고 한 장을 세우면 등받이가 됩니다. 밤에는 매트리스, 낮에는 거실 소파입니다.', li: ['손님이 오면 펼쳐서 잠자리로', '접어서 세워 두면 자리 차지가 적음'] },
    { k: 'work', t: '재택근무', img: 'assets/img/scenes/laptop.jpg', d: '낮에는 기대어 앉거나 엎드려 일하는 자리로 씁니다. 누빔 커버라 따로 패드를 깔지 않아도 됩니다.', li: ['3개 지퍼로 분리되는 커버', '찬물 단독 세탁 가능'] },
    { k: 'move', t: '이사·차박', img: 'assets/img/products/29/01.jpg', d: '접으면 깊이 67cm. 자주 이사하는 자취방, 차박과 캠핑에도 들고 다니기 쉽습니다.', li: ['멀티싱글 7cm 3.5kg', '차박·캠핑에는 멀티싱글 추천'] },
  ];


  // 기능 — 상세페이지·시험성적서에 있는 사실만
  const FEATURES = [
    { tag: '내장재', t: '31kg/m³ 고밀도 국내산 폼', d: 'KATRI 시험성적서 측정값 31.30kg/m³. 밀도는 폼이 주저앉는 속도와 수명에 영향을 줍니다. 10만 회 반복 압축 시험도 거쳤습니다.', icon: 'i-layers' },
    { tag: '두께', t: '침대형 7cm · 바닥형 12cm', d: '침대 프레임 위에는 7cm, 바닥에 바로 깔 때는 12cm. 침대 위에서도 쓸 수 있어 고객의 70% 이상이 바닥형을 고릅니다.', icon: 'i-shield' },
    { tag: '구조', t: '지그재그로 접히는 3단', d: '접으면 깊이 67cm. 세 장을 겹쳐 보관하고, 두 장을 겹쳐 앉은 채 한 장을 세우면 소파 등받이가 됩니다.', icon: 'i-flag' },
    { tag: '커버', t: '세 칸으로 분리되는 누빔 커버', d: '에어론 솜을 넣은 누빔 커버를 지퍼 3개로 나눠 벗깁니다. 찬물 단독 세탁, 건조기는 피해 주세요.', icon: 'i-drop' },
    { tag: '바닥면', t: '미끄럼 방지 코팅', d: '커버 바닥면 코팅이 침대 위나 마룻바닥에서 매트리스가 밀리지 않게 잡아 줍니다.', icon: 'i-check' },
    { tag: '사계절', t: '전기장판과 함께', d: '열에 강한 소재로 만들어 겨울에는 전기장판·돌침대·온열 제품 위에 올려 써도 됩니다.', icon: 'i-cal' },
  ];
  // 시세 — 다나와 가격비교 등록 상품 최저가, 슈퍼싱글(110×200) 기준, 2026-10-19 조회. 상품명은 research/에만 보관하고 사이트에는 유형별 범위만 표기.
  const MARKET = {
    date: '2026년 10월 19일', source: '다나와 가격비교', basis: '슈퍼싱글(110×200) 최저가',
    max: 430000,
    bands: [
      { k: '얇은 폼', sub: '5~6cm', lo: 59840, hi: 112230 },
      { k: '두꺼운 폼', sub: '10~16cm', lo: 84420, hi: 178900 },
      { k: '스프링 내장', sub: '10~15cm', lo: 100280, hi: 380000 },
      { k: '천연라텍스', sub: '5~10cm', lo: 178800, hi: 421600 },
    ],
    ours: { k: '잠스쿨 바닥형', sub: '12cm', v: 239000 },
    // 같은 조사의 밀도 표기: 일반 폼 3단(얇은 폼 4 + 두꺼운 폼 7)의 다나와 사양란. research/market-danawa-2026-10-19.md
    density: { total: 11, listed: 0 },
    thick: [{ k: '얇은 폼', lo: 5, hi: 6 }, { k: '두꺼운 폼', lo: 10, hi: 16 }],
  };
  // 비교할 때 확인할 것 — 잠스쿨 쪽 값만 단정하고, 시중 제품은 조사 범위에서 확인한 사실만 적는다.
  const CHECKS = [
    { q: '어디서 만들었나요?', a: '대한민국', s: '폼부터 겉커버까지 국내 생산', m: '상품정보 제공고시의 ‘제조국’ 칸에서 확인할 수 있습니다.' },
    { q: '폼 밀도가 숫자로 적혀 있나요?', a: '31kg/m³', s: '시험성적서 측정값 31.30kg/m³', m: '다나와 사양란(2026-10-19 조회)에서 일반 폼 3단 접이식 11개는 밀도가 적혀 있지 않았습니다. 판매처 상세에만 적은 제품도 있으니 상세에서 확인해 보세요.' },
    { q: '두께를 고를 수 있나요?', a: '7cm · 12cm', s: '침대형·바닥형 두 가지', m: '얇은 폼 제품은 5~6cm 두께가 흔했습니다.' },
    { q: '내구성 시험을 했나요?', a: '10만 회', s: '반복 압축 시험 KS M 6672:2016', m: '시험 방법과 횟수가 적혀 있는지 확인해 보세요.' },
    { q: '유해물질·라돈 성적서가 있나요?', a: '공개', s: 'SGS · KATRI · 한일원자력', m: '시험 기관과 결과 수치가 함께 있는지 확인해 보세요.' },
    { q: '써 보고 반품할 수 있나요?', a: '14일', s: '무료체험 (반품 시 왕복 배송비 고객 부담)', m: '체험 기간과 반품 배송비 조건은 판매처마다 다릅니다.' },
    { q: '폼이 꺼지면 어떻게 되나요?', a: '2년', s: '기간 안에 폼이 꺼지면 무상 교체', m: '보증 대상이 커버인지 폼인지 확인해 보세요.' },
  ];

  const CS = { tel: '010-9610-8868', telHref: 'tel:01096108868', hours: '평일 09:00 ~ 17:00 (토·일·공휴일 휴무)', mail: 'jamsale33@gmail.com', kakao: 'https://pf.kakao.com/_XxhVxeT/chat' };

  // 상품정보 제공고시 — 공식몰 상품 페이지의 제공고시 원문(2026-10-21 확인). 줄바꿈은 배열로.
  // A/S 연락처는 공식몰 원문이 상품마다 달라(36·44는 02-703-1447) 현재 고객센터 번호로 통일했다 — 고객사 확인 필요.
  // 30 떡실신의 치수는 원문 그대로(침대용 8cm·바닥용 12cm, 싱글 포함) — 판매 옵션과 맞는지 고객사 확인 필요.
  // 29 3단 접이식은 공식몰에 제공고시가 없다(스마트스토어 원문을 받으면 추가).
  const AS_TEL = '잠스쿨 고객센터 010-9610-8868';
  const NOTICE = {
    30: [
      ['소재', ['폴리에스터 100%', '폴리우레탄 100%']],
      ['색상', ['겉커버 : 차콜, 네이비, 아이보리', '매트리스 폼 : 블랙']],
      ['치수', ['멀티싱글(침대용) 75×200×8 / 싱글(침대용) 100×200×8 / 슈퍼싱글(침대용) 110×200×8 / 퀸(침대용) 150×200×8', '멀티싱글(바닥용) 75×200×12 / 싱글(바닥용) 100×200×12 / 슈퍼싱글(바닥용) 110×200×12 / 퀸(바닥용) 150×200×12 (단위 cm)']],
      ['제품 구성', ['기본 구성 : 매트리스 본품(폴리우레탄 폼) + 겉커버(무료 증정)', '추가 구매 : 완전방수 속커버']],
      ['제조자', ['휴먼링스']],
      ['제조국', ['대한민국']],
      ['세탁 방법 및 취급 시 주의사항', ['겉커버는 찬물에 단독 세탁하고, 중성세제와 세탁망 사용을 권장합니다(뜨거운 물로 세탁하면 물 빠짐과 수축이 생길 수 있습니다).', '세탁 부주의로 상품이 훼손되면 교환·반품이 불가합니다.', '방수 속커버는 세탁하면 방수 기능이 떨어집니다. 오염 시 물티슈나 젖은 물수건으로 닦아 사용해 주세요.']],
      ['품질보증기준', ['관련 법 및 소비자 분쟁해결 규정에 따름']],
      ['A/S 책임자와 전화번호', [AS_TEL]],
    ],
    43: [
      ['소재', ['베개 속통 : 0.7데니아 마이크로화이버', '겉커버 : 폴리에스테르 100%', '방수 속커버 : PU']],
      ['색상', ['겉커버 : 화이트(기본) / 그레이, 차콜(추가 구매)', '방수 속커버 : 화이트']],
      ['치수', ['낮은 베개 1,200g 50×70×12cm', '보통 베개 1,400g 50×70×13cm', '높은 베개 1,600g 50×70×14cm']],
      ['제품 구성', ['베개 속통 + 겉커버 + 방수 속커버 + 더스트백']],
      ['제조자', ['휴먼링스']],
      ['제조국', ['상품 상세 참조']],
      ['세탁 방법 및 취급 시 주의사항', ['미지근한 물에 중성세제로 단독 세탁', '건조기 사용 금지', '통풍이 잘되는 그늘에서 실내 건조']],
      ['품질보증기준', ['관련 법 및 소비자 분쟁해결 규정에 따름']],
      ['A/S 책임자와 전화번호', [AS_TEL + ' · 네이버 톡톡, 카카오톡 ‘잠스쿨’ 채널로 문의하면 더 빨리 답해 드립니다.']],
    ],
    36: [
      ['소재', ['겉커버 : 폴리에스테르 100%', '충전재 : 폴리우레탄 100%']],
      ['색상', ['아이보리, 그레이']],
      ['치수', ['편안한 20cm (50×55×20cm)', '시원한 26cm (50×55×26cm)', '강력한 33cm (50×55×33cm)']],
      ['제품 구성', ['다리베개 폼(충전재) + 겉커버 + 생활방수 속커버']],
      ['제조자', ['휴먼링스']],
      ['제조국', ['대한민국']],
      ['세탁 방법 및 취급 시 주의사항', ['30도 이하 미지근한 물로 단독 손세탁, 세탁기는 울 코스', '세탁할 때는 반드시 지퍼를 닫고 세탁망 사용 권장', '삶거나 물에 오래 담가 두지 말고, 염소계 표백제는 쓰지 마세요', '약하게 탈수한 뒤 그늘에서 건조', '생활방수 속커버와 폼 내장재는 물세탁 금지 — 오염 시 물수건(또는 물티슈)으로 닦은 뒤 바짝 말려 사용']],
      ['품질보증기준', ['관련 법 및 소비자 분쟁해결 규정에 따름']],
      ['A/S 책임자와 전화번호', [AS_TEL]],
    ],
    44: [
      ['소재', ['윗면 : 듀라론 100% (화이트&그레이)', '밑면 : 폴리에스테르 100% (그레이)']],
      ['색상', ['윗면 : 화이트&그레이', '밑면 : 그레이']],
      ['치수', ['멀티싱글 75×200cm', '슈퍼싱글 110×200cm', '퀸 150×200cm']],
      ['제품 구성', ['잠스쿨 쿨매트 본품']],
      ['제조자', ['휴먼링스']],
      ['제조국', ['상품 상세 참조']],
      ['세탁 방법 및 취급 시 주의사항', ['세탁기를 쓸 때는 세탁망에 넣고 중성세제로 울 코스 단독 세탁', '30℃ 이하 찬물로 가볍게 손세탁 권장(고온에서는 수축·손상될 수 있습니다)', '산소·염소계 표백제 사용 금지', '건조기를 쓰면 심하게 줄어들 수 있으니 자연 건조', '세탁 부주의로 상품이 훼손되면 교환·반품이 불가합니다']],
      ['품질보증기준', ['관련 법 및 소비자 분쟁해결 규정에 따름']],
      ['A/S 책임자와 전화번호', [AS_TEL]],
    ],
  };

  // 홈 신뢰 띠(첫 화면 아래 흐르는 띠): icon = 아이콘 이름(src/partials/sprite.html), text 의 **굵게**, {rating}·{reviews} = 3단 평점·구매평 수
  const TRUST = [
    { icon: 'i-star', text: '**{rating}** 3단 접이식 구매평 {reviews}건' },
    { icon: 'i-flag', text: '폼부터 커버까지 **100% 국내 생산**' },
    { icon: 'i-cal', text: '**14일** 무료체험' },
    { icon: 'i-shield', text: '**2년** 폼 무상 교체' },
    { icon: 'i-truck', text: '오후 1시 이전 결제 시 **당일 출고**' },
    { icon: 'i-layers', text: 'KATRI · SGS · 한일원자력 **시험 완료**' },
  ];

  // 홈 히어로: 15초 쇼릴이 끝나면 이 순서로 제품 슬라이드 배너. 가격·할인율은 PRODUCTS 에서 가져온다.
  // 사진: assets/img/hero/ — 모두 실사. 상품 원본(1000~1080px) 그대로 + 고화질 WebP. 3단은 선명도(라플라시안) 측정으로 가장 선명한 원본(29/01 접는 장면, 29/02 기지개)을 골랐다.
  // pos: 휴대폰(3:2 칸)에서 보일 세로 위치 %(0 = 맨 위) — 얼굴이 잘리지 않게 사진마다 맞춤(2026-12-15). 어드민 '휴대폰에서 보일 부분'
  // 문구는 3단 상세(대표 메시지: 허리가 편한 탄탄함·잠스쿨 연구소 4세대·31kg 고밀도·국내 생산·14일 체험·2년 교체)와 각 상품 points 에서만 뽑았다.
  const HERO_SLIDES = [
    { id: 29, img: 'assets/img/hero/slide-29.jpg', pos: '0', size: 1000, bg: '#E9F4FA', eyebrow: '잠스쿨 연구소 4세대', title: ['허리가 편한 ', '탄탄함'], sub: '31kg 고밀도 3단 접이식 매트리스',
      chips: ['100% 국내 생산', '14일 무료체험', '2년 폼 무상 교체'], cta2: ['두께·사이즈 고르기', '#guide'] },
    { id: 30, img: 'assets/img/hero/slide-30.jpg', pos: '50', size: 1024, bg: '#EFEEF5', eyebrow: '구매평 {rv}건', title: ['몸을 감싸는 ', '폭신함'], sub: '잠스쿨 떡실신 매트리스',
      chips: ['폭신한 쿠션감', '미끌림 방지', '보관 스트랩'] },
    { id: 39, img: 'assets/img/hero/slide-39.jpg', pos: '20', size: 1000, bg: '#F3EFE8', eyebrow: '한 장에 두 가지 쿠션감', title: ['폭신하게, 또는 ', '탄탄하게'], sub: '잠스쿨 폭신탄탄 양면 매트리스',
      chips: ['양면 사용', '미끌림 방지', '고정 벨트 증정'] },
    { id: 40, img: 'assets/img/hero/slide-40.jpg', pos: '20', size: 1080, bg: '#EDF2EE', eyebrow: '거실에 까는 토퍼', title: ['체압을 받쳐 주는 ', '메모리폼'], sub: '잠스쿨 엄마품 메모리폼 토퍼 매트리스',
      chips: ['60kg 고밀도 메모리폼', '천연 텐셀 겉커버'] },
    { id: 36, img: 'assets/img/hero/slide-36.jpg', pos: '50', size: 1000, bg: '#F5F0EA', eyebrow: '구매평 {rv}건', title: ['다리를 올리고 ', '쉬는 시간'], sub: '잠스쿨 다리베개',
      chips: ['20 · 26 · 33cm 높이', '폭신한 쿠션감'] },
  ];

  // 팝업·상단 띠 배너(이벤트) — 어드민 '팝업·이벤트'에서 넣고 고친다(기본은 없음). 기간은 ui.js 가 손님 브라우저에서 한국 날짜로 확인
  //   POPUPS: { on, title, text, img, btn: [글자, 주소], where: home|all, start, end }  EVENTS: { on, em, text, link, start, end }
  const POPUPS = [];
  const EVENTS = [];

  // 진열 페이지(shop.html) 분류 — PRODUCTS 의 cat 과 같은 id
  const CATEGORIES = [
    { id: 'mattress', label: '매트리스', desc: '3단 접이식 · 폭신한 매트리스 · 양면 매트리스 · 메모리폼 토퍼' },
    { id: 'bedding', label: '침구·건강용품', desc: '경추 베개 · 다리베개 · 등받이쿠션 · 쿨매트 · 손목보호대' },
  ];

  // 주문·결제 설정
  //  mode 'preview' : 장바구니 → 주문서까지 진행하고, 결제 버튼은 "미리보기라 결제되지 않음"을 알린 뒤 공식몰·네이버페이로 안내 (지금 미리보기)
  //       'handoff' : 자체 결제 없이 운영할 때. 구매하기·주문하기 → 공식몰/네이버페이 선택 창(예전 방식)
  //       'pg'      : PG 계약 후. assets/js/checkout.js 의 requestPayment() 에 결제창 호출을 넣는다
  // 배송비·적립률은 공식몰 안내 기준(2026-10). 제주·도서산간 추가 배송비 금액은 공식몰에 적혀 있지 않아 금액을 표시하지 않는다.
  const CHECKOUT = {
    mode: 'pg',
    shipFee: 0,
    shipNote: '제주·도서산간 지역은 추가 배송비가 있으며, 주문 확인 후 고객센터에서 안내합니다.',
    pointRate: 0.01,
    couriers: '로젠택배, 대신택배',
    pay: [
      { id: 'card', label: '신용·체크카드', note: '결제 창에서 카드사와 할부 개월을 고릅니다.' },
      { id: 'bank', label: '무통장입금', note: '입금 계좌는 주문 완료 화면에서 안내합니다. 오후 1시 이전 입금이 확인되면 당일 출고합니다(주말·공휴일 제외).' },
      { id: 'npay', label: '네이버페이', note: '네이버페이 결제 창에서 결제합니다. 네이버페이 포인트를 쓸 수 있습니다.' },
      { id: 'kakaopay', label: '카카오페이', note: '카카오페이 결제 창에서 카카오페이 머니나 등록한 카드로 결제합니다.' },
    ],
    // 홈페이지 결제(씨드페이먼츠 결제창)를 켰을 때 주문서에 보이는 결제 수단.
    // 켜기/끄기는 관리자 어드민 '결제 주문'. 네이버페이·카카오페이는 제휴사 창을 바로 연다(씨드페이먼츠 계약).
    // 계좌이체(id 'bank' → BANK)·가상계좌('vbank')는 계약 확인 뒤 여기에 추가한다.
    pgPay: [
      { id: 'card', label: '신용·체크카드', note: '결제 창에서 카드사와 할부 개월을 고릅니다.' },
      { id: 'npay', label: '네이버페이', note: '휴대폰에서는 네이버페이 결제 창이 바로 열리고, PC에서는 결제 창의 N Pay 탭에서 결제합니다.' },
      { id: 'kakaopay', label: '카카오페이', note: '휴대폰에서는 카카오페이 결제 창이 바로 열리고, PC에서는 결제 창의 카카오페이 탭에서 결제합니다.' },
    ],
  };

  // 관리자 어드민에서 고친 값(content/site.json → 빌드가 페이지마다 window.JAM_OVERRIDES 로 넣는다): 상품 기본 정보·사진, 3단 옵션 가격
  const OV = (typeof window !== 'undefined' && window.JAM_OVERRIDES) || {};
  // 어드민 '새 상품 등록'으로 넣은 상품(content/site.json 의 added, 번호 101부터 — tools/admin/products.mjs): 위 PRODUCTS 와 같은 모양으로 끝에 붙인다
  for (const a of Array.isArray(OV.added) ? OV.added : []) {
    const id = +(a && a.id);
    if (!(id > 0) || !Array.isArray(a.imgs) || !a.imgs.length || PRODUCTS.some(p => p.id === id)) continue;
    PRODUCTS.push({ id, cat: a.cat || 'bedding', key: a.key || '', name: a.name || '', short: a.short || a.name || '', summary: a.summary || '',
      list: +a.list || +a.price || 0, price: +a.price || 0, badges: Array.isArray(a.badges) ? a.badges : [], rating: +a.rating || 0, reviews: +a.reviews || 0,
      imgs: a.imgs.slice(), points: Array.isArray(a.points) ? a.points : [], store: a.store || STORE, ...(a.brand ? { brand: a.brand } : {}), ...(a.origin ? { origin: a.origin } : {}), added: true, ...(a.hidden ? { hidden: true } : {}) });
  }
  for (const p of PRODUCTS) { const o = (OV.products || {})[p.id]; if (o) Object.assign(p, o); }
  // 숨긴 새 상품은 사이트·결제 서버에서 뺀다(어드민만 window.JAM_SHOW_HIDDEN 으로 본다)
  if (!(typeof window !== 'undefined' && window.JAM_SHOW_HIDDEN)) for (let i = PRODUCTS.length - 1; i >= 0; i--) if (PRODUCTS[i].hidden) PRODUCTS.splice(i, 1);
  if (OV.options29) for (const k of ['price', 'list']) Object.assign(OPTIONS_29[k], OV.options29[k] || {});   // 예전 저장 형식(3단 가격표만)

  // ───────── 상품 옵션(어드민 '상품 › 옵션'): 옵션 묶음(사이즈·두께·색상 등, 최대 4개)과 선택지, 가격이 달라지는 묶음의 조합별 판매가·정가·품절
  // opts = { groups: [{ id, name, note, price: 가격이 달라지는 묶음인지, values: [{ id, label, sub, hex, img: 사진 번호, off: 품절 }] }],
  //          prices: { '<가격 묶음 값 id 를 '-' 로 이은 것>': { price, list, off } } }
  // 장바구니·주문 key = `${상품 번호}-${묶음 순서대로 값 id 를 '-' 로}` (3단: 29-12-SS-gray). 가격 묶음이 없으면 기본 정보의 판매가 하나
  // 브라우저(상품 페이지·장바구니·주문서)와 결제 서버(tools/pay/seedpay.mjs)가 이 함수를 같이 쓴다
  const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  const OPT = {
    of: p => (p && p.opts && Array.isArray(p.opts.groups) && p.opts.groups.length ? p.opts : null),
    combos: groups => groups.reduce((acc, g) => acc.flatMap(a => g.values.map(v => [...a, v.id])), [[]]),
    pkey: (o, vals) => o.groups.map((g, i) => (g.price ? vals[i] : null)).filter(x => x != null).join('-'),
    row(p, vals) {
      const o = OPT.of(p);
      return o.groups.some(g => g.price) ? (o.prices || {})[OPT.pkey(o, vals)] : { price: p.price, list: p.list };
    },
    info(p, vals) {   // 고른 값(묶음 순서) → 한 줄 정보. 없는 옵션이면 null
      const o = OPT.of(p); if (!o || !Array.isArray(vals) || vals.length !== o.groups.length) return null;
      const vs = o.groups.map((g, i) => g.values.find(v => v.id === vals[i])); if (vs.some(v => !v)) return null;
      const r = OPT.row(p, vals); if (!r || !(r.price > 0)) return null;
      const im = vs.filter(v => v.img != null && p.imgs[v.img]).pop();
      return { key: `${p.id}-${vals.join('-')}`, vals: vals.slice(), label: vs.map(v => v.label + (v.sub ? ' ' + String(v.sub).replace(/\s*×\s*/g, '×') : '')).join(' / '),
        price: r.price, list: r.list >= r.price ? r.list : r.price, img: im ? p.imgs[im.img] : p.imgs[0], off: !!(r.off || vs.some(v => v.off)) };
    },
    parse(p, key) { const m = String(key || '').match(/^(\d+)-(.+)$/); return m && p && +m[1] === p.id ? OPT.info(p, m[2].split('-')) : null; },
    range(p, part) {   // part: 묶음별 고른 값(안 고른 곳은 null) → 살 수 있는 조합의 최저·최고가
      const o = OPT.of(p); let lo = Infinity, hi = 0;
      for (const vals of OPT.combos(o.groups)) {
        if (part && part.some((v, i) => v != null && v !== vals[i])) continue;
        const inf = OPT.info(p, vals); if (!inf || inf.off) continue;
        lo = Math.min(lo, inf.price); hi = Math.max(hi, inf.price);
      }
      return hi ? { lo, hi } : null;
    },
    names: (o, sep) => { const n = o.groups.map(g => g.name); return sep ? josa(n.join(sep), '을', '를') : n.length === 1 ? josa(n[0], '을', '를') : josa(n[0], '과', '와') + ' ' + josa(n.slice(1).join(', '), '을', '를'); },
  };
  // 3단 기본 옵션(위 OPTIONS_29 에서): 두께·사이즈는 가격이 달라지고 색상은 같다. 아이보리는 9번째 사진
  { const p29 = PRODUCTS.find(p => p.id === 29);
    if (p29) p29.opts = {
      groups: [
        { id: 't', name: '두께', note: '침대 위엔 7cm, 바닥엔 12cm', price: true, values: OPTIONS_29.thickness.map(t => ({ id: t.id, label: t.label, sub: t.sub })) },
        { id: 's', name: '사이즈', note: '폭 × 길이 200cm', price: true, values: OPTIONS_29.size.map(s => ({ id: s.id, label: s.label, sub: `${s.w} × 200` })) },
        { id: 'c', name: '색상', note: '', price: false, values: OPTIONS_29.color.map(c => ({ id: c.id, label: c.label, hex: c.hex, ...(c.id === 'ivory' ? { img: 8 } : {}) })) },
      ],
      prices: Object.fromEntries(Object.keys(OPTIONS_29.price).map(k => [k, { price: OPTIONS_29.price[k], list: OPTIONS_29.list[k] }])),
    }; }
  // 어드민에서 고친 옵션(상품별 통째로, null = 옵션 없음)
  for (const [id, o] of Object.entries(OV.opts || {})) { const p = PRODUCTS.find(x => x.id === +id); if (p) p.opts = o && Array.isArray(o.groups) && o.groups.length ? o : null; }
  // 옵션 가격이 있는 상품: 대표 가격 = 살 수 있는 조합 중 가장 싼 판매가(정가도 그 조합), 가격이 여러 개면 '~부터' 표시(from)
  for (const p of PRODUCTS) {
    const o = OPT.of(p); p.from = false;
    if (!o || !o.groups.some(g => g.price)) continue;
    const rows = Object.entries(o.prices || {}).filter(([, r]) => r && r.price > 0), live = rows.filter(([, r]) => !r.off), use = live.length ? live : rows;
    if (!use.length) continue;
    const [, cheap] = use.sort((a, b) => a[1].price - b[1].price)[0];
    p.price = cheap.price; p.list = cheap.list >= cheap.price ? cheap.list : cheap.price;
    p.from = new Set(use.map(([, r]) => r.price)).size > 1;
  }
  // 3단 안내(홈 옵션 탐색·글 생성기·llms.txt)가 쓰는 가격표도 옵션 가격과 맞춘다(두께-사이즈 조합이 그대로 있을 때)
  { const p29 = PRODUCTS.find(p => p.id === 29), o = OPT.of(p29);
    if (o && o.groups[0] && o.groups[0].id === 't' && o.groups[1] && o.groups[1].id === 's')
      for (const k of Object.keys(OPTIONS_29.price)) { const r = (o.prices || {})[k]; if (r && r.price > 0) { OPTIONS_29.price[k] = r.price; OPTIONS_29.list[k] = r.list >= r.price ? r.list : r.price; } } }
  // 시세 비교의 잠스쿨 값(바닥형 12cm 슈퍼싱글)도 지금 판매가로 — 홈 '하루 약 N원'·시세 막대·llms.txt·글 생성기(2026-12-22: 10월 가격 239,000원이 남아 있었음)
  if (OPTIONS_29.price['12-SS'] > 0) MARKET.ours.v = OPTIONS_29.price['12-SS'];
  // 어드민 '홈 화면'·'구매평'·'자주 묻는 질문'·'기본 정보' 에서 고친 목록(blocks: 목록은 통째로, 묶음은 바뀐 칸만)·상품정보 제공고시(notice)
  const B = OV.blocks || {};
  const LISTS = { HERO_SLIDES, TRUST, FEATURES, USES, TESTS, REVIEWS, SHORT_REVIEWS, PHOTOS, FAQ, CHECKS, POPUPS, EVENTS };
  for (const [k, arr] of Object.entries(LISTS)) if (Array.isArray(B[k])) arr.splice(0, arr.length, ...B[k]);
  if (B.CS) { Object.assign(CS, B.CS); CS.telHref = 'tel:' + String(CS.tel).replace(/\D/g, ''); }
  if (B.MARKET) Object.assign(MARKET, B.MARKET);
  for (const [id, rows] of Object.entries(OV.notice || {})) if (Array.isArray(rows)) NOTICE[id] = rows;
  // 구매평은 상품별(pid = 상품 번호). 예전 형식(구매평 글만·사진 주소만)은 3단(29) 것으로 본다
  REVIEWS.forEach(r => { if (r.pid == null) r.pid = 29; });
  SHORT_REVIEWS.splice(0, SHORT_REVIEWS.length, ...SHORT_REVIEWS.map(t => typeof t === 'string' ? { pid: 29, text: t } : t));
  PHOTOS.splice(0, PHOTOS.length, ...PHOTOS.map(s => typeof s === 'string' ? { pid: 29, src: s } : s));

  // 구매평 수·평점의 기준(공식몰 상품 페이지 값. 공식몰 구매평에는 스마트스토어에서 연동된 구매평이 함께 들어 있다)
  const REVIEW_BASIS = B.REVIEW_BASIS || '2026년 11월 16일 기준(스마트스토어 구매평 포함)';

  window.JAM = { REVIEW_BASIS, PRODUCTS, OPTIONS_29, OPT, REVIEWS, SHORT_REVIEWS, PHOTOS, TESTS, FAQ, USES, CS, FEATURES, MARKET, CHECKS, CATEGORIES, CHECKOUT, NOTICE, HERO_SLIDES, TRUST, POPUPS, EVENTS };
})();
