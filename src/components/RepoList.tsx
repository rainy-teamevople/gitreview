"use client";

import type { RepoSummary } from "@/types";
import { RepoListItem } from "./RepoListItem";

interface RepoListProps {
  repos: RepoSummary[];
}

/**
 * 저장소 목록 테이블/카드 (기능1)
 */
export function RepoList({ repos }: RepoListProps) {
  return (
    <div className="flex flex-col gap-2">
      {repos.map((repo) => (
        <RepoListItem key={repo.id} repo={repo} />
      ))}
    </div>
  );
}
