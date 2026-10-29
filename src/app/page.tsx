import { redirect } from "next/navigation";

// The proxy sends logged-in users to their portal; anyone else lands on the login page.
export default function Home() {
  redirect("/login");
}
