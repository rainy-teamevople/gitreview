"use client";

interface ScoreGaugeProps {
  score: number; // 0~100
}

function scoreColorClass(score: number): string {
  if (score >= 75) return "text-emerald-600";
  if (score >= 50) return "text-amber-600";
  return "text-red-600";
}

/**
 * 종합 SDD 준수 점수(0~100) 표시 (PRD 기능3 AC, TECH_SPEC 7.5절)
 */
export function ScoreGauge({ score }: ScoreGaugeProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-gray-200 bg-white p-6">
      <p className="text-sm font-medium text-gray-500">종합 SDD 준수 점수</p>
      <p className={`mt-2 text-5xl font-bold ${scoreColorClass(score)}`}>{score}</p>
      <p className="text-sm text-gray-400">/ 100</p>
    </div>
  );
}
