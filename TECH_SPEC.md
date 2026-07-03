# TECH_SPEC: SDD 준수 검증 대시보드 (SDD Compliance Dashboard)

- 문서 버전: v1.0
- 작성일: 2026-07-03
- 작성자: Architect (Claude Agent)
- 상태: Draft
- 참조 문서: `PRD.md` (v1.0, 2026-07-03)

---

## 1. 개요 및 PRD 참조

본 문서는 `PRD.md`에 정의된 3개 MVP 기능을 Next.js 풀스택 애플리케이션으로 구현하기 위한 기술 설계를 다룬다. 범위는 PRD를 벗어나지 않으며, 아래 3개 기능 및 4절 카테고리 A 체크리스트에 대응하는 설계만 포함한다.

| PRD 기능 | 요약 | 본 문서 대응 절 |
|---|---|---|
| 기능 1 | GitHub OAuth 로그인 및 (개인 소유, Org 제외) 저장소 선택 | 3, 5.1, 8 |
| 기능 2 | PRD.md/TECH_SPEC.md 업로드 및 SDD 준수 검증(카테고리 A) | 3, 5.2, 6, 7, 8 |
| 기능 3 | 검증 결과 대시보드 시각화 | 2, 6, 9 |

PRD 7절 "기술 스택 선호사항"에 따라 다음을 확정 전제로 한다.
- Next.js 풀스택(React + API Route 백엔드)
- GitHub OAuth는 NextAuth.js
- 데이터 영속 저장 없음 — 요청-응답(세션) 단위 In-memory 처리
- Vercel 배포

PRD 5절(Out of Scope)에 따라 다음은 본 설계에서 다루지 않는다: 저장소 자동 스캔에 의한 PRD/TECH_SPEC 문서 추출, 멀티 저장소 비교, Organization 저장소, 멀티테넌시/세션 격리, AST 기반 정적 분석, 검증 이력 저장, 카테고리 B/C/D(Phase 2).

---

## 2. 시스템 아키텍처

### 2.1 전체 구조

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (Client)                        │
│  ┌───────────────┐  ┌────────────────────┐  ┌─────────────────┐ │
│  │ /login         │  │ /repos             │  │ /repos/[owner]/  │ │
│  │ (로그인 화면)   │→ │ (저장소 목록/선택)  │→ │ [repo] (업로드+   │ │
│  │                │  │                    │  │  대시보드)        │ │
│  └───────────────┘  └────────────────────┘  └─────────────────┘ │
│         │  next-auth/react (signIn/signOut/useSession)          │
└─────────┼─────────────────────────────────────────────────────────┘
          │ HTTPS
┌─────────▼─────────────────────────────────────────────────────────┐
│                Next.js App Router (Vercel Serverless)             │
│                                                                     │
│  [Route Handlers / API Routes — Backend 경계]                     │
│  ├─ /api/auth/[...nextauth]   ── NextAuth.js (GitHub Provider)     │
│  ├─ /api/repos                ── GET  개인 소유 저장소 목록 조회    │
│  ├─ /api/validate             ── POST 업로드 문서+저장소 검증 실행   │
│  └─ (내부 lib, DB 없음 — 모두 stateless)                            │
│                                                                     │
│  [lib/ 서버 전용 모듈]                                              │
│  ├─ github.ts     : GitHub REST API 클라이언트 (Octokit)           │
│  ├─ checklist.ts  : 카테고리 A 판정 로직 + 점수 산출                │
│  └─ validators.ts : 업로드 파일 검증(확장자/크기)                   │
└─────────┬───────────────────────────────────────────────────────┘
          │ HTTPS (REST, GitHub OAuth Access Token)
