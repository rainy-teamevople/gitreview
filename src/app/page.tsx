import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/**
 * "/" → 로그인 여부에 따라 /login 또는 /repos 리다이렉트 (TECH_SPEC 4절)
 */
export default async function HomePage() {
  const session = await getServerSession(authOptions);

  if (session) {
    redirect("/repos");
  } else {
    redirect("/login");
  }
}
