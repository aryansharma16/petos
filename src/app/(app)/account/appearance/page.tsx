import type { Metadata } from "next";
import { Page } from "@/components/layout/page";
import { AppearanceForm } from "./appearance-form";

export const metadata: Metadata = { title: "Appearance" };

export default function AppearancePage() {
  return (
    <Page title="Appearance">
      <AppearanceForm />
    </Page>
  );
}
