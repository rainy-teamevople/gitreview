import GithubProvider from "next-auth/providers/github";
import type { NextAuthOptions } from "next-auth";
import "@/types"; // next-auth Session/JWT 타입 확장 로드

export const authOptions: NextAuthOptions = {
  providers: [
    GithubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          // 최소 스코프: 개인 소유 public+private 저장소 목록/콘텐츠 조회만 필요.
          // org 멤버십, 쓰기 권한, admin 권한 등은 요청하지 않는다.
          scope: "read:user repo",
        },
      },
    }),
  ],
  session: { strategy: "jwt" }, // DB 어댑터 없음 (영속 저장소 미사용, PRD 7절)
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.access_token) {
        token.accessToken = account.access_token;
      }
      if (profile && "login" in profile) {
        token.login = (profile as { login?: string }).login;
      }
      return token;
    },
    // Access Token은 JWT(서버 전용)에만 보관하고 세션(브라우저 노출 대상)에는 절대 포함하지 않는다.
    // API Route에서는 next-auth/jwt의 getToken()으로 서버 사이드에서만 조회한다 (TECH_SPEC 2.2절).
    async session({ session, token }) {
      if (session.user) {
        session.user.login = token.login;
      }
      return session;
    },
  },
  pages: { signIn: "/login" },
};
