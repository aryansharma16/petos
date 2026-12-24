import {
  Bell, BookOpen, CalendarCheck, Droplets, FolderOpen, HeartPulse, House, Images,
  LayoutDashboard, PawPrint, ReceiptText, Settings, Shapes, Syringe, Users, Utensils,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  slug: string;
  label: string;
  icon: LucideIcon;
  /** Milestone that delivers the page; see the implementation plan. */
  milestone: number;
};

export const MAIN_NAV: NavItem[] = [
  { slug: "overview", label: "Overview", icon: LayoutDashboard, milestone: 8 },
  { slug: "pets", label: "My Pets", icon: PawPrint, milestone: 4 },
  { slug: "groups", label: "Pet Groups", icon: Shapes, milestone: 4 },
  { slug: "health", label: "Healthcare", icon: HeartPulse, milestone: 6 },
  { slug: "vaccinations", label: "Vaccinations", icon: Syringe, milestone: 6 },
  { slug: "nutrition", label: "Nutrition & Food", icon: Utensils, milestone: 7 },
  { slug: "gallery", label: "Gallery & Memories", icon: Images, milestone: 5 },
  { slug: "activities", label: "Daily Activities", icon: CalendarCheck, milestone: 8 },
  { slug: "reminders", label: "Reminders", icon: Bell, milestone: 6 },
  { slug: "expenses", label: "Expenses", icon: ReceiptText, milestone: 8 },
  { slug: "documents", label: "Documents", icon: FolderOpen, milestone: 5 },
  { slug: "habitats", label: "Habitats & Aquarium", icon: Droplets, milestone: 8 },
  { slug: "knowledge", label: "Knowledge Hub", icon: BookOpen, milestone: 7 },
];

export const HOUSEHOLD_NAV: NavItem[] = [
  { slug: "members", label: "Family Members", icon: Users, milestone: 2 },
  { slug: "settings", label: "Household Settings", icon: Settings, milestone: 2 },
];

export const HomeIcon = House;

/** Stands in for a real household until milestone 2. */
export const PREVIEW_HOUSEHOLD = { id: "demo", name: "Preview Household" };

export function householdPath(slug: string, householdId = PREVIEW_HOUSEHOLD.id) {
  return `/h/${householdId}/${slug}`;
}
