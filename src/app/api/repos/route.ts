import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { listOwnedRepos } from "@/lib/github";
import { mapGithubError } from "@/lib/rateLimit";
import type { ApiErrorResponse, RepoListResponse } from "@/types";

export const runtime = "nodejs";

/**
 * GET /api/repos — 기능 1: 개인 소유(affiliation=owner) 저장소 목록 조회 (TECH_SPEC 5.1절)
 * Access Token은 브라우저에 노출되지 않는 서버 전용 JWT에서만 조회한다.
 */
export async function GET(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });

  if (!token?.accessToken) {
    const body: ApiErrorResponse = {
      error: { code: "UNAUTHENTICATED", message: "로그인이 필요합니다." },
    };
    return NextResponse.json(body, { status: 401 });
  }

  try {
    const repos = await listOwnedRepos(token.accessToken, token.login);
    const body: RepoListResponse = { repos };
    return NextResponse.json(body, { status: 200 });
  } catch (err) {
    const normalized = mapGithubError(err as Parameters<typeof mapGithubError>[0]);
    return NextResponse.json(normalized.body, { status: normalized.httpStatus });
  }
}
