"use client";

import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { EmptyOrErrorState } from "@/components/EmptyOrErrorState";

/**
 * NextAuth가 /login?error=... 형태로 부여하는 코드를 사람이 읽을 수 있는 메시지로 매핑한다.
 * TECH_SPEC 9절: "인증 실패 → NextAuth error 콜백 쿼리를 EmptyOrErrorState에서 매핑"
 */
function mapAuthErrorMessage(errorCode: string | null): string | null {
  if (!errorCode) return null;
  switch (errorCode) {
    case "AccessDenied":
      return "GitHub 인증 권한이 거부되었습니다. 필요한 권한을 허용한 뒤 다시 시도해주세요.";
    case "OAuthSignin":
    case "OAuthCallback":
    case "OAuthCreateAccount":
      return "GitHub OAuth 인증 과정에서 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
    default:
      return "로그인에 실패했습니다. 다시 시도해주세요.";
  }
}

export function LoginClient() {
  const searchParams = useSearchParams();
  const errorMessage = mapAuthErrorMessage(searchParams.get("error"));

  return (
    <div className="mx-auto mt-24 max-w-md px-4">
      <h1 className="text-center text-2xl font-bold">SDD 준수 검증 대시보드</h1>
      <p className="mt-2 text-center text-sm text-gray-600">
        GitHub 계정으로 로그인하고 내 개인 저장소의 SDD 준수 여부를 검증하세요.
      </p>

      {errorMessage && (
        <div className="mt-6">
          <EmptyOrErrorState title="로그인 실패" description={errorMessage} tone="error" />
        </div>
      )}

      <button
        type="button"
        onClick={() => signIn("github", { callbackUrl: "/repos" })}
        className="mt-8 w-full rounded-md bg-gray-900 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700"
      >
        GitHub로 로그인
      </button>
    </div>
  );
}
