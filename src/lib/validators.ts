/**
 * 업로드 파일(.md, ≤1MB) 검증 (PRD 기능2 AC, TECH_SPEC 9절 "잘못된 확장자"/"1MB 초과" 행)
 * 순수 함수로 구현하여 API Route 및 단위 테스트에서 재사용한다.
 */

export const MAX_FILE_SIZE_BYTES = 1_048_576; // 1MB

export type FileValidationReason = "INVALID_EXTENSION" | "FILE_TOO_LARGE";

export interface FileValidationErrorDetail {
  field: string;
  reason: FileValidationReason;
}

export interface FileValidationOk {
  ok: true;
}

export interface FileValidationFail {
  ok: false;
  detail: FileValidationErrorDetail;
  message: string;
}

export type FileValidationResult = FileValidationOk | FileValidationFail;

/**
 * 파일이 존재하는 경우에만 확장자(.md)/크기(≤1MB)를 검증한다.
 * 파일이 없는 경우(optional 필드 미업로드)는 검증 대상이 아니므로 항상 ok.
 */
export function validateOptionalMarkdownFile(
  file: File | null | undefined,
  fieldName: string,
): FileValidationResult {
  if (!file) {
    return { ok: true };
  }

  if (!file.name.toLowerCase().endsWith(".md")) {
    return {
      ok: false,
      detail: { field: fieldName, reason: "INVALID_EXTENSION" },
      message: `${file.name} 파일은 .md 확장자만 허용됩니다.`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      detail: { field: fieldName, reason: "FILE_TOO_LARGE" },
      message: `${file.name} 파일 크기가 1MB를 초과했습니다.`,
    };
  }

  return { ok: true };
}