┌─────────▼───────────────────────────────────────────────────────┐
│                        GitHub REST API v3                        │
│  /user/repos, /repos/{owner}/{repo}/contents/{path}               │
└────────────────────────────────────────────────────────────────┘
```

### 2.2 프론트/백엔드 경계

- **프론트엔드 (React Client/Server Components, `src/app/**/page.tsx`, `src/components/**`)**: 화면 렌더링, 파일 선택(드래그앤드롭 포함) UI, `fetch`를 통한 API Route 호출, 로딩/에러 상태 표시.
- **백엔드 (API Route Handlers, `src/app/api/**/route.ts`)**: 인증 세션 검증, GitHub API 호출, 파일 유효성 검사, 카테고리 A 체크리스트 판정, 점수 계산. 모든 응답은 요청 처리 후 즉시 반환되며 서버 메모리/DB에 결과를 남기지 않는다(PRD 7절 "데이터 저장: 별도 저장 없음").
- 경계 규칙: 브라우저는 GitHub API를 직접 호출하지 않는다(Access Token 노출 방지). 모든 GitHub 호출은 서버(API Route)에서 세션의 Access Token을 사용해 수행한다.

---

## 3. 기술 스택 확정

| 영역 | 선택 | 비고 |
|---|---|---|
| 프레임워크 | Next.js 14.x (App Router) | React 18 기반, Route Handlers 사용 |
| 언어 | TypeScript 5.x | 전 영역 strict 모드 |
| 인증 | NextAuth.js (Auth.js) v4, `GithubProvider` | 아래 3.1 참조 |
| GitHub API 클라이언트 | `@octokit/rest` | 레이트리밋 헤더 파싱 용이 |
| 파일 업로드 처리 | 브라우저: `<input type="file" multiple={false} accept=".md">` + Drag & Drop(HTML5 DnD API) → `FormData`로 `multipart/form-data` 전송. 서버: Next.js Route Handler `request.formData()` 내장 API 사용 (별도 미들웨어/라이브러리 불필요, App Router는 Node.js/Edge 런타임에서 `formData()`를 기본 지원) | 파일 크기가 작으므로(≤1MB) 스트리밍 파서(busboy 등) 불필요 |
| 상태관리 | React `useState`/`useReducer` (서버 상태 없음, 전역 상태관리 라이브러리 불필요) | 세션 정보는 `next-auth/react`의 `useSession` |
| 스타일링 | Tailwind CSS | 대시보드 레이아웃 신속 구현 |
| 배포 | Vercel | 10절 참조 |

### 3.1 NextAuth.js 설정 — GitHub Provider

```ts
// src/lib/auth.ts
import GithubProvider from "next-auth/providers/github";
import type { NextAuthOptions } from "next-auth";

export const authOptions: NextAuthOptions = {
  providers: [
    GithubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          // 최소 스코프: 개인 소유 public+private 저장소 목록/콘텐츠 조회만 필요.
          // org 멤버십, 쓰기 권한, admin 권한 등은 요청하지 않는다.
          scope: "read:user repo",
        },
      },
    }),
  ],
  session: { strategy: "jwt" }, // DB 어댑터 없음 (영속 저장소 미사용, PRD 7절)
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.access_token) {
        token.accessToken = account.access_token;
      }
      if (profile && "login" in profile) {
        token.login = (profile as { login?: string }).login;
      }
      return token;
    },
    // Access Token은 서버 전용 JWT에만 보관하고 세션(브라우저 노출 대상)에는 절대 포함하지 않는다.
    // API Route는 next-auth/jwt의 getToken()으로 서버 사이드에서만 accessToken을 조회한다.
    async session({ session, token }) {
      if (session.user) {
        session.user.login = token.login as string | undefined;
      }
      return session;
    },
  },
  pages: { signIn: "/login" },
};
```

**OAuth 스코프 결정 근거**
- `read:user`: 로그인 사용자 식별(로그인 계정 소유 판별에 사용, `repos.owner.login === session.user.login` 비교).
- `repo`: private 저장소 목록 및 `contents` API(`src/`, `.claude/` 존재 확인)를 조회하려면 private 저장소 접근이 가능한 `repo` 스코프가 필요하다. **public 저장소만 필요하다면 `public_repo`로 축소 가능**하나, PRD AC("public+private 저장소 목록 표시")를 만족하려면 `repo` 스코프가 필수적이다.
- `read:org`는 요청하지 않는다 — Organization 저장소는 MVP 범위에서 제외(PRD 5절)되므로 최소 권한 원칙에 따라 부여하지 않는다.

> 참고: `repo` 스코프는 넓은 권한(코드 읽기/쓰기)을 포함하는 GitHub 제약상 불가피한 최소 상위 스코프이며, 본 서비스는 읽기(GET) 전용으로만 사용한다는 점을 개인정보/보안 처리방침에 명시한다.

---

## 4. 폴더/파일 구조 (Next.js App Router 기준)

```
gitreview/
├── PRD.md
├── TECH_SPEC.md
├── .claude/
│   ├── commands/
│   ├── agents/
│   └── skills/
├── .env.local.example
├── next.config.mjs
├── package.json
├── tsconfig.json
└── src/
    ├── app/
    │   ├── layout.tsx                       # 루트 레이아웃, SessionProvider
    │   ├── page.tsx                          # "/" → 로그인 여부에 따라 /login 또는 /repos 리다이렉트
    │   ├── login/
    │   │   └── page.tsx                      # 기능1: "GitHub로 로그인" 버튼
    │   ├── repos/
    │   │   ├── page.tsx                       # 기능1: 저장소 목록/선택 화면
    │   │   └── [owner]/
    │   │       └── [repo]/
    │   │           └── page.tsx               # 기능2+3: 업로드 UI + 검증 결과 대시보드
    │   └── api/
    │       ├── auth/
    │       │   └── [...nextauth]/
    │       │       └── route.ts               # NextAuth.js 핸들러 (GET/POST)
    │       ├── repos/
    │       │   └── route.ts                   # GET 개인 소유 저장소 목록
    │       └── validate/
    │           └── route.ts                   # POST 업로드+검증 실행
    ├── components/
    │   ├── RepoList.tsx                       # 저장소 목록 테이블/카드
    │   ├── RepoListItem.tsx
    │   ├── FileUploadDropzone.tsx              # PRD.md/TECH_SPEC.md 업로드 (선택 파일/DnD 공용)
    │   ├── ScoreGauge.tsx                      # 종합 점수 표시
    │   ├── ChecklistGroup.tsx                  # 카테고리별 체크리스트 그룹
    │   ├── ChecklistItemRow.tsx                # Pass/Fail/N/A 개별 항목
    │   ├── FailureList.tsx                     # "미준수 항목" 섹션
    │   └── EmptyOrErrorState.tsx                # 공용 에러/빈 상태 컴포넌트
    ├── lib/
    │   ├── auth.ts                             # NextAuth options (3.1)
    │   ├── github.ts                           # Octokit 래퍼: listOwnedRepos, getRepoTree, pathExists
    │   ├── checklist.ts                        # 카테고리 A 판정 로직 + 점수 산출 (7절)
    │   ├── validators.ts                       # 업로드 파일 확장자/크기 검증
    │   └── rateLimit.ts                        # GitHub 레이트리밋 헤더 파싱/에러 매핑
    ├── types/
    │   └── index.ts                            # 6절 데이터 모델 (TS 인터페이스)
    └── middleware.ts                            # /repos, /repos/** 라우트 보호 (미인증 시 /login 리다이렉트)
