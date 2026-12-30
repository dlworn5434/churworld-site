export type WikiEntry = {
  href: string;
  title: string;
  description: string;
  keywords?: string;
  icon?: string;
};

export type WikiSection = {
  title: string;
  eyebrow: string;
  entries: WikiEntry[];
};

export const wikiSections: WikiSection[] = [
  {
    title: '처음 오셨나요?',
    eyebrow: 'START HERE',
    entries: [
      { href: '/guide', title: '빠른 시작 요약', description: '가입, 전용 클라이언트와 첫 활동을 한 페이지로 확인', keywords: '빠른 시작 요약 접속 전용클라이언트 디스코드' },
      { href: '/guide/basic/start', title: '첫걸음 가이드', description: '디스코드 가입·인증, 전용 클라이언트 접속과 추천 진행 순서', keywords: '초보 시작 입문 가입 디스코드 인증 화이트리스트 전용클라이언트 길라잡이' },
      { href: '/guide/basic/troubleshooting', title: '접속 문제 해결', description: '런처 실행과 로그인, 접속 거절, 리소스팩과 단축키 문제 해결', keywords: '접속오류 접속문제 접속안됨 접속실패 서버접속 런처 실행 다운로드 업데이트 설치 화리 화리등록 화리정보 화리변경 문의센터 서버이용문의 다운로드실패 화이트리스트 디스코드 인증 Microsoft 로그인 계정 전용클라이언트 리소스팩 리소스팩오류 팩적용 ShiftF 쉬프트F 단축키 메뉴안열림 안열려요 안돼요 문의' },
      { href: '/guide/basic/tutorial', title: '공항 로비와 스폰 안내', description: '첫 이름 등록, 비행기 타기, 시청 실습과 상점 위치', keywords: '안내 맵 공항 로비 신규 시작 한닉 닉네임 01번 02번 생활안내원 비행기 NPC 출발 스폰 월드맵 NPC위치 위치 좌표 시청 직업실습 선착장 교환소' },
      { href: '/guide/basic/menu', title: '메뉴 사용법', description: '통합 메뉴, 지도·비행·채팅 단축키와 키보드 설정', keywords: '메뉴 shiftf 통합메뉴 단축키 키보드 키변경 N M G H 지도 비행 채팅 워프 상점 거래소 음악 플레이리스트 스폰 BGM 월드맵 큰칭호 이름칭호' },
      { href: '/guide/basic/hud', title: 'HUD와 채팅 설정', description: 'J키 화면 배치·채팅 설정, 공지·귓말 강조와 TAB 생활 레벨', keywords: 'HUD J 설정 배치 편지지 크기 80 투명도 표시 채팅 글자 이모티콘 쿨타임 단축키 숨기기 공지 귓말 강조 알림 TAB 사육사 레벨' },
      { href: '/map', title: '월드 안내', description: '스폰·마을·야생, 지옥·엔더와 탐험 지역', keywords: '지도 월드 이동 워프 야생 지옥 네더 엔더 여울항 하늘섬 월드맵 인벤세이브 사망 인벤토리 유지' },
      { href: '/commands', title: '명령어 모음', description: '자주 쓰는 플레이어 명령어', keywords: '명령 커맨드 도움말' }
    ]
  },
  {
    title: '마을',
    eyebrow: 'VILLAGE',
    entries: [
      { href: '/guide/basic/village', title: '마을 시작하기', description: '내 마을 만들기, 마을 찾기, 홈 설정과 비행', keywords: '마을 마을생성 마을가입 마을찾기 마을월드 마을스폰 홈 비행 마을플라이 정착' },
      { href: '/guide/basic/village-land', title: '마을 점유와 권한', description: '청크 점유와 해제, 그룹별 권한, 바이옴과 로그', keywords: '점유 땅 해제 클레임 청크 그룹 마을권한 권한설정 프리셋 PVP 바이옴 마을로그 로그막대기' },
      { href: '/guide/basic/village-members', title: '마을원과 직책', description: '마을원 초대, 직책과 위임, 탈퇴와 해체 전 확인할 일', keywords: '마을원 초대 마을초대 마을수락 마을거절 마을탈퇴 탈퇴 마을이전 이사 마을해체 마을복구 추방 직책 위임 부마을장 매니저 잠금' },
      { href: '/guide/basic/village-visits', title: '공개 마을과 손님', description: '다른 마을 방문, 출입 권한과 손님 초대', keywords: '마을목록 공개마을 마을방문 출입 승인 공개홈 손님초대 마을손님 손님수락 손님거절 외부인' },
      { href: '/guide/basic/village-farming', title: '마을 경작지', description: '공동 경작지 지정과 해제, 레벨과 점유에 따른 한도', keywords: '마을경작지 경작지한도 농지 화분 농사 농장 밭 청크제한 경작지설정 경작지정보 작물보호' },
      { href: '/guide/basic/village-growth', title: '마을 성장과 세금', description: '마을 스킬과 축복 받기, 기여도·조공·금고와 주간 세금', keywords: '마을성장 마을레벨 마을스킬 축복 효과받기 액티브 활력 패시브 마을활동 기여도 조공 세금 마을금고 출금 마을랭킹 인원한도 점유한도' }
    ]
  },
  {
    title: '정착과 편의',
    eyebrow: 'SETTLEMENT',
    entries: [
      { href: '/guide/basic/construction', title: '마을 건축', description: '건설 도면, 가구 설치와 회수, 24시간 효과 타워', keywords: '마을 건축 건설 도면 츄르 코인 건차 도구함 회수 반환 원목 묶음 장식 가구 앉기 눕기 중세 시장 주점 효과 타워 나무신 땅의신 24시간 자정 유지비 HybridBuild 가을들판 250 벽 천장 풍차 허수아비 건초더미 가랜드' },
      { href: '/guide/basic/storage', title: '자동 창고 정리', description: '투입함과 액자로 품목별 자동 분류, 창고 생성과 관리', keywords: '창고 자동창고 자동정리 창고정리 투입함 상자 큰상자 액자 분류 필터 바닐라 보관 새로고침 일시정지 LifeStorageSorter' },
      { href: '/guide/basic/travel', title: '이동과 홈', description: '개인 홈, 랜덤 이동, 스폰 월드맵과 엘리베이터', keywords: '홈 셋홈 공개홈 rtp back 스폰 월드맵 중앙 안내도 썰매 상점 강화소 목적지 엘리베이터 이동' },
      { href: '/guide/basic/camera', title: '카메라와 벽 사진', description: '촬영·편집, 사진첩 30장과 벽 사진 설치 한도', keywords: '카메라 사진 촬영 필름 인화 사진첩 30장 벽사진 스티커 필터 줌 churcamera ccamera' },
      { href: '/guide/basic/bag', title: '가방', description: '코인·프리미엄 독립 확장, 모두 넣기·꺼내기와 로얄 보너스 공간', keywords: '가방 인벤토리 가방필터 모두넣기 모두꺼내기 필터 심층암 확장 츄르코인 455 코인10회 프리미엄확장권 20회 독립 자동획득 로얄 27칸 279칸 306칸 31줄 34줄' },
      { href: '/guide/basic/mailbox', title: '우편함', description: '아이템 발송·수령, 보관 기간과 시스템 회수품', keywords: '우편 메일 발송 수령 보관함 회수품 만료 입장권 빨간우편함' },
      { href: '/guide/basic/shop', title: '상점과 거래', description: '종합상점, 원격상점, 후원 상품과 추천 보상', keywords: '상점 종합상점 원격상점 후원누적금 패키지 나무상점 황금원목 황금나무 판매 거래소 후원상점 츄르 물물교환 재분배 주문서 마을비행 이용권 요리시세 추천상자 가챠수령 보상' },
      { href: '/guide/basic/marketplace', title: '유저 거래소', description: '28일 매물 등록, 구매 주문에 한 묶음 판매와 정산', keywords: '거래소 등록 판매 구매주문 삽니다 팝니다 검색 수수료 보관함 정산 에스크로 28일 묶음' },
      { href: '/guide/basic/free-market', title: '자유시장', description: '스폰 좌판 대여, 판매·매입, 보관함과 정산', keywords: '자유시장 개인상점 천막 자리 임대 7일 삽니다 팝니다 연장 수수료 정산' },
      { href: '/guide/basic/economy', title: '재화·교환·ATM', description: '스폰 교환소 9종, 로얄 원격 교환과 츄르 환전', keywords: '돈보내기 돈주머니 송금 pay 재화 물물교환 무지개물고기 금별 생활조각 강화조각 고급화분 작물교환 ATM 츄르 환전 NPC 로얄 원격 교환소 생활교환소 상인 우클릭' },
      { href: '/guide/basic/requests', title: '의뢰', description: '일일·주간·월간 목표와 새로고침', keywords: '의뢰 퀘스트 마을 기여도 활력 일일 주간 월간 새로고침 보상' },
      { href: '/guide/basic/codi', title: '코디와 뽑기', description: '진열대 구매와 염색, 코디 선택권과 장비 스킨', keywords: '코디 염색 물감붓 진열대 한정 치장 영웅 방어구 패키지 뽑기 선택권 보유중 필터 도구스킨 방어구스킨 내구도 등급 외형 복구 추출기 마일리지 모자 날개' },
      { href: '/guide/basic/drawing', title: '그림 그리기', description: '그림 도구·색상환·음영, 작품 관리와 지도 출력', keywords: '그림 ChurPaint 자체 캔버스 저장 지도 작품 붓 에어브러시 그림자 빛 색상환 HEX RGB HSV 색혼합 액자 관람' },
      { href: '/guide/basic/diving-chair', title: '잠수 서버와 별 포인트', description: '전용 잠수 서버, 별 판매와 프리미엄 의자 등록', keywords: '잠수 이동 종료 AFK 별 창고 판매 포인트 프리미엄 의자 등록 서버추천 음성채널 디스코드' }
    ]
  },
  {
    title: '탐험과 취미',
    eyebrow: 'EXPLORATION & HOBBIES',
    entries: [
      { href: '/guide/basic/pets', title: '츄르냥 부화와 탐험', description: '부화와 탐험, 직업별 작업·기력 관리, 펫이 멈췄을 때 확인할 것', keywords: '츄르냥이 펫 펫샵 알 펫알 부화기 야생알 뽑기냥 부화의모래 드릴 전기톱 트랙터 트랙터창고 후라이팬 어부 낚시가방 낚시효과 자동낚시 펫작업 기력 자동급식 보조효과 훈장 중복 승급 펫이안돼요 작업중단 간식 성장정수 탐험일지 외형 등록권' },
      { href: '/guide/basic/harbor', title: '여울항과 첫 항해', description: '첫 배 받기, 갑판 낚시, 해루질과 선박 증축', keywords: '여울항 바다 항해 선장 츄르냥 나루 선박개조 항해기록 조선소 증축재료 해루질 어창 정박 부두 선착장 희귀어' },
      { href: '/guide/basic/skyfield', title: '하늘섬 원정', description: '원정권 구하기, 출항, 화물 운반과 메달 교환', keywords: '하늘섬 하늘필드 하늘원정권 원정종 15분 화물 기중기 카드 하늘메달 입장권조각 교역상' },
      { href: '/guide/basic/riding', title: '라이딩', description: '탈것 구입과 탑승, 운전 키와 내리는 방법', keywords: '라이딩 탈것 자전거 킥보드 레트로 스쿠터 뭉게구름 마법 양탄자 경적 하차' },
      { href: '/guide/basic/emotes', title: '이모트와 함께 춤추기', description: 'B키 휠 설정, F키로 참여하는 동작과 뽑기', keywords: '이모트 감정표현 춤 댄스 B키 휠 기차 칙칙폭폭 강강술래 함께 합류 뽑기' },
      { href: '/guide/basic/instruments', title: '악기와 합주', description: '악보 작성·저장, 독주와 2~8인 합주', keywords: '악기 음악 악보 MML 화음 합주 파티 작곡 보관함 미리듣기 전자피아노 바이올린 기타 드럼 플루트 하프 연주' }
    ]
  },
  {
    title: '후원',
    eyebrow: 'SUPPORT',
    entries: [
      { href: '/support/charge', title: '캐시 충전 체험', description: '실제 결제 없이 계좌이체와 가상계좌 충전 절차 확인', keywords: '후원 캐시충전 결제체험 결제내역 충전내역 계좌이체 가상계좌 충전금액 환불' },
      { href: '/support/membership', title: '츄르냥 멤버십', description: '등급별 가격, 즉시 이동, 수리와 로얄 편의 기능', keywords: '후원 멤버십 츄르냥 골드츄르냥 로얄츄르냥 혜택 이용권 수리 한닉 정산권 닉네임 컬러권 그라데이션 두글자 변경권 가방27칸 vip' },
      { href: '/guide/basic/benefits', title: '등급 혜택 비교', description: '기본·츄르냥·골드·로얄 등급의 편의 기능 비교', keywords: '등급 혜택 비교 rtp 홈 잠금 제작대 back 수리 가방 비행' }
    ]
  },
  {
    title: '전투·모험',
    eyebrow: 'COMBAT & ADVENTURE',
    entries: [
      { href: '/combat/tower', title: '더 타워', description: '1~4인 원정, 장비 공방, 모험과 무한 회랑', keywords: '더타워 탑 무한회랑 모험 공방 기믹 갈림길 회피 준비취소 이펙트 음악 30층 파티 입장권 횟수 난이도 증강 유물 장비 장신구 천장 공명 강화 규율 랭킹전', icon: 'lifeblacksmith.png' },
      { href: '/combat/minigames', title: '미니게임', description: '스폰 게임센터에서 체스와 야추 즐기기', keywords: '게임센터 미니게임 보드게임 체스 야추 주사위 참여 관람차 랭킹' },
      { href: '/combat/echoes', title: '잔향록', description: '행동·원정·전투·동료를 성장시키는 서버 판정형 RPG', keywords: '잔향록 지역 행동 원정 오프라인 창고 장비 일식보관층 기록과제 표본 작업장 동료 공명', icon: 'lifeknowledge.png' }
    ]
  },
  {
    title: '생활 콘텐츠',
    eyebrow: 'LIFE CONTENTS',
    entries: [
      { href: '/life/miner', title: '광부', description: '일곱 채광 스킬, 폭발은 예술 충전과 황금광로 분기', keywords: '드릴 채광 광산 광맥 폭발은예술 폭발 충전 광맥파괴 암벽분쇄 광부각성 광부의각성 황금광로 부채꼴 과열 콤보 콤보마스터 충전 블랙홀 단축키 각성', icon: 'lifemine.png' },
      { href: '/life/fisher', title: '어부', description: '낚시 미니게임, 황금 어장, 보물과 파츠 승급', keywords: '낚시 물고기 여울항 황금어장 바다의선물 청크미끼 떡밥 쌍걸 보물상자 비늘 승급 파츠 바늘 줄 릴 수명 옵션 재설정 타이밍 균형 화살표 보물', icon: 'lifefish.png' },
      { href: '/life/farmer', title: '농부', description: '커스텀 작물, 풍요 수확의 추가 수확 확률과 급수 물탱크', keywords: '트랙터 농부츄르냥 농사 작물 씨앗 수확 풍요수확 추가수확 숙련 경험치 화분 청크 100 제한 계절 봄 여름 가을 겨울 물뿌리개 스프링클러 스프링쿨러 물탱크 급수 자동급수 고정성장 성장속도 신비한수액 철블록 비닐하우스 허수아비 단축키', icon: 'lifefarm.png' },
      { href: '/life/woodcutter', title: '나무꾼', description: '마을 공동 벌목, 묘목 반환·재식재와 일곱 스킬', keywords: '전기톱 벌목 나무 커스텀 고목 도끼 강인한도끼 목재잔재 숲의분노 되살아나는숲 금빛수관 연속참격 숲의파동 스탯 재식재 묘목 반환 공동벌목 2x2 황금원목 신비한수액 지역활력', icon: 'lifewoodcutter.png' },
      { href: '/life/breeder', title: '사육사', description: '동물 생산에 필요한 공간, 수확과 마을 탈퇴 시 동물 회수', keywords: '사육 목장 소 돼지 양 닭 토끼 소환 활동공간 자동회수 탈퇴 회수 생산 수확 검 패시브 스탯 품질교환 강화석 축산물 은빛검무 목장의파동 별빛소나기 무리의호흡', icon: 'lifebreederjob.png' }
    ]
  },
  {
    title: '생산 콘텐츠',
    eyebrow: 'PRODUCTION',
    entries: [
      { href: '/life/chef', title: '요리사', description: '주방 조작, 한 번 클릭 재료 준비와 비법 양념 설정, 열기·손질 보너스', keywords: '생산 요리 주방 손질도마 손질칼 후라이팬 냉장고 재료 공급 자동배출 조리 품질 음식 마나 회복 배부름 뒤집개 보조손 내구성 동시조리 달아오른주방 칼과불의호흡 손질보너스 츄르냥 요리함께하기 연속조리 재료자동준비 자동투입 비법양념 ON OFF 떡밥', icon: 'lifecook.png' },
      { href: '/life/blacksmith', title: '대장술', description: '제련, 제작, 재료 절약과 추가 결과물', keywords: '생산 대장장이 대장술 제련 제작 화로 모루', icon: 'lifeblacksmith.png' }
    ]
  },
  {
    title: '생활·생산 안내',
    eyebrow: 'LIFE GUIDE',
    entries: [
      { href: '/life/growth', title: '성장 구조', description: '생활력과 황금 아이템, 공용 스탯·직업 숙련도·스킬 랭크', keywords: '생활력 /생활력 복귀 스탯초기화 스킬초기화 초기화 스탯투자 재분배 펫 수집 황금아이템 공용 2레벨 1포인트 숙련도 80 재분배 근로 지식 감각 행운 스탯 투자 포인트 직접20 확장25 유효35 스킬확장 생산', icon: 'lifework.png' },
      { href: '/life/recipes', title: '생활 제작법', description: '재료 자동 배치, 6칸 대기열과 생활 제작법', keywords: '여울항 츄르스톤 낚싯대강화 그래플링앵커 조약돌뭉치 제작법 조합법 재료 자동배치 좌클릭 우클릭 대기열 작업대 흔한 화로 물뿌리개 스프링클러 생활 조각 강화석 큐브 드라코라이트', icon: 'lifeblacksmith.png' },
      { href: '/life/equipment', title: '장비·강화·큐브', description: '강화·장비스탯 탭, 야간투시 룬과 슈프림 큐브·이탈 옵션', keywords: '드라코라이트 드라코 얻기 강화 시연 소유권 각인서 장비스탯 스탯분배 강화석 별강화 장비강화 큐브 재설정 보존 저장잠재등급 적용등급 큐브적용상한 +0 +3 +5 +8 레어 에픽 유니크 레전드리 가열 야간투시룬 슈프림 이탈 강화탭 장비스탯탭', icon: 'lifesense.png' },
      { href: '/life/codex', title: '생활 도감', description: '9개 대분류 209종, 개별·일괄 등록과 영구 보상', keywords: '생활 도감 수집 등록 가능 등록하기 확인 후 등록 Shift 최대등록 보상 광부 농부 어부 요리사 나무꾼 사육사 금별요리 축산물 생존 기타 방어구 고대도시 시련 고고학 허기 마나 체력 인벤 일괄등록 한번에등록 카테고리 재클릭 부분등록', icon: 'lifeknowledge.png' },
      { href: '/life/systems', title: '주요 시스템', description: '스킬 랭크, 지역 활력, 강화석 획득과 장비 성장', keywords: '스킬랭크 지역활력 작업대 화로 의뢰 도감 생활조각 파편 강화석 마나 큐브 장비 생산 사육 황금축산물 요일 경험치', icon: 'lifeknowledge.png' },
      { href: '/life/faq', title: '생활·생산 FAQ', description: '생활·생산 콘텐츠 자주 묻는 질문', keywords: '질문 도움 생산' },
      { href: '/guide/life', title: '생활·생산 통합 가이드', description: '직업 선택부터 요리·도감·장비 성장까지 한눈에 보는 안내', keywords: '생활 생산 통합 안내 가이드 직업 선택 요리 도감 장비 성장' }
    ]
  },
  {
    title: '서버 안내',
    eyebrow: 'SERVER INFO',
    entries: [
      { href: '/notice', title: '위키 이용 안내', description: '전체 목차와 현재 제공하는 문서 안내', keywords: '위키 목차 안내 찾기' },
      { href: '/rules', title: '서버 규칙', description: '마인크래프트와 디스코드에서 함께 지켜야 할 이용 기준', keywords: '규칙 경고 정지 차단 제재 신고 무고 디스코드 개인 DM 괴롭힘 PVP 테러 사기 거래 도박 시세조작 버그 모드 매크로 핵 엑스레이 감마 데이터추출 이모트 마을이전 마을탈퇴 알림 아이템정산 배상 계정공유 공장 자동화 레드스톤 피스톤 수레 호퍼 채굴 평지화 동물 스포너 스킨 닉네임' },
      { href: '/banned-mods', title: '금지 모드', description: '금지 모드·리소스팩 목록과 기능별 제한, 경고 1~5점 안내', keywords: '금지 모드 리소스팩 경고 1~5점 감마 Gamma Fullbright Litematica EasyPlace Printer 셰이더 밝기 기본설정 Complementary CaveLighting 매크로 핵 엑스레이 X-Ray AutoEat AutoArmor AutoTool AutoTotem ItemScroller' },
      { href: '/terms', title: '이용 약관', description: '서비스 이용 및 운영 정책', keywords: '약관 정책' }
    ]
  }
];

export const searchEntries = wikiSections.flatMap((section) =>
  section.entries.map((entry) => ({ ...entry, section: section.title }))
);

export function findSection(pathname: string) {
  return wikiSections.find((section) => section.entries.some((entry) => entry.href === pathname));
}
