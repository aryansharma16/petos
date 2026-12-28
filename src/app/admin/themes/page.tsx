import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { ThemeManager } from "@/modules/admin/components/theme-manager";
import { listThemes } from "@/modules/admin/service";
import { requireAdmin } from "@/server/access/require-admin";
import { PRESETS } from "@/theme/presets";

export const metadata: Metadata = { title: "Themes" };

export default function ThemesPage() {
  return (
    <Page title="Themes">
      <Suspense>
        <Themes />
      </Suspense>
    </Page>
  );
}

async function Themes() {
  await requireAdmin("themes.manage");
  const builtIn = PRESETS.map(({ id, name, seeds }) => ({ id, name, seeds }));
  return <ThemeManager themes={await listThemes()} builtIn={builtIn} />;
}