```

---

## 5. API 설계

모든 API Route는 `src/app/api/**/route.ts`(Route Handler)로 구현하며, `getServerSession(authOptions)`로 인증 여부를 우선 확인한다. 미인증 시 공통적으로 `401 { error: { code: "UNAUTHENTICATED" } }`를 반환한다.

### 5.1 `GET /api/repos` — 기능 1: 개인 소유 저장소 목록 조회

**요청**
- Query: 없음 (세션의 Access Token 사용)

**처리**
1. 세션에서 `accessToken` 추출, 없으면 401.
2. Octokit `GET /user/repos?affiliation=owner&per_page=100&sort=updated` 호출 (`affiliation=owner`로 Organization 저장소 및 협업자로 참여 중인 저장소를 배제하고 **로그인 계정이 직접 소유한 저장소만** 조회 — PRD AC "조직 저장소는 목록에서 제외" 충족).
3. 페이지네이션 처리(Link 헤더 기반, 최대 저장소 수 상한 예: 300개까지 순회).
4. 응답 매핑: `RepoSummary[]` (6절 참조).

**응답 200**
```json
{
  "repos": [
    {
      "id": 123456,
      "owner": "rainy",
      "name": "gitreview",
      "fullName": "rainy/gitreview",
      "private": false,
      "updatedAt": "2026-07-01T10:00:00Z",
      "defaultBranch": "main"
    }
  ]
}
```

**에러**
| 상황 | HTTP | code |
|---|---|---|
| 미인증 | 401 | `UNAUTHENTICATED` |
| GitHub 레이트리밋 초과 | 429 | `GITHUB_RATE_LIMITED` (헤더 `X-RateLimit-Reset` 기반 재시도 안내 포함) |
| 저장소 0개 | 200 | `repos: []` (프론트에서 빈 상태 UI 렌더링) |
| GitHub API 기타 오류 | 502 | `GITHUB_API_ERROR` |

### 5.2 `POST /api/validate` — 기능 2: 업로드 문서 + 저장소 검증 실행

**요청**: `Content-Type: multipart/form-data`
| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `owner` | string | Y | 저장소 소유자 로그인명 |
| `repo` | string | Y | 저장소명 |
| `prdFile` | File \| undefined | N | PRD.md 업로드 파일 (`.md`, ≤1MB) |
| `techSpecFile` | File \| undefined | N | TECH_SPEC.md 업로드 파일 (`.md`, ≤1MB) |

> PRD AC: "PRD.md 또는 TECH_SPEC.md 중 하나만 업로드하고 검증을 진행할 수 있다" — 두 필드 모두 선택(optional)이며, 서버는 `prdFile`/`techSpecFile` 미존재 시 각각 A1/A2를 Fail로 처리한다(7절 로직).

**처리 흐름**
1. 세션 인증 확인.
2. `validators.ts`로 업로드 파일 검증: 확장자(`.md`), 크기(≤1MB), (선택) 파일명 접두 안내. 위반 시 즉시 `400 VALIDATION_ERROR` 반환하고 GitHub 호출/판정 생략.
3. `github.ts`로 대상 저장소에 대해 병렬 조회:
   - `GET /repos/{owner}/{repo}/contents/src` (A3)
   - `GET /repos/{owner}/{repo}/contents/.claude` (A4, 하위 `.claude/commands`, `.claude/agents` 존재 여부까지 확인)
   - 두 호출을 `Promise.allSettled`로 병렬 실행하여 지연 최소화(PRD AC: 15초 이내 완료).
4. `checklist.ts`로 A1~A4 판정 및 점수 산출 (7절).
5. `ValidationResult` 응답 반환(영속 저장 없음, 응답 후 서버는 상태를 보관하지 않음).

**응답 200** (6절 `ValidationResult` 타입 참조)
```json
{
  "repo": { "owner": "rainy", "name": "gitreview", "fullName": "rainy/gitreview" },
  "scannedAt": "2026-07-03T04:12:00.000Z",
  "score": 50,
  "categories": [
    {
      "category": "A",
      "categoryLabel": "스펙 문서 존재 여부",
      "items": [
        { "id": "A1", "label": "PRD.md 업로드 여부", "status": "PASS", "reason": null },
        { "id": "A2", "label": "TECH_SPEC.md 업로드 여부", "status": "FAIL", "reason": "TECH_SPEC.md 파일이 업로드되지 않음" },
        { "id": "A3", "label": "src/ 디렉토리 존재 여부", "status": "PASS", "reason": null },
        { "id": "A4", "label": ".claude/ 워크플로우 구조 존재 여부", "status": "FAIL", "reason": "저장소에 .claude/ 디렉토리가 존재하지 않음" }
      ]
    }
  ],
  "failedItems": [
    { "id": "A2", "label": "TECH_SPEC.md 업로드 여부", "reason": "TECH_SPEC.md 파일이 업로드되지 않음" },
    { "id": "A4", "label": ".claude/ 워크플로우 구조 존재 여부", "reason": "저장소에 .claude/ 디렉토리가 존재하지 않음" }
  ]
}
```

**에러**
| 상황 | HTTP | code |
|---|---|---|
| 미인증 | 401 | `UNAUTHENTICATED` |
| 업로드 파일 확장자/크기 위반 | 400 | `VALIDATION_ERROR` (상세: 어떤 필드가 왜 실패했는지 `details` 배열) |
| `owner`/`repo` 누락 | 400 | `BAD_REQUEST` |
| 저장소 접근 권한 없음(404/403) | 403 | `REPO_ACCESS_DENIED` |
| 빈 저장소(커밋 없음, GitHub 409) | 200 (A3/A4 자동 FAIL, `reason`에 "빈 저장소" 명시) | — |
| GitHub 레이트리밋 초과 | 429 | `GITHUB_RATE_LIMITED` |
| GitHub API 기타 오류 | 502 | `GITHUB_API_ERROR` |

공통 에러 바디 포맷:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "TECH_SPEC.md 파일 크기가 1MB를 초과했습니다.", "details": [{ "field": "techSpecFile", "reason": "FILE_TOO_LARGE" }] } }
```

