import {
  Bell, BookOpen, CalendarCheck, Droplets, FolderOpen, HeartPulse, Images,
  LayoutDashboard, PawPrint, ReceiptText, Settings, Shapes, ShieldCheck, Stethoscope, Syringe, Users, Utensils,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import type { ModuleKey } from "@/server/access/modules";

export type NavItem = {
  slug: string;
  label: string;
  icon: LucideIcon;
  /** The module that switches this page on and off. Null for pages that are always there. */
  module: ModuleKey | null;
  /** Milestone that delivers the page; see the implementation plan. */
  milestone: number;
};

export const MAIN_NAV: NavItem[] = [
  { slug: "overview", label: "Overview", icon: LayoutDashboard, module: null, milestone: 8 },
  { slug: "pets", label: "My Pets", icon: PawPrint, module: "pets", milestone: 4 },
  { slug: "groups", label: "Pet Groups", icon: Shapes, module: "groups", milestone: 4 },
  { slug: "health", label: "Healthcare", icon: HeartPulse, module: "health", milestone: 6 },
  { slug: "vaccinations", label: "Vaccinations", icon: Syringe, module: "vaccinations", milestone: 6 },
  { slug: "vets", label: "Vet Directory", icon: Stethoscope, module: "vets", milestone: 9 },
  { slug: "nutrition", label: "Nutrition & Food", icon: Utensils, module: "nutrition", milestone: 7 },
  { slug: "gallery", label: "Gallery & Memories", icon: Images, module: "gallery", milestone: 5 },
  { slug: "activities", label: "Daily Activities", icon: CalendarCheck, module: "activities", milestone: 8 },
  { slug: "reminders", label: "Reminders", icon: Bell, module: "reminders", milestone: 6 },
  { slug: "expenses", label: "Expenses", icon: ReceiptText, module: "expenses", milestone: 8 },
  { slug: "documents", label: "Documents", icon: FolderOpen, module: "documents", milestone: 5 },
  { slug: "papers", label: "Insurance & Travel", icon: ShieldCheck, module: "papers", milestone: 9 },
  { slug: "habitats", label: "Habitats & Aquarium", icon: Droplets, module: "habitats", milestone: 8 },
  { slug: "knowledge", label: "Knowledge Hub", icon: BookOpen, module: "knowledge", milestone: 7 },
];

export const HOUSEHOLD_NAV: NavItem[] = [
  { slug: "members", label: "Family Members", icon: Users, module: null, milestone: 2 },
  { slug: "settings", label: "Household Settings", icon: Settings, module: null, milestone: 2 },
];

export function householdPath(householdId: string, slug: string) {
  return `/h/${householdId}/${slug}` as Route;
}

/** Items whose module this person can see in this household. */
export function visibleItems(items: NavItem[], household: { modules: Partial<Record<ModuleKey, unknown>> } | undefined) {
  return household ? items.filter((item) => item.module === null || item.module in household.modules) : [];
}
