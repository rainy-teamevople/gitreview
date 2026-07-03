import type { DefaultSession } from "next-auth";

// ── 저장소 정보 (기능 1) ─────────────────────────────
export interface RepoSummary {
  id: number;
  owner: string;
  name: string;
  fullName: string; // "owner/name"
  private: boolean;
  updatedAt: string; // ISO 8601
  defaultBranch: string;
}

export interface RepoListResponse {
  repos: RepoSummary[];
}

// ── 업로드 파일 메타 (기능 2, 서버 내부용 — 원본 바이트는 응답 전까지만 메모리에 보관) ──
export interface UploadedDocMeta {
  present: boolean; // 업로드 여부 (A1/A2 판정의 직접 입력)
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
  reason: string | null; // FAIL일 때만 사유 문자열, PASS/N/A는 null
}

export interface ChecklistCategoryResult {
  category: "A"; // Phase 2에서 "B" | "C" | "D" 확장 예정
  categoryLabel: string;
  items: ChecklistItemResult[];
}

// ── 최종 검증 결과 (기능 3 대시보드 입력) ─────────────
export interface ValidationResult {
  repo: Pick<RepoSummary, "owner" | "name" | "fullName">;
  scannedAt: string; // ISO 8601, 스캔(검증) 완료 시각
  score: number; // 0~100, 7.5절 공식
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

// next-auth 세션 확장 (accessToken은 절대 포함하지 않는다 — 브라우저에 노출됨)
declare module "next-auth" {
  interface Session {
    user?: { login?: string } & DefaultSession["user"];
  }
}

// next-auth JWT 확장 (accessToken은 서버 전용 JWT에만 보관, 3.1절 jwt 콜백 참조)
declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    login?: string;
  }
}
