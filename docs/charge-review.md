# 츄르월드 캐시 충전 테스트

기본 주소는 [캐시 충전 체험](https://wiki.churworld.kr/support/charge/)입니다. 이 페이지에서 실제 돈을 받거나 게임에 명령을 보내는 경로는 없습니다. 운영 키로 바꾸어도 결제를 열 수 없습니다.

## 공개 체험

- 고정된 가상 계정으로 최소 1,000원부터 1원 단위로 입력합니다. 1원당 1캐시이고 49,999원은 체험 전용 1회 상한입니다. 실거래 한도는 별도 협의가 필요합니다.
- 계좌이체를 선택해 승인을 체험하거나, 가상계좌를 선택해 발급 → 입금 대기 → 입금 완료 또는 취소를 체험할 수 있습니다. 실제 입금 계좌는 제공하지 않습니다.
- 현재 탭의 `sessionStorage`에 체험 주문번호, 시각, 금액, 방법, 상태를 기록합니다. 24시간 이내 최근 20건을 표시하며 사용자가 내역을 지울 수 있습니다. 이 내역은 결제 증빙으로 사용할 수 없습니다.
- 체험 중에는 결제 서버를 호출하거나 토스 스크립트를 불러오지 않습니다. 일반 위키 페이지는 정적 파일로 유지하고 `/api/charge/*`만 Pages Functions로 보냅니다.

## 토스 테스트 상점 연결

1. [토스 개발자센터](https://developers.tosspayments.com/my/api-keys)에서 테스트 상점의 **API 개별 연동** 키를 확인합니다. 한 상점의 같은 세트만 사용합니다. [키 종류 안내](https://docs.tosspayments.com/reference/using-api/api-keys)
2. Cloudflare에 테스트 전용 D1을 준비하고 [초기 스키마](../migrations/0001_charge_test.sql)를 적용합니다. 운영 게임 데이터베이스와 연결하지 않습니다.
3. Pages 프로젝트의 실제 위키 도메인을 제공하는 환경에 다음 값을 설정하고 새로 배포합니다. 값은 저장소, 채팅, 빌드 로그, `PUBLIC_` 변수에 넣지 않습니다. [Pages 바인딩 안내](https://developers.cloudflare.com/pages/functions/bindings/)

| 이름 | 종류 | 설정 |
| --- | --- | --- |
| `CHARGE_DB` | D1 바인딩 | 전용 테스트 데이터베이스 |
| `TOSS_TEST_CLIENT_KEY` | 환경변수 | `test_ck_`로 시작하는 클라이언트 키 |
| `TOSS_TEST_SECRET_KEY` | 암호화한 비밀값 | `test_sk_`로 시작하는 시크릿 키 |
| `TOSS_TEST_SECURITY_KEY` | 암호화한 비밀값 | 웹훅 서명 검증용 64자리 보안 키 |
| `CHURU_PAYMENT_MODE` | 환경변수 | 테스트를 열 때만 `toss-test` |

4. 테스트 상점의 `DEPOSIT_CALLBACK` 이벤트를 `https://wiki.churworld.kr/api/charge/webhook`에 등록합니다. [웹훅 서명 검증](https://docs.tosspayments.com/reference/using-api/webhook-events)과 [가상계좌 연동](https://docs.tosspayments.com/guides/v2/payment-window/integration-virtual-account)을 참고합니다.
5. [토스 테스트 모드](https://wiki.churworld.kr/support/charge/?mode=toss)에서만 연동을 확인합니다. 준비가 안 된 경우 이 화면은 결제를 차단합니다. 상점 키나 D1이 없으면 일반 체험만 이용할 수 있습니다. 웹훅 보안 키가 없으면 입금 통지는 거부됩니다.
6. 테스트가 끝나면 `CHURU_PAYMENT_MODE`를 제거하고 재배포합니다. 토스 테스트 주문이 남아 있으면 전용 DB 보관 기간과 삭제를 따로 확인합니다. 테스트 중에는 7일이 지난 주문을 조회에서 제외하고 다음 세션이 열릴 때 정리합니다.

## 확인할 동작

- `npm run test:charge`로 Node.js 22.13 이상에서 메모리 SQLite와 모의 결제 응답을 사용한 검사를 실행합니다. `npm run build` 후 `node --experimental-strip-types --test tests/charge-page.test.mjs tests/wiki-search.test.mjs`로 출력 파일과 위키 검색도 확인합니다.
- 결제창이 복귀한 뒤에도 주문 소유 세션, 결제 식별값, 금액, 통화, 수단과 토스 승인 응답을 확인해야 완료됩니다. 승인 전 주문은 30분 뒤 만료되고, 같은 세션의 새 주문은 10분에 10건으로 제한합니다.
- 가상계좌 발급 후에는 입금 대기로 표시됩니다. **실제 송금 없이** 개발자센터의 테스트 입금 처리로 확인합니다. 통지의 서명, 5분 이내 전송 시각, 최초 승인에서 보관한 검증값을 확인하고 토스에 다시 조회합니다. 중복 통지, 입금 오류로 인한 대기 복귀, 취소, 만료도 확인합니다.
- 확인 결과는 테스트 주문 상태에만 반영합니다. 실서비스 도입에는 PG의 업종·수단별 승인과 인증 요건, 판매자 정보와 거래 조건, 게임 계정 소유 확인, 중복 지급 방지, 환불과 정산 대조 기능이 필요합니다.
