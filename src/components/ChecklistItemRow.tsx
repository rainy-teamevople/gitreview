"use client";

import type { ChecklistItemResult } from "@/types";

const STATUS_STYLES: Record<ChecklistItemResult["status"], string> = {
  PASS: "bg-emerald-100 text-emerald-800",
  FAIL: "bg-red-100 text-red-800",
  "N/A": "bg-gray-100 text-gray-600",
};

interface ChecklistItemRowProps {
  item: ChecklistItemResult;
}

/**
 * Pass/Fail/N/A 개별 항목 (PRD 기능3 AC)
 */
export function ChecklistItemRow({ item }: ChecklistItemRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-gray-100 py-2 last:border-b-0">
      <div>
        <p className="text-sm font-medium text-gray-900">
          [{item.id}] {item.label}
        </p>
        {item.status === "FAIL" && item.reason && (
          <p className="mt-0.5 text-xs text-red-600">{item.reason}</p>
        )}
      </div>
      <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${STATUS_STYLES[item.status]}`}>
        {item.status}
      </span>
    </div>
  );
}
