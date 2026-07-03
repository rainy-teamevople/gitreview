import { Octokit } from "@octokit/rest";
import { retry } from "@octokit/plugin-retry";
import type { RepoSummary } from "@/types";

const RetryOctokit = Octokit.plugin(retry);

const MAX_REPOS = 300;
const PER_PAGE = 100;

/**
 * 요청마다 세션 Access Token으로 Octokit 인스턴스를 새로 생성한다(서버 간 공유 금지, 8절).
 * 5xx/네트워크 오류에 한해 최대 1회, 500ms 지수 백오프로 재시도한다.
 * 429/403(레이트리밋)은 자동 재시도하지 않는다(8.2절 5항).
 */
export function createOctokit(accessToken: string) {
  return new RetryOctokit({
    auth: accessToken,
    retry: {
      doNotRetry: [400, 401, 403, 404, 409, 422, 429],
      retries: 1,
    },
  });
}

/**
 * GET /user/repos?affiliation=owner&per_page=100&sort=updated
 * affiliation=owner로 로그인 계정이 "직접 소유"한 저장소만 조회(조직/협업 저장소 제외, PRD AC).
 * Link 헤더 기반 페이지네이션, 최대 300개까지 순회(8.1/5.1절).
 */
export async function listOwnedRepos(accessToken: string, login?: string): Promise<RepoSummary[]> {
  const octokit = createOctokit(accessToken);
  const repos: RepoSummary[] = [];

  for (let page = 1; repos.length < MAX_REPOS; page++) {
    const response = await octokit.repos.listForAuthenticatedUser({
      affiliation: "owner",
      per_page: PER_PAGE,
      sort: "updated",
      page,
    });

    for (const repo of response.data) {
      const ownerLogin = repo.owner?.login ?? "";
      // 이중 검증: affiliation=owner 필터에 더해 로그인 계정과 소유자가 실제 일치하는지 재확인한다 (TECH_SPEC 3.1절).
      if (login && ownerLogin !== login) {
        continue;
      }
      repos.push({
        id: repo.id,
        owner: ownerLogin,
        name: repo.name,
        fullName: repo.full_name,
        private: repo.private,
        updatedAt: repo.updated_at ?? new Date(0).toISOString(),
        defaultBranch: repo.default_branch ?? "main",
      });
    }

    if (response.data.length < PER_PAGE) {
      break; // 마지막 페이지
    }
  }

  return repos.slice(0, MAX_REPOS);
}

export type PathCheckResult =
  | { kind: "EXISTS_DIR"; entries: string[] }
  | { kind: "EXISTS_FILE" }
  | { kind: "NOT_FOUND" }
  | { kind: "EMPTY_REPO" };

/**
 * GET /repos/{owner}/{repo}/contents/{path} 조회 결과를 정규화한다.
 * - 200 & 배열 응답(디렉토리) → EXISTS_DIR (하위 항목 이름 목록 포함)
 * - 200 & 단일 객체 응답(파일) → EXISTS_FILE
 * - 404 → NOT_FOUND (7.3/7.4절: 에러가 아니라 FAIL 판정 정보로 소비)
 * - 409 (빈 저장소) → EMPTY_REPO
 * - 401/403/429/5xx → 그대로 throw하여 호출부(API Route)에서 rateLimit.ts로 매핑
 */
export async function pathExists(
  octokit: InstanceType<typeof RetryOctokit>,
  owner: string,
  repo: string,
  path: string,
): Promise<PathCheckResult> {
  try {
    const res = await octokit.repos.getContent({ owner, repo, path });
    if (Array.isArray(res.data)) {
      return { kind: "EXISTS_DIR", entries: res.data.map((entry) => entry.name) };
    }
    return { kind: "EXISTS_FILE" };
  } catch (err: unknown) {
    const status = (err as { status?: number }).status;
    if (status === 404) {
      return { kind: "NOT_FOUND" };
    }
    if (status === 409) {
      return { kind: "EMPTY_REPO" };
    }
    throw err;
  }
}
