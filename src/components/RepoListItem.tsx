"use client";

import Link from "next/link";
import type { RepoSummary } from "@/types";

interface RepoListItemProps {
  repo: RepoSummary;
}

function formatUpdatedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

/**
 * 저장소명/소유자/마지막 업데이트 일시/private-public 여부 표시 (PRD 기능1 AC)
 */
export function RepoListItem({ repo }: RepoListItemProps) {
  return (
    <Link
      href={`/repos/${repo.owner}/${repo.name}`}
      className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 hover:border-gray-400 hover:shadow-sm"
    >
      <div>
        <p className="font-medium text-gray-900">{repo.name}</p>
        <p className="mt-0.5 text-xs text-gray-500">소유자: {repo.owner}</p>
        <p className="mt-1 text-xs text-gray-500">
          마지막 업데이트: {formatUpdatedAt(repo.updatedAt)}
        </p>
      </div>
      <span
        className={`rounded-full px-2 py-1 text-xs font-semibold ${
          repo.private ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
        }`}
      >
        {repo.private ? "Private" : "Public"}
      </span>
    </Link>
  );
}
