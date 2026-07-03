"use client";

import { useCallback, useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import type { ApiErrorResponse, RepoSummary } from "@/types";
import { RepoList } from "@/components/RepoList";
import { EmptyOrErrorState } from "@/components/EmptyOrErrorState";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string; code: ApiErrorResponse["error"]["code"] }
  | { kind: "empty" }
  | { kind: "loaded"; repos: RepoSummary[] };

/**
 * 기능1: 저장소 목록/선택 화면. GET /api/repos 호출 후 로딩/에러/빈상태/목록을 렌더링한다.
 */
export default function ReposPage() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const res = await fetch("/api/repos");
      if (!res.ok) {
        const body = (await res.json()) as ApiErrorResponse;
        setState({ kind: "error", message: body.error.message, code: body.error.code });
        return;
      }
      const body = (await res.json()) as { repos: RepoSummary[] };
      if (body.repos.length === 0) {
        setState({ kind: "empty" });
      } else {
        setState({ kind: "loaded", repos: body.repos });
      }
    } catch {
      setState({
        kind: "error",
        message: "저장소 목록을 불러오지 못했습니다. 네트워크를 확인해주세요.",
        code: "GITHUB_API_ERROR",
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-xl font-bold text-gray-900">내 저장소</h1>
      <p className="mt-1 text-sm text-gray-600">
        검증할 개인 소유 저장소(public + private)를 선택하세요.
      </p>

      <div className="mt-6">
        {state.kind === "loading" && (
          <p className="text-sm text-gray-500">저장소 목록을 불러오는 중...</p>
        )}

        {state.kind === "error" && state.code === "UNAUTHENTICATED" && (
          <EmptyOrErrorState
            title="인증이 만료되었습니다"
            description={state.message}
            actionLabel="다시 로그인"
            onAction={() => signIn("github", { callbackUrl: "/repos" })}
            tone="error"
          />
        )}

        {state.kind === "error" && state.code !== "UNAUTHENTICATED" && (
          <EmptyOrErrorState
            title="저장소 목록을 불러오지 못했습니다"
            description={state.message}
            actionLabel="다시 시도"
            onAction={load}
            tone="error"
          />
        )}

        {state.kind === "empty" && (
          <EmptyOrErrorState
            title="표시할 개인 저장소가 없습니다"
            description="GitHub 계정에 개인 소유 저장소가 없거나, 조직 저장소만 보유하고 있을 수 있습니다."
          />
        )}

        {state.kind === "loaded" && <RepoList repos={state.repos} />}
      </div>
    </div>
  );
}
