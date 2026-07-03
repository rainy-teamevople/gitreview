import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { createOctokit, pathExists } from "@/lib/github";
import { mapGithubError } from "@/lib/rateLimit";
import { validateOptionalMarkdownFile } from "@/lib/validators";
import { buildValidationResult } from "@/lib/checklist";
import type { ApiErrorResponse, UploadedDocMeta, ValidateRequestMeta } from "@/types";

export const runtime = "nodejs";

/**
 * POST /api/validate — 기능 2: 업로드 문서 + 저장소 검증 실행 (TECH_SPEC 5.2절)
 * 처리 순서: 인증 확인 → validators(확장자/크기) → github(src/.claude 조회) → checklist(A1~A4 판정)
 * Access Token은 브라우저에 노출되지 않는 서버 전용 JWT에서만 조회한다.
 */
export async function POST(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });

  if (!token?.accessToken) {
    const body: ApiErrorResponse = {
      error: { code: "UNAUTHENTICATED", message: "로그인이 필요합니다." },
    };
    return NextResponse.json(body, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    const body: ApiErrorResponse = {
      error: { code: "BAD_REQUEST", message: "요청 본문을 파싱할 수 없습니다." },
    };
    return NextResponse.json(body, { status: 400 });
  }

  const ownerRaw = formData.get("owner");
  const repoRaw = formData.get("repo");

  if (typeof ownerRaw !== "string" || !ownerRaw || typeof repoRaw !== "string" || !repoRaw) {
    const body: ApiErrorResponse = {
      error: { code: "BAD_REQUEST", message: "owner, repo 파라미터가 필요합니다." },
    };
    return NextResponse.json(body, { status: 400 });
  }
  const owner = ownerRaw;
  const repo = repoRaw;

  const prdEntry = formData.get("prdFile");
  const techSpecEntry = formData.get("techSpecFile");
  const prdFile = prdEntry instanceof File && prdEntry.size > 0 ? prdEntry : null;
  const techSpecFile = techSpecEntry instanceof File && techSpecEntry.size > 0 ? techSpecEntry : null;

  // 2. validators.ts — 업로드 파일 검증(확장자/크기). 위반 시 즉시 400 반환, GitHub 호출/판정 생략.
  const prdValidation = validateOptionalMarkdownFile(prdFile, "prdFile");
  const techSpecValidation = validateOptionalMarkdownFile(techSpecFile, "techSpecFile");

  const validationFailures = [prdValidation, techSpecValidation].filter(
    (result): result is Extract<typeof result, { ok: false }> => result.ok === false,
  );

  if (validationFailures.length > 0) {
    const body: ApiErrorResponse = {
      error: {
        code: "VALIDATION_ERROR",
        message: validationFailures.map((failure) => failure.message).join(" "),
        details: validationFailures.map((failure) => failure.detail),
      },
    };
    return NextResponse.json(body, { status: 400 });
  }

  // 3. github.ts — 대상 저장소에 대해 src/.claude 병렬 조회 (Promise.allSettled)
  const octokit = createOctokit(token.accessToken);
  const [srcSettled, claudeSettled] = await Promise.allSettled([
    pathExists(octokit, owner, repo, "src"),
    pathExists(octokit, owner, repo, ".claude"),
  ]);

  if (srcSettled.status === "rejected") {
    const normalized = mapGithubError(srcSettled.reason as Parameters<typeof mapGithubError>[0]);
    return NextResponse.json(normalized.body, { status: normalized.httpStatus });
  }
  if (claudeSettled.status === "rejected") {
    const normalized = mapGithubError(claudeSettled.reason as Parameters<typeof mapGithubError>[0]);
    return NextResponse.json(normalized.body, { status: normalized.httpStatus });
  }

  const srcResult = srcSettled.value;
  const claudeResult = claudeSettled.value;

  // 4. checklist.ts — A1~A4 판정 및 점수 산출
  const prdMeta: UploadedDocMeta = prdFile
    ? { present: true, fileName: prdFile.name, sizeBytes: prdFile.size }
    : { present: false };
  const techSpecMeta: UploadedDocMeta = techSpecFile
    ? { present: true, fileName: techSpecFile.name, sizeBytes: techSpecFile.size }
    : { present: false };

  const meta: ValidateRequestMeta = {
    owner,
    repo,
    prd: prdMeta,
    techSpec: techSpecMeta,
  };

  const result = buildValidationResult({
    repo: { owner, name: repo, fullName: `${owner}/${repo}` },
    meta,
    srcResult,
    claudeResult,
  });

  // 5. 응답 반환 (영속 저장 없음)
  return NextResponse.json(result, { status: 200 });
}
