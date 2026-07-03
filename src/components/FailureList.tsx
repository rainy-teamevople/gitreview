"use client";

import type { ValidationResult } from "@/types";

interface FailureListProps {
  failedItems: ValidationResult["failedItems"];
}

/**
 * "미준수 항목" 섹션: Fail 항목과 사유를 모아 표시 (PRD 기능3 AC)
 */
export function FailureList({ failedItems }: FailureListProps) {
  if (failedItems.length === 0) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        미준수 항목이 없습니다. 모든 체크리스트 항목을 통과했습니다.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4">
      <h3 className="text-sm font-semibold text-red-800">미준수 항목</h3>
      <ul className="mt-2 space-y-2">
        {failedItems.map((item) => (
          <li key={item.id} className="text-sm text-red-700">
            <span className="font-semibold">
              [{item.id}] {item.label}
            </span>
            {item.reason && <span className="ml-1 text-red-600">— {item.reason}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
