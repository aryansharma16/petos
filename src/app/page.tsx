import { redirect } from "next/navigation";
import { householdPath } from "@/components/layout/navigation";

export default function Home() {
  redirect(householdPath("overview"));
}