---

## 6. 데이터 모델 (요청-응답 단위, 영속 저장 없음)

`src/types/index.ts`

```ts
// ── 저장소 정보 (기능 1) ─────────────────────────────
export interface RepoSummary {
  id: number;
  owner: string;
  name: string;
  fullName: string;          // "owner/name"
  private: boolean;
  updatedAt: string;         // ISO 8601
  defaultBranch: string;
}

export interface RepoListResponse {
  repos: RepoSummary[];
}

// ── 업로드 파일 메타 (기능 2, 서버 내부용 — 원본 바이트는 응답 전까지만 메모리에 보관) ──
export interface UploadedDocMeta {
  present: boolean;          // 업로드 여부 (A1/A2 판정의 직접 입력)
  fileName?: string;
  sizeBytes?: number;
}

export interface ValidateRequestMeta {
  owner: string;
  repo: string;
  prd: UploadedDocMeta;
  techSpec: UploadedDocMeta;
}

// ── 체크리스트 결과 (기능 2/3) ───────────────────────
export type CheckStatus = "PASS" | "FAIL" | "N/A";

export interface ChecklistItemResult {
  id: "A1" | "A2" | "A3" | "A4";
  label: string;
  status: CheckStatus;
  reason: string | null;     // FAIL일 때만 사유 문자열, PASS/N/A는 null
}

export interface ChecklistCategoryResult {
  category: "A";             // Phase 2에서 "B" | "C" | "D" 확장 예정
  categoryLabel: string;
  items: ChecklistItemResult[];
}

// ── 최종 검증 결과 (기능 3 대시보드 입력) ─────────────
export interface ValidationResult {
  repo: Pick<RepoSummary, "owner" | "name" | "fullName">;
  scannedAt: string;                    // ISO 8601, 스캔(검증) 완료 시각
  score: number;                        // 0~100, 7.5절 공식
  categories: ChecklistCategoryResult[];
  failedItems: Array<Pick<ChecklistItemResult, "id" | "label" | "reason">>;
}

// ── 공통 에러 응답 ───────────────────────────────────
export interface ApiErrorResponse {
  error: {
    code:
      | "UNAUTHENTICATED"
      | "BAD_REQUEST"
      | "VALIDATION_ERROR"
      | "REPO_ACCESS_DENIED"
      | "GITHUB_RATE_LIMITED"
      | "GITHUB_API_ERROR";
    message: string;
    details?: Array<{ field: string; reason: string }>;
  };
}

// next-auth 세션 확장
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    user?: { login?: string } & DefaultSession["user"];
  }
}
```

