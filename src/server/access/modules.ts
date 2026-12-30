/**
 * Every module that the admin panel can switch, and every feature flag. Pure code, so the
 * navigation and tests can use it too. Accounts, households, the overview and the admin panel
 * are not modules: they can't be turned off.
 */

export const MODULE_STATES = ["ACTIVE", "BETA", "DEV_ONLY", "MAINTENANCE", "INACTIVE"] as const;
export type ModuleState = (typeof MODULE_STATES)[number];

export const MODULE_STATE_INFO: Record<ModuleState, string> = {
  ACTIVE: "Everyone",
  BETA: "Chosen roles, households and people, plus developers",
  DEV_ONLY: "Developers and super admins",
  MAINTENANCE: "Super admins; everyone else sees a maintenance page and can't save",
  INACTIVE: "Nobody; its pages don't exist",
};

type ModuleInfo = {
  label: string;
  /** Modules this one can't work without. A module is never more open than these. */
  needs: readonly string[];
  /** The state until an admin changes it. Unbuilt modules start as DEV_ONLY. */
  defaultState: ModuleState;
};

const unbuilt = "DEV_ONLY" as ModuleState;

export const MODULES = {
  pets: { label: "My Pets", needs: [], defaultState: "ACTIVE" },
  groups: { label: "Pet Groups", needs: ["pets"], defaultState: "ACTIVE" },
  health: { label: "Healthcare", needs: ["pets"], defaultState: "ACTIVE" },
  vaccinations: { label: "Vaccinations", needs: ["health"], defaultState: "ACTIVE" },
  vets: { label: "Vet Directory", needs: [], defaultState: "ACTIVE" },
  nutrition: { label: "Nutrition & Food", needs: ["pets"], defaultState: "ACTIVE" },
  gallery: { label: "Gallery & Memories", needs: ["pets"], defaultState: unbuilt },
  activities: { label: "Daily Activities", needs: ["pets"], defaultState: "ACTIVE" },
  reminders: { label: "Reminders", needs: [], defaultState: "ACTIVE" },
  expenses: { label: "Expenses", needs: [], defaultState: "ACTIVE" },
  documents: { label: "Documents", needs: ["pets"], defaultState: unbuilt },
  papers: { label: "Insurance & Travel", needs: ["pets"], defaultState: "ACTIVE" },
  habitats: { label: "Habitats & Aquarium", needs: ["pets"], defaultState: "ACTIVE" },
  knowledge: { label: "Knowledge Hub", needs: [], defaultState: "ACTIVE" },
} as const satisfies Record<string, ModuleInfo>;

export type ModuleKey = keyof typeof MODULES;
export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[];

export const isModuleKey = (value: string): value is ModuleKey => Object.hasOwn(MODULES, value);

type FlagInfo = {
  label: string;
  description: string;
  /** The flag is off whenever this module isn't open to the person. */
  module: ModuleKey | null;
  defaultOn: boolean;
};

/** To add a flag, add it here and check it with `flagOn()`. The admin panel then lists it. */
export const FLAGS = {
  "overview.weightTrends": {
    label: "Weight trends on the overview",
    description: "Shows a weight chart on the overview for each pet with two or more weights recorded.",
    module: "health",
    defaultOn: true,
  },
} as const satisfies Record<string, FlagInfo>;

export type FlagKey = keyof typeof FLAGS;
export const FLAG_KEYS = Object.keys(FLAGS) as FlagKey[];
export const isFlagKey = (value: string): value is FlagKey => Object.hasOwn(FLAGS, value);

export const REGISTRATION_MODES = {
  OPEN: "Anyone can create an account",
  INVITE_ONLY: "Only people with a pending invitation for their email",
  CLOSED: "Nobody; new accounts come only from the setup command",
} as const;
export type RegistrationMode = keyof typeof REGISTRATION_MODES;
