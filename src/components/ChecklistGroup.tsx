"use client";

import type { ChecklistCategoryResult } from "@/types";
import { ChecklistItemRow } from "./ChecklistItemRow";

interface ChecklistGroupProps {
  category: ChecklistCategoryResult;
}

/**
 * 카테고리별 체크리스트 그룹 (PRD 기능3 AC "카테고리로 그룹화")
 */
export function ChecklistGroup({ category }: ChecklistGroupProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-gray-900">
        카테고리 {category.category}. {category.categoryLabel}
      </h3>
      <div className="mt-2">
        {category.items.map((item) => (
          <ChecklistItemRow key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