---

## 7. 카테고리 A 체크리스트 판정 로직 상세 알고리즘

구현 위치: `src/lib/checklist.ts`. 입력은 `ValidateRequestMeta`(업로드 메타) + GitHub API 조회 결과 2건(`srcExists`, `claudeExists`)이며, 순수 함수로 구현하여 단위 테스트 용이성을 확보한다.

### 7.1 A1 — PRD.md 업로드 여부
- **입력**: `ValidateRequestMeta.prd.present` (multipart 필드 `prdFile` 존재 및 `validators.ts` 통과 여부)
- **판정**: `present === true` → `PASS`, 그 외 → `FAIL`
- **Fail 사유 문자열**: `"PRD.md 파일이 업로드되지 않음"`

### 7.2 A2 — TECH_SPEC.md 업로드 여부
- **입력**: `ValidateRequestMeta.techSpec.present`
- **판정**: 동일 패턴 → `PASS` / `FAIL`
- **Fail 사유**: `"TECH_SPEC.md 파일이 업로드되지 않음"`

### 7.3 A3 — 저장소 `src/` 디렉토리 존재 여부
- **입력**: `GET /repos/{owner}/{repo}/contents/src` 응답
- **알고리즘**:
  1. 호출 성공(200) & 응답이 배열(디렉토리) 또는 단일 객체(파일이어도 존재로 간주) → `PASS`
  2. 404 (Not Found) → `FAIL`, 사유: `"저장소에 src/ 디렉토리가 존재하지 않음"`
  3. 409 (빈 저장소, empty repository) → `FAIL`, 사유: `"저장소가 비어 있어 src/ 디렉토리를 확인할 수 없음"`
  4. 403/401 (권한 없음) → 체크리스트 판정을 내리지 않고 `REPO_ACCESS_DENIED`로 API 전체 실패 처리(5.2절 에러 표 참조) — 잘못된 FAIL 판정을 방지하기 위함.
  5. 429 → `GITHUB_RATE_LIMITED`로 API 전체 실패 처리.
  6. 그 외 5xx → 1회 재시도(지수 백오프 500ms) 후 지속 실패 시 `GITHUB_API_ERROR`.

### 7.4 A4 — `.claude/` 워크플로우 구조 존재 여부
- **입력**: `GET /repos/{owner}/{repo}/contents/.claude` 응답
- **알고리즘**: A3과 동일한 상태코드 처리 규칙을 적용하되, PASS 조건을 다음과 같이 세분화한다.
  1. `.claude` 경로가 존재하지 않음(404) → `FAIL`, 사유: `"저장소에 .claude/ 디렉토리가 존재하지 않음"`
  2. `.claude` 경로는 존재하나 디렉토리가 아님(파일) → `FAIL`, 사유: `"'.claude'가 디렉토리가 아님"`
  3. `.claude` 디렉토리 존재 & 하위 항목 조회(`contents/.claude`의 배열 응답) 중 `commands` 또는 `agents` 이름의 항목이 하나라도 존재 → `PASS`
  4. `.claude` 디렉토리는 존재하나 `commands`/`agents` 하위 디렉토리가 전혀 없음 → `FAIL`, 사유: `"'.claude/' 하위에 commands 또는 agents 워크플로우 구조가 없음"`
  > PRD 4절에서 A4는 "선택 항목"으로 명시되어 있으나 MVP 체크리스트에는 포함하여 표시하고, 점수 산출식(7.5절)에서 카테고리 내 동일 가중치로 집계한다(가중치 조정 없음 — PRD AC "고정 기준" 요건).

### 7.5 점수 산출 공식

MVP는 카테고리 A만 존재하므로, PRD 4절 "카테고리별 Pass 항목 비율의 가중 평균"을 다음과 같이 단순화하여 확정한다.

