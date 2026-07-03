"use client";

import { useCallback, useId, useState } from "react";
import type { DragEvent } from "react";

interface FileUploadDropzoneProps {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
  errorMessage?: string | null;
}

/**
 * PRD.md/TECH_SPEC.md 업로드 (파일 선택 + 드래그앤드롭 공용, TECH_SPEC 3절/9절)
 * accept=".md" 는 브라우저 힌트일 뿐이며 실제 확장자/크기 검증은 서버(validators.ts)에서 수행한다.
 */
export function FileUploadDropzone({ label, file, onChange, errorMessage }: FileUploadDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const inputId = useId();

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragOver(false);
      const dropped = event.dataTransfer.files?.[0];
      if (dropped) onChange(dropped);
    },
    [onChange],
  );

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium text-gray-700">
        {label}
      </label>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`mt-2 flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm transition-colors ${
          isDragOver ? "border-gray-900 bg-gray-100" : "border-gray-300 bg-white"
        }`}
      >
        {file ? (
          <div>
            <p className="font-medium text-gray-900">{file.name}</p>
            <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="mt-2 text-xs font-medium text-red-600 hover:underline"
            >
              제거
            </button>
          </div>
        ) : (
          <>
            <p className="text-gray-500">파일을 드래그하거나 아래 버튼으로 선택하세요 (.md, 최대 1MB)</p>
            <label
              htmlFor={inputId}
              className="mt-3 cursor-pointer rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              파일 선택
            </label>
          </>
        )}
        <input
          id={inputId}
          type="file"
          accept=".md"
          multiple={false}
          className="hidden"
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
      </div>
      {errorMessage && <p className="mt-1 text-xs font-medium text-red-600">{errorMessage}</p>}
    </div>
  );
}
