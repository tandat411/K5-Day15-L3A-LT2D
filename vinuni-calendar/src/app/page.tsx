import { redirect } from "next/navigation";
import { getIdentity } from "@/lib/rbac";

export default async function Home() {
  const user = await getIdentity();
  redirect(user ? "/dashboard" : "/login");
}