```
categoryA_score = (PASS 항목 수 / 전체 항목 수(4)) * 100
totalScore = round(categoryA_score)   // Phase 2에서 카테고리 B/C/D 추가 시:
                                       // totalScore = Σ(category_i_score * weight_i)
                                       // MVP 가중치: { A: 1.0 } (카테고리 A 단일)
```

- `N/A` 상태는 MVP 카테고리 A 4개 항목에는 발생하지 않는다(모두 Pass/Fail로 이분 판정 가능). `N/A`는 Phase 2에서 판정 불가 케이스(예: 빈 저장소로 A3/A4 판정 불가 시)를 위해 타입에 예약해 둔다. 단, MVP에서는 "판정 불가"도 보수적으로 `FAIL` + 사유 명시로 처리한다(7.3.3 참조).
- 예시: A1 PASS, A2 FAIL, A3 PASS, A4 FAIL → `score = (2/4)*100 = 50`

---

## 8. GitHub API 연동 전략

구현 위치: `src/lib/github.ts` (Octokit 인스턴스는 요청마다 세션 Access Token으로 생성, 서버 간 공유하지 않음).

### 8.1 호출 엔드포인트
| 목적 | 엔드포인트 | 사용 API |
|---|---|---|
| 개인 소유 저장소 목록 | `GET /user/repos?affiliation=owner&per_page=100&sort=updated` | 기능 1 |
| `src/` 존재 확인 | `GET /repos/{owner}/{repo}/contents/src` | A3 |
| `.claude/` 존재 확인 | `GET /repos/{owner}/{repo}/contents/.claude` | A4 |

### 8.2 레이트리밋 대응 (`src/lib/rateLimit.ts`)
1. Octokit 응답 헤더 `x-ratelimit-remaining`, `x-ratelimit-reset`를 모든 호출 후 확인.
2. `x-ratelimit-remaining === '0'` 또는 응답 상태 429 수신 시:
   - API 응답으로 `429 GITHUB_RATE_LIMITED` 반환.
   - `message`에 `x-ratelimit-reset`(Unix epoch)을 사람이 읽을 수 있는 "n분 후 재시도 가능" 형태로 변환해 포함.
3. Secondary rate limit(abuse detection, `Retry-After` 헤더 포함 403) 발생 시에도 동일하게 429로 정규화하여 클라이언트에 노출(원인 구분은 `message`에 텍스트로만 구분).
4. `/api/validate`에서 A3/A4 두 호출은 병렬(`Promise.allSettled`)로 실행하여 API 호출 수를 최소화(요청당 최대 2회 contents 호출 + 목록 조회 시 최대 1회, 페이지네이션 포함 소수 회).
5. Octokit 기본 재시도 플러그인(`@octokit/plugin-retry`)은 5xx 및 네트워크 오류에 한해 최대 1회, 500ms 지수 백오프로 사용하고, 429/403(레이트리밋)에는 자동 재시도를 적용하지 않는다(사용자에게 즉시 안내하는 것이 UX상 낫다고 판단).

### 8.3 에러 처리 매핑
| GitHub 응답 | 내부 처리 | 사용자 노출 메시지(예) |
|---|---|---|
| 401 (토큰 만료/무효) | 세션 무효화 유도 → `UNAUTHENTICATED` | "GitHub 인증이 만료되었습니다. 다시 로그인해주세요." |
| 403 (권한 부족, private 저장소 접근 불가) | `REPO_ACCESS_DENIED` | "이 저장소에 접근할 권한이 없습니다." |
| 403 + `Retry-After` (secondary rate limit) | `GITHUB_RATE_LIMITED` | "GitHub API 요청이 일시적으로 제한되었습니다. n분 후 다시 시도해주세요." |
| 404 (경로 없음) | 체크리스트 판정에서 FAIL로 소비 (에러 아님) | 해당 체크리스트 항목의 `reason`에 표시 |
| 409 (빈 저장소) | A3/A4 FAIL + 전용 사유 | "저장소가 비어 있습니다." |
| 429 | `GITHUB_RATE_LIMITED` | 위와 동일 |
| 5xx / 네트워크 오류(1회 재시도 후 지속) | `GITHUB_API_ERROR` | "GitHub API 응답에 실패했습니다. 잠시 후 다시 시도해주세요." |

---

## 9. 에러 처리 및 엣지 케이스 (PRD AC 매핑)

