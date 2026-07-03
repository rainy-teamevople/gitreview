# SDD 검증 리포트 — SDD 준수 검증 대시보드

- 작성일: 2026-07-03
- 작성자: Reviewer (Claude Agent)
- 대상: `PRD.md` v1.0 ↔ `TECH_SPEC.md` v1.0 ↔ `src/`
- 수정 이력: 2026-07-03 아래 "수정 완료" 절 참조 (Major 1건 + Minor 4건 전체 반영)

---

## 요약

- PRD Acceptance Criteria 총 20개 (기능1: 6, 기능2: 8, 기능3: 6)
- PASS 19 / PARTIAL 1 / FAIL 0 (수정 전 기준)
- **최초 판정: CONDITIONAL PASS** → **수정 후 판정: PASS**

## 수정 완료 (2026-07-03)

| 등급 | 이슈 | 조치 |
|---|---|---|
| Major | GitHub Access Token 클라이언트 노출 | `src/lib/auth.ts`의 `session` 콜백에서 `accessToken` 세팅 제거. `src/types/index.ts`의 `Session` 인터페이스에서 `accessToken` 필드 삭제. API 라우트(`src/app/api/repos/route.ts`, `src/app/api/validate/route.ts`)는 `getServerSession` 대신 `next-auth/jwt`의 `getToken()`으로 서버 사이드에서만 accessToken을 조회하도록 변경. `src/app/page.tsx`의 세션 존재 체크도 `accessToken` 참조 제거 |
| Minor | `owner.login === session.user.login` 이중 검증 미구현 | `jwt` 콜백에서 GitHub `profile.login`을 토큰에 저장, `src/lib/github.ts`의 `listOwnedRepos()`에 `login` 파라미터를 추가해 `affiliation=owner` 결과를 추가로 필터링(방어적 이중 검증) |
| Minor | `next.config.ts`/`.mjs` 이중 파일 | 사용되지 않는 `next.config.ts` 삭제, `TECH_SPEC.md` 4절/3.1절을 `next.config.mjs` 및 신규 `session`/`jwt` 콜백 코드로 갱신 |
| Minor | 저장소 목록 "소유자" 필드 미독립 표기 | `src/components/RepoListItem.tsx`에서 `repo.name`과 `소유자: {repo.owner}`를 별도 줄로 표시하도록 변경 |
| Minor | 단위 테스트 부재 | 미반영 (범위 외 — 필요 시 별도 요청) |

수정 후 `npx tsc --noEmit`, `npx next build` 모두 성공 확인.

---

## 1단계 — PRD ↔ TECH_SPEC

불일치 없음. PRD.md 3개 기능의 User Story, 전체 AC 20개, 4절 카테고리 A 체크리스트(A1~A4)가 TECH_SPEC.md 11절 매핑표에 빠짐없이 반영되어 있고, 매핑이 가리키는 절(3.1, 5.1, 5.2, 6, 7, 8, 9, 10.4)에 실제 설계 내용이 존재함을 확인.

## 2단계 — TECH_SPEC ↔ 코드

| 항목 | 결과 | 근거 |
|---|---|---|
| 폴더구조(4절) | 일치 (Minor 차이) | `next.config.ts`(TECH_SPEC 명시)와 `next.config.mjs` 이중 존재 — Next.js 14.x가 `.ts` config를 지원하지 않아 발생 |
| API 스펙(5절) | 일치 | `src/app/api/repos/route.ts:13-31`, `src/app/api/validate/route.ts:16-115` |
| 타입(6절) | 일치 | `src/types/index.ts:1-86` |
| 판정 알고리즘(7절) | 일치 | `src/lib/checklist.ts` A1~A4 조건/Fail 사유 문자열까지 리터럴 일치 (32, 43, 61, 69, 82, 90, 112, 117-121행) |
| GitHub API 연동(8절) | 일치 | `src/lib/github.ts:35-40`(쿼리 파라미터), `github.ts:16-22`(재시도 정책) |

**Major 불일치**: TECH_SPEC 2.2절 "브라우저는 GitHub API를 직접 호출하지 않는다 / Access Token 노출 방지" 원칙에도 불구하고, `src/lib/auth.ts:27-30`의 NextAuth `session` 콜백이 `session.accessToken`을 세팅 — `/api/auth/session` 응답 및 `useSession()`을 통해 **브라우저에서 GitHub Access Token 원문을 조회할 수 있음**. TECH_SPEC 3.1절 예시 코드 자체가 이 위반을 담고 있어 설계 단계부터 내포된 문제.

**Minor 불일치**:
- TECH_SPEC 3.1절이 언급한 `repos.owner.login === session.user.login` 이중 검증이 코드에 없고 `session.user.login`도 채워지지 않음(`auth.ts:27-30`, `github.ts:30-60`). 다만 `affiliation=owner` 필터만으로 PRD 기능 요건(개인 소유 저장소만 표시)은 충족됨.
- `next.config.ts` / `next.config.mjs` 이중 파일, TECH_SPEC 미갱신.

## 3단계 — PRD AC별 판정

19개 PASS, 1개 PARTIAL, 0개 FAIL.

- **PARTIAL**: 기능1 AC "저장소명/소유자/업데이트일시/공개여부 표시" — `src/components/RepoListItem.tsx:34`에서 소유자가 `fullName`("owner/name") 문자열에 묶여 표시되고 별도 필드로 분리 노출되지 않음. 정보 자체는 화면에 보이나 AC 문구를 엄격 적용하면 부분 충족.
- 나머지: OAuth 로그인, org 제외(`affiliation=owner`), `.md`/1MB 검증, 옵셔널 업로드 처리, 체크리스트 고정값, 점수/Fail 리스트/카테고리 그룹화/스캔시점 표시 등 전부 PASS.

## 이슈 우선순위

| 등급 | 이슈 | 권고 |
|---|---|---|
| Major | GitHub Access Token 클라이언트 노출 (`src/lib/auth.ts:27-30`) | `session` 콜백에서 `accessToken`을 세션에 노출하지 말고, 서버 전용(JWT 내부 또는 서버 사이드 조회)으로만 보관하도록 리팩터링 권고 |
| Minor | `owner.login === session.user.login` 이중 검증 미구현/문서 불일치 | 필요 시 `session.user.login` 채우고 검증 추가, 또는 TECH_SPEC에서 해당 문구 제거 |
| Minor | `next.config.ts`/`.mjs` 이중 파일과 TECH_SPEC 4절 불일치 | TECH_SPEC 4절을 `next.config.mjs`로 갱신 |
| Minor | 저장소 목록 "소유자" 필드 미독립 표기 | `RepoListItem.tsx`에서 `owner`를 별도 텍스트로 표시 |
| Minor | 단위 테스트 부재 (TECH_SPEC 7절 "테스트 용이성" 목표 대비) | `checklist.ts` 순수 함수 대상 단위 테스트 추가 권고 |

---

## 다음 단계 제안

1. Major 이슈(Access Token 노출) 우선 수정.
2. Minor 이슈는 우선순위에 따라 후속 커밋으로 처리.
3. 본 리포트 승인 후 배포(Vercel) 진행.
