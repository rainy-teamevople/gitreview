"use client";

interface EmptyOrErrorStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "empty" | "error";
}

/**
 * 공용 에러/빈 상태 컴포넌트 (인증실패/권한부족/저장소0개/레이트리밋/빈저장소 등 공통 렌더링)
 */
export function EmptyOrErrorState({
  title,
  description,
  actionLabel,
  onAction,
  tone = "empty",
}: EmptyOrErrorStateProps) {
  const toneClasses =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-gray-200 bg-gray-50 text-gray-700";

  return (
    <div className={`rounded-lg border p-6 text-center ${toneClasses}`}>
      <p className="text-base font-semibold">{title}</p>
      {description && <p className="mt-2 text-sm opacity-90">{description}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
