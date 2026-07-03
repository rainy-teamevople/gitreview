import { Suspense } from "react";
import { LoginClient } from "./LoginClient";

/**
 * 기능1: "GitHub로 로그인" 버튼 (TECH_SPEC 4절/11절)
 */
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginClient />
    </Suspense>
  );
}