| PRD AC (원문 요약) | 엣지 케이스 | 처리 설계 |
|---|---|---|
| 기능1: "인증 실패, 권한 부족, 저장소 0개 시 명확한 메시지" | 인증 실패 | NextAuth `error` 콜백 쿼리(`/login?error=...`)를 `EmptyOrErrorState`에서 매핑해 표시 |
| 〃 | 권한 부족(스코프 거부 등) | `/api/repos` 401/403 → 재로그인 유도 메시지 |
| 〃 | 저장소 0개 | `repos: []` 200 응답 → "표시할 개인 저장소가 없습니다" 빈 상태 UI |
| 기능1: "세션은 재방문 시 재인증 없이 유지" | JWT 만료 전 재방문 | `session: { strategy: "jwt" }` + NextAuth 기본 쿠키 만료(기본 30일) 활용, middleware에서 세션 존재만 체크 |
| 기능2: ".md만 허용, 1MB 초과/다른 형식 에러" | 잘못된 확장자(.txt 등) | `validators.ts`: `file.name.endsWith('.md')` 체크, 실패 시 400 `VALIDATION_ERROR` (`reason: "INVALID_EXTENSION"`) |
| 〃 | 1MB 초과 | `file.size > 1_048_576` 체크, `reason: "FILE_TOO_LARGE"` |
| 기능2: "하나만 업로드해도 진행 가능, 미업로드 항목 Fail" | PRD만 업로드 | A1 PASS, A2 FAIL 자동 처리 (7.2절) |
| 기능2: "15초 이내 완료 또는 진행 상태 표시" | GitHub 응답 지연 | 클라이언트: 요청 전송 즉시 스피너/프로그레스 표시. 서버: A3/A4 병렬 호출 + Vercel 함수 타임아웃(기본 10~15초, Hobby 플랜 기준) 내 처리되도록 재시도 1회로 제한 |
| 기능2: "GitHub API 조회 실패(레이트리밋/빈 저장소/권한없음) 에러 메시지" | 8.3절 표 전체 | 8.3절 매핑 그대로 사용 |
| 기능2: "재업로드/다시 검증 가능" | 재검증 | `/repos/[owner]/[repo]` 페이지는 클라이언트 상태(React state)만 초기화 후 동일 폼 재제출 — 서버에 상태 없음이므로 별도 세션/캐시 무효화 불필요 |
| 기능3: "Fail 항목별 사유 표시" | 모든 FAIL 항목 | `ChecklistItemResult.reason` 필수 채움 (7절 각 사유 문자열) |
| 기능3: "카테고리별 그룹화" | MVP는 카테고리 A만 | `ChecklistCategoryResult[]` 배열 구조로 Phase 2 확장 대비(B/C/D 추가 시 배열에 원소 추가만 하면 됨) |
| 기능3: "스캔 시점 표시" | — | `ValidationResult.scannedAt`을 서버에서 `new Date().toISOString()`로 응답 생성 시점에 채움 |
| 5절 Out of Scope: "검증 이력 저장 안함" | 새로고침/재방문 | `ValidationResult`는 클라이언트 상태에만 보관, 페이지 새로고침 시 소실(의도된 동작) |

---

## 10. 배포 전략 (Vercel)

### 10.1 배포 파이프라인
- GitHub 저장소(`gitreview`)를 Vercel 프로젝트에 연결, `main` 브랜치 push 시 자동 배포(Production), PR 브랜치는 Preview 배포.
- 빌드 커맨드: `next build` (기본값), Node.js 런타임(Route Handler는 Octokit 사용을 위해 Edge가 아닌 Node.js 런타임 명시: `export const runtime = "nodejs"`).

### 10.2 환경변수

| 변수명 | 용도 | 비고 |
|---|---|---|
| `GITHUB_CLIENT_ID` | GitHub OAuth App Client ID | Vercel Project Settings → Environment Variables |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App Client Secret | Production/Preview/Development 별도 값 권장(Preview는 별도 OAuth App 콜백 URL 필요) |
| `NEXTAUTH_URL` | 배포된 애플리케이션의 base URL | Preview 배포마다 동적 URL이므로 Vercel 자동 주입 값(`VERCEL_URL`) 활용 또는 Production 고정 도메인 사용 |
| `NEXTAUTH_SECRET` | JWT 서명/암호화 키 | `openssl rand -base64 32`로 생성, Vercel Secret으로 저장 |

`.env.local.example`:
```
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=
```

### 10.3 GitHub OAuth App 설정
- Homepage URL: 배포 도메인
- Authorization callback URL: `https://<domain>/api/auth/callback/github`
- 로컬 개발용 별도 OAuth App(callback: `http://localhost:3000/api/auth/callback/github`) 등록 권장.

### 10.4 운영 고려사항
- 서버리스 함수(Route Handler)는 상태를 갖지 않으므로 수평 확장에 제약 없음(PRD "동시성/세션 격리 설계 우선순위 제외"와 일치).
- 업로드 파일은 요청 처리 중에만 메모리에 존재하며 함수 종료 시 자동 해제 — 별도 스토리지(예: Blob) 불필요.
- Vercel Hobby 플랜의 서버리스 함수 실행 시간 제한(기본 10초, 설정 시 최대 60초)을 고려해 `vercel.json`에서 `/api/validate`의 `maxDuration`을 15~20초로 설정하여 PRD AC(15초 이내/진행 표시)를 뒷받침한다.

