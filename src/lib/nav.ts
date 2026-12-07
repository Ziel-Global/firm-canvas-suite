import {
  LayoutDashboard,
  Briefcase,
  Calendar,
  CheckSquare,
  FileText,
  BadgeCheck,
  Users,
  BarChart3,
  UserCog,
  Settings,
  Bot,
  Library,
  UserRound,
  Receipt,
  type LucideIcon,
} from "lucide-react";

import type { TranslationKey } from "@/i18n";

export interface NavItem {
  titleKey: TranslationKey;
  url: string;
  icon: LucideIcon;
}

export interface NavGroup {
  labelKey: TranslationKey;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: "nav.group.workspace",
    items: [
      { titleKey: "nav.dashboard", url: "/", icon: LayoutDashboard },
      { titleKey: "nav.matters", url: "/cases", icon: Briefcase },
      { titleKey: "nav.calendar", url: "/calendar", icon: Calendar },
      { titleKey: "nav.tasks", url: "/tasks", icon: CheckSquare },
      { titleKey: "nav.documents", url: "/documents", icon: FileText },
      { titleKey: "nav.approvals", url: "/approvals", icon: BadgeCheck },
    ],
  },
  {
    labelKey: "nav.group.firm",
    items: [
      { titleKey: "nav.clients", url: "/clients", icon: Users },
      { titleKey: "nav.billing", url: "/billing", icon: Receipt },
      { titleKey: "nav.reports", url: "/reports", icon: BarChart3 },
      { titleKey: "nav.knowledgeBase", url: "/knowledge-base", icon: Library },
      { titleKey: "nav.users", url: "/users", icon: UserCog },
      { titleKey: "nav.settings", url: "/settings", icon: Settings },
      { titleKey: "nav.aiLab", url: "/ai-lab", icon: Bot },
    ],
  },
  {
    labelKey: "nav.group.account",
    items: [{ titleKey: "nav.profile", url: "/profile", icon: UserRound }],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export type AppRole =
  | "super_admin"
  | "admin"
  | "senior_lawyer"
  | "junior_lawyer"
  | "support"
  | "client";

// Which nav URLs each role may see.
const ROLE_NAV: Record<AppRole, string[] | "all"> = {
  super_admin: "all",
  admin: [
    "/",
    "/cases",
    "/calendar",
    "/tasks",
    "/documents",
    "/approvals",
    "/clients",
    "/billing",
    "/reports",
    "/knowledge-base",
    "/settings",
    "/profile",
  ],
  senior_lawyer: [
    "/",
    "/cases",
    "/tasks",
    "/calendar",
    "/documents",
    "/knowledge-base",
    "/profile",
  ],
  junior_lawyer: [
    "/",
    "/cases",
    "/tasks",
    "/calendar",
    "/documents",
    "/profile",
  ],
  support: ["/", "/cases", "/tasks", "/calendar", "/documents", "/profile"],
  // Clients use /portal exclusively — not listed in the internal sidebar.
  client: [],
};

export function allowedPathsForRole(role: AppRole | null | undefined): string[] {
  if (!role) return [];
  const allowed = ROLE_NAV[role];
  if (allowed === "all") return NAV_ITEMS.map((i) => i.url);
  return allowed;
}

/**
 * Post-login / default landing path for each role.
 * Staff (including senior & junior lawyers) land on `/`, which renders
 * the role-appropriate dashboard. Clients use the portal only.
 */
export function homePathForRole(
  role: AppRole | null | undefined,
): "/" | "/portal" {
  if (role === "client") return "/portal";
  return "/";
}

export function navGroupsForRole(role: AppRole | null | undefined): NavGroup[] {
  const allowed = new Set(allowedPathsForRole(role));
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => allowed.has(item.url)),
  })).filter((group) => group.items.length > 0);
}

export function titleKeyForPath(pathname: string): TranslationKey {
  const match = NAV_ITEMS.find((item) =>
    item.url === "/" ? pathname === "/" : pathname.startsWith(item.url),
  );
  return match?.titleKey ?? "nav.dashboard";
}
