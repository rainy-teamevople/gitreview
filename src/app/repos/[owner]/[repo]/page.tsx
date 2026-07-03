"use client";

import { useState } from "react";
import Link from "next/link";
import type { ApiErrorResponse, ValidationResult } from "@/types";
import { FileUploadDropzone } from "@/components/FileUploadDropzone";
import { ScoreGauge } from "@/components/ScoreGauge";
import { ChecklistGroup } from "@/components/ChecklistGroup";
import { FailureList } from "@/components/FailureList";
import { EmptyOrErrorState } from "@/components/EmptyOrErrorState";

interface RepoDetailPageProps {
  params: { owner: string; repo: string };
}

type SubmitState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "success"; result: ValidationResult };

function formatScannedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

/**
 * 기능2+3: 업로드 UI + 검증 결과 대시보드 (TECH_SPEC 4절)
 */
export default function RepoDetailPage({ params }: RepoDetailPageProps) {
  const { owner, repo } = params;
  const [prdFile, setPrdFile] = useState<File | null>(null);
  const [techSpecFile, setTechSpecFile] = useState<File | null>(null);
  const [submitState, setSubmitState] = useState<SubmitState>({ kind: "idle" });

  const handleValidate = async () => {
    setSubmitState({ kind: "loading" });
    try {
      const formData = new FormData();
      formData.set("owner", owner);
      formData.set("repo", repo);
      if (prdFile) formData.set("prdFile", prdFile);
      if (techSpecFile) formData.set("techSpecFile", techSpecFile);

      const res = await fetch("/api/validate", { method: "POST", body: formData });
      if (!res.ok) {
        const body = (await res.json()) as ApiErrorResponse;
        setSubmitState({ kind: "error", message: body.error.message });
        return;
      }
      const result = (await res.json()) as ValidationResult;
      setSubmitState({ kind: "success", result });
    } catch {
      setSubmitState({
        kind: "error",
        message: "검증 요청에 실패했습니다. 네트워크 상태를 확인 후 다시 시도해주세요.",
      });
    }
  };

  const handleRevalidate = () => {
    setSubmitState({ kind: "idle" });
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/repos" className="text-sm text-gray-500 hover:underline">
        ← 저장소 목록으로
      </Link>
      <h1 className="mt-2 text-xl font-bold text-gray-900">
        {owner}/{repo}
      </h1>
      <p className="mt-1 text-sm text-gray-600">
        PRD.md, TECH_SPEC.md 파일을 업로드하고 SDD 준수 여부를 검증하세요. 하나만 업로드해도 검증을
        진행할 수 있습니다.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FileUploadDropzone label="PRD.md" file={prdFile} onChange={setPrdFile} />
        <FileUploadDropzone label="TECH_SPEC.md" file={techSpecFile} onChange={setTechSpecFile} />
      </div>

      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={handleValidate}
          disabled={submitState.kind === "loading"}
          className="rounded-md bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700 disabled:opacity-50"
        >
          {submitState.kind === "loading" ? "검증 중..." : "검증하기"}
        </button>
        {submitState.kind === "success" && (
          <button
            type="button"
            onClick={handleRevalidate}
            className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            다시 검증
          </button>
        )}
      </div>

      <div className="mt-8">
        {submitState.kind === "loading" && (
          <p className="text-sm text-gray-500">
            GitHub 저장소 정보를 조회하고 검증을 실행하는 중입니다 (최대 15초 정도 소요될 수 있습니다)...
          </p>
        )}

        {submitState.kind === "error" && (
          <EmptyOrErrorState
            title="검증에 실패했습니다"
            description={submitState.message}
            actionLabel="다시 시도"
            onAction={handleValidate}
            tone="error"
          />
        )}

        {submitState.kind === "success" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <ScoreGauge score={submitState.result.score} />
              <p className="mt-3 text-center text-xs text-gray-500">
                스캔 시각: {formatScannedAt(submitState.result.scannedAt)}
              </p>
            </div>
            <div className="flex flex-col gap-4 lg:col-span-2">
              {submitState.result.categories.map((category) => (
                <ChecklistGroup key={category.category} category={category} />
              ))}
              <FailureList failedItems={submitState.result.failedItems} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
