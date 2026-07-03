import type {
  ChecklistCategoryResult,
  ChecklistItemResult,
  RepoSummary,
  ValidateRequestMeta,
  ValidationResult,
} from "@/types";
import type { PathCheckResult } from "@/lib/github";

/**
 * 카테고리 A(스펙 문서 존재 여부) 판정 로직 + 점수 산출 (TECH_SPEC 7절)
 * 순수 함수로 구현하여 단위 테스트 용이성을 확보한다. GitHub API 호출/에러 매핑은 다루지 않는다
 * (401/403/429/5xx는 API Route에서 rateLimit.ts로 먼저 처리되어 이 모듈까지 도달하지 않는다).
 */

export const CATEGORY_A_LABEL = "스펙 문서 존재 여부";

export const CHECKLIST_LABELS: Record<ChecklistItemResult["id"], string> = {
  A1: "PRD.md 업로드 여부",
  A2: "TECH_SPEC.md 업로드 여부",
  A3: "src/ 디렉토리 존재 여부",
  A4: ".claude/ 워크플로우 구조 존재 여부",
};

/** 7.1 — A1: PRD.md 업로드 여부 */
export function evaluateA1(meta: Pick<ValidateRequestMeta, "prd">): ChecklistItemResult {
  const present = meta.prd.present === true;
  return {
    id: "A1",
    label: CHECKLIST_LABELS.A1,
    status: present ? "PASS" : "FAIL",
    reason: present ? null : "PRD.md 파일이 업로드되지 않음",
  };
}

/** 7.2 — A2: TECH_SPEC.md 업로드 여부 */
export function evaluateA2(meta: Pick<ValidateRequestMeta, "techSpec">): ChecklistItemResult {
  const present = meta.techSpec.present === true;
  return {
    id: "A2",
    label: CHECKLIST_LABELS.A2,
    status: present ? "PASS" : "FAIL",
    reason: present ? null : "TECH_SPEC.md 파일이 업로드되지 않음",
  };
}

/**
 * 7.3 — A3: 저장소 src/ 디렉토리 존재 여부
 * 입력은 401/403/429/5xx가 아닌 경우(EXISTS_DIR/EXISTS_FILE/NOT_FOUND/EMPTY_REPO)만 온다.
 * 그 외 상태는 API Route 단계에서 이미 에러 응답으로 처리되었어야 한다(7.3.4/7.3.5/7.3.6).
 */
export function evaluateA3(srcResult: PathCheckResult): ChecklistItemResult {
  if (srcResult.kind === "EXISTS_DIR" || srcResult.kind === "EXISTS_FILE") {
    return { id: "A3", label: CHECKLIST_LABELS.A3, status: "PASS", reason: null };
  }
  if (srcResult.kind === "EMPTY_REPO") {
    return {
      id: "A3",
      label: CHECKLIST_LABELS.A3,
      status: "FAIL",
      reason: "저장소가 비어 있어 src/ 디렉토리를 확인할 수 없음",
    };
  }
  // NOT_FOUND
  return {
    id: "A3",
    label: CHECKLIST_LABELS.A3,
    status: "FAIL",
    reason: "저장소에 src/ 디렉토리가 존재하지 않음",
  };
}

const CLAUDE_WORKFLOW_SUBDIRS = ["commands", "agents"];

/** 7.4 — A4: .claude/ 워크플로우 구조 존재 여부 */
export function evaluateA4(claudeResult: PathCheckResult): ChecklistItemResult {
  if (claudeResult.kind === "NOT_FOUND") {
    return {
      id: "A4",
      label: CHECKLIST_LABELS.A4,
      status: "FAIL",
      reason: "저장소에 .claude/ 디렉토리가 존재하지 않음",
    };
  }
  if (claudeResult.kind === "EXISTS_FILE") {
    return {
      id: "A4",
      label: CHECKLIST_LABELS.A4,
      status: "FAIL",
      reason: "'.claude'가 디렉토리가 아님",
    };
  }
  if (claudeResult.kind === "EMPTY_REPO") {
    return {
      id: "A4",
      label: CHECKLIST_LABELS.A4,
      status: "FAIL",
      reason: "저장소가 비어 있어 .claude/ 디렉토리를 확인할 수 없음",
    };
  }
  // EXISTS_DIR
  const hasWorkflowStructure = claudeResult.entries.some((name) =>
    CLAUDE_WORKFLOW_SUBDIRS.includes(name),
  );
  if (hasWorkflowStructure) {
    return { id: "A4", label: CHECKLIST_LABELS.A4, status: "PASS", reason: null };
  }
  return {
    id: "A4",
    label: CHECKLIST_LABELS.A4,
    status: "FAIL",
    reason: "'.claude/' 하위에 commands 또는 agents 워크플로우 구조가 없음",
  };
}

/** 7.5 — 점수 산출: (PASS 항목 수 / 전체 항목 수) * 100, MVP는 카테고리 A만 존재(가중치 A: 1.0) */
export function computeScore(items: ChecklistItemResult[]): number {
  if (items.length === 0) return 0;
  const passCount = items.filter((item) => item.status === "PASS").length;
  return Math.round((passCount / items.length) * 100);
}

export interface BuildValidationResultInput {
  repo: Pick<RepoSummary, "owner" | "name" | "fullName">;
  meta: ValidateRequestMeta;
  srcResult: PathCheckResult;
  claudeResult: PathCheckResult;
}

/** A1~A4 판정 결과를 종합하여 ValidationResult(6절)를 구성한다. */
export function buildValidationResult({
  repo,
  meta,
  srcResult,
  claudeResult,
}: BuildValidationResultInput): ValidationResult {
  const items: ChecklistItemResult[] = [
    evaluateA1(meta),
    evaluateA2(meta),
    evaluateA3(srcResult),
    evaluateA4(claudeResult),
  ];

  const categories: ChecklistCategoryResult[] = [
    {
      category: "A",
      categoryLabel: CATEGORY_A_LABEL,
      items,
    },
  ];

  const failedItems = items
    .filter((item): item is ChecklistItemResult & { status: "FAIL" } => item.status === "FAIL")
    .map((item) => ({ id: item.id, label: item.label, reason: item.reason }));

  return {
    repo,
    scannedAt: new Date().toISOString(),
    score: computeScore(items),
    categories,
    failedItems,
  };
}
