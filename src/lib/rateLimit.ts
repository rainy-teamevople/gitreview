import type { ApiErrorResponse } from "@/types";

/**
 * GitHub API 호출 시 발생하는 오류(Octokit RequestError 형태)를 8.2/8.3절 규칙에 따라
 * 애플리케이션 표준 에러(ApiErrorResponse) + HTTP status로 정규화한다.
 *
 * 이 모듈은 401/403/429/5xx 등 "API 호출 자체의 실패"만 다룬다.
 * 404(경로 없음)/409(빈 저장소)는 오류가 아니라 체크리스트 FAIL 판정 정보로 소비되므로
 * 여기서는 매핑하지 않고 github.ts에서 직접 처리한다(8.3절 표 참조).
 */

export interface GithubHttpErrorLike {
  status?: number;
  message?: string;
  response?: {
    headers?: Record<string, string | undefined>;
  };
}

export interface NormalizedGithubError {
  httpStatus: number;
  body: ApiErrorResponse;
}

/** x-ratelimit-reset(Unix epoch, 초)을 "n분 후 재시도 가능" 형태의 안내 문구로 변환한다. */
export function formatRateLimitResetMessage(resetHeader?: string): string {
  if (!resetHeader) {
    return "GitHub API 요청이 일시적으로 제한되었습니다. 잠시 후 다시 시도해주세요.";
  }
  const resetEpochSeconds = Number(resetHeader);
  if (!Number.isFinite(resetEpochSeconds)) {
    return "GitHub API 요청이 일시적으로 제한되었습니다. 잠시 후 다시 시도해주세요.";
  }
  const nowMs = Date.now();
  const resetMs = resetEpochSeconds * 1000;
  const diffMinutes = Math.max(1, Math.ceil((resetMs - nowMs) / 60000));
  return `GitHub API 요청이 일시적으로 제한되었습니다. ${diffMinutes}분 후 다시 시도해주세요.`;
}

/** 응답 헤더 기준으로 (secondary 포함) 레이트리밋 상황인지 판단한다. */
export function isRateLimited(error: GithubHttpErrorLike): boolean {
  const headers = error.response?.headers ?? {};
  const remaining = headers["x-ratelimit-remaining"];
  if (error.status === 429) return true;
  // Secondary rate limit(abuse detection)은 403 + Retry-After 헤더로 나타난다.
  if (error.status === 403 && headers["retry-after"]) return true;
  if (error.status === 403 && remaining === "0") return true;
  return false;
}

/**
 * GitHub API 오류를 8.3절 매핑표에 따라 정규화한다.
 * 401 → UNAUTHENTICATED, 403(레이트리밋 아님) → REPO_ACCESS_DENIED,
 * 429/403(레이트리밋) → GITHUB_RATE_LIMITED, 그 외(5xx/네트워크) → GITHUB_API_ERROR
 */
export function mapGithubError(error: GithubHttpErrorLike): NormalizedGithubError {
  const headers = error.response?.headers ?? {};

  if (isRateLimited(error)) {
    const message = formatRateLimitResetMessage(headers["x-ratelimit-reset"] ?? headers["retry-after"]);
    return {
      httpStatus: 429,
      body: { error: { code: "GITHUB_RATE_LIMITED", message } },
    };
  }

  if (error.status === 401) {
    return {
      httpStatus: 401,
      body: {
        error: {
          code: "UNAUTHENTICATED",
          message: "GitHub 인증이 만료되었습니다. 다시 로그인해주세요.",
        },
      },
    };
  }

  if (error.status === 403) {
    return {
      httpStatus: 403,
      body: {
        error: {
          code: "REPO_ACCESS_DENIED",
          message: "이 저장소에 접근할 권한이 없습니다.",
        },
      },
    };
  }

  return {
    httpStatus: 502,
    body: {
      error: {
        code: "GITHUB_API_ERROR",
        message: "GitHub API 응답에 실패했습니다. 잠시 후 다시 시도해주세요.",
      },
    },
  };
}
