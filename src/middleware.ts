import { withAuth } from "next-auth/middleware";

/**
 * /repos, /repos/** 라우트 보호 (미인증 시 /login으로 리다이렉트). TECH_SPEC 4절/9절.
 */
export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: ["/repos", "/repos/:path*"],
};
