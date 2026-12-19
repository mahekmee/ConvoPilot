import { redirect } from "next/navigation";

/** The product entry point is the dashboard; auth is enforced by `proxy.ts`. */
export default function HomePage() {
  redirect("/dashboard");
}