```json
// vercel.json
{
  "functions": {
    "src/app/api/validate/route.ts": { "maxDuration": 20 }
  }
}
```

---

## 11. PRD 기능-AC ↔ TECH_SPEC 설계 요소 매핑표

> `sdd-review` 단계에서 코드가 본 설계를 충족하는지 검증할 때 참조하는 추적표.

| PRD 기능 | PRD AC (요약) | TECH_SPEC 설계 요소 |
|---|---|---|
| 기능1 | GitHub 로그인 버튼으로 OAuth 시작 | `src/app/login/page.tsx` + `next-auth/react` `signIn("github")`, 3.1절 `authOptions` |
| 기능1 | 개인 소유(public+private) 저장소만 표시, Org 제외 | `GET /api/repos` (5.1), `affiliation=owner` 쿼리 파라미터 |
| 기능1 | 저장소명/소유자/업데이트일시/공개여부 표시 | `RepoSummary` 타입(6절), `RepoListItem.tsx` |
| 기능1 | 저장소 선택 시 상세 검증 화면 이동 | `src/app/repos/page.tsx` → `router.push('/repos/[owner]/[repo]')` |
| 기능1 | 인증실패/권한부족/0개 저장소 에러·빈 상태 | 9절 표 1~3행, `EmptyOrErrorState.tsx` |
| 기능1 | 재방문 시 세션 유지 | 3.1절 `session.strategy: "jwt"`, `middleware.ts`, 9절 표 4행 |
| 기능2 | PRD.md/TECH_SPEC.md 업로드 UI(선택/DnD) | `FileUploadDropzone.tsx` |
| 기능2 | `.md`만 허용, 1MB 제한, 에러 메시지 | `validators.ts`, 5.2절 요청 스펙, 9절 표 5~6행 |
| 기능2 | 하나만 업로드해도 진행, 미업로드 항목 자동 Fail | 7.1/7.2절 A1/A2 판정 로직 |
| 기능2 | "검증하기" 클릭 시 A1~A4 판정 | `POST /api/validate` (5.2), `checklist.ts` (7절) |
| 기능2 | 체크리스트 고정값, 커스터마이징 불가 | `checklist.ts`에 상수로 하드코딩(설정 파일/DB 미사용) |
| 기능2 | 15초 이내 완료 또는 진행상태 표시 | 8.2절 병렬 호출, 10.4절 `maxDuration`, 클라이언트 로딩 스피너 |
| 기능2 | GitHub API 실패 시 원인 명시 에러 | 8.3절 에러 매핑표 |
| 기능2 | 재업로드/재검증 가능 | 9절 표 8행 (클라이언트 상태 재설정) |
| 기능3 | 종합 점수(0~100) 표시 | `ScoreGauge.tsx`, 7.5절 점수 산출 공식 |
| 기능3 | 체크리스트 Pass/Fail/N/A 리스트업 | `ChecklistGroup.tsx`/`ChecklistItemRow.tsx`, `CheckStatus` 타입(6절) |
| 기능3 | Fail 항목 별도 섹션 + 사유 | `FailureList.tsx`, `ValidationResult.failedItems`(6절) |
| 기능3 | 카테고리별 그룹화 | `ChecklistCategoryResult[]`(6절), Phase2 확장 대비 구조 |
| 기능3 | 스캔 시점 표시 | `ValidationResult.scannedAt` |
| 기능3 | 스크롤 최소화 데스크톱 레이아웃 | Tailwind 기반 2-column 그리드(좌: 점수+카테고리 요약, 우: 상세 체크리스트/Fail 목록) — UI 구현 세부는 `developer` 단계에서 확정 |
| 4절 카테고리A | A1 PRD.md 업로드 여부 | 7.1절 |
| 4절 카테고리A | A2 TECH_SPEC.md 업로드 여부 | 7.2절 |
| 4절 카테고리A | A3 `src/` 존재 여부(GitHub API) | 7.3절, 8.1절 |
| 4절 카테고리A | A4 `.claude/` 워크플로우 구조 존재 여부(GitHub API) | 7.4절, 8.1절 |

---

## 12. 다음 단계

본 TECH_SPEC 승인 후 `sdd-build` 단계에서 `developer` 에이전트가 4절 폴더 구조에 따라 `src/`를 구현하며, 이후 `sdd-review` 단계에서 `reviewer` 에이전트가 본 문서의 11절 매핑표를 기준으로 PRD-TECH_SPEC-코드 3단 일치 여부를 검증한다.
