import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type ReactNode } from "react";
import {
  Briefcase,
  CheckSquare,
  AlertTriangle,
  ClipboardCheck,
  ShieldAlert,
  ArrowRight,
  User,
  Layers,
  TrendingUp,
  RefreshCw,
  ChevronRight,
  Calendar,
} from "lucide-react";

import {
  getMyDashboard,
  getOperationsDashboard,
} from "@/lib/dashboard.functions";
import { Card } from "@/components/ui/card";
import { StatusDot } from "@/components/ui/status-dot";
import { Button } from "@/components/ui/button";
import { MemberDrillDownSheet } from "@/components/member-drilldown-sheet";
import { CaseDrillDownSheet } from "@/components/case-drilldown-sheet";
import { useAuth } from "@/contexts/auth-context";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSkeleton } from "@/components/loading-skeletons";
import { PremiumLoaderPanel } from "@/components/premium-loader";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Verdio" },
      {
        name: "description",
        content: "Workspace overview for firm operations.",
      },
    ],
  }),
  component: DashboardPage,
});

const HEALTH_MAP: Record<string, "ontrack" | "atrisk" | "overdue"> = {
  on_track: "ontrack",
  at_risk: "atrisk",
  overdue: "overdue",
};

const HEALTH_LABEL_KEYS: Record<string, TranslationKey> = {
  on_track: "health.on_track",
  at_risk: "health.at_risk",
  overdue: "health.overdue",
};

const ROLE_LABEL_KEYS: Record<string, TranslationKey> = {
  senior_lawyer: "role.senior_lawyer",
  junior_lawyer: "role.junior_lawyer",
  support: "role.support",
};

const DASHBOARD_STAGE_KEYS: Record<string, TranslationKey> = {
  "client intake": "dashboard.stage.clientIntake",
  "no active stage": "dashboard.stage.noActiveStage",
  "principal approval": "dashboard.stage.principalApproval",
  "case research": "dashboard.stage.caseResearch",
  "research & compliance check": "dashboard.stage.researchCompliance",
};

const DASHBOARD_TYPE_KEYS: Record<string, TranslationKey> = {
  general: "dashboard.type.general",
  property: "dashboard.type.property",
  criminal_defence: "dashboard.type.criminalDefence",
  other: "dashboard.type.other",
  corporate: "dashboard.type.corporate",
  litigation: "dashboard.type.litigation",
};

function localizedDashboardLabel(
  value: string,
  keys: Record<string, TranslationKey>,
  t: (key: TranslationKey) => string,
) {
  const key = keys[value.trim().toLowerCase()];
  return key ? t(key) : value;
}

function heatClass(open: number, overdue: number): string {
  if (overdue > 0)
    return "bg-priority-high/10 text-priority-high border-priority-high/25";
  if (open >= 6)
    return "bg-white/[0.04] text-amber-200/90 border-white/10";
  if (open >= 3) return "bg-white/[0.03] text-foreground/90 border-white/10";
  return "bg-transparent text-muted-foreground border-white/[0.06]";
}

function formatWhen(iso: string | null, locale: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(locale, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatDue(iso: string | null, locale: string, noDueLabel: string) {
  if (!iso) return noDueLabel;
  try {
    return new Date(`${iso}T00:00:00`).toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

function DashboardPage() {
  const { role, loading } = useAuth();
  const { t } = useLocale();

  if (loading || !role) {
    return (
      <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
        <div className="mx-auto w-full max-w-[1440px] pt-10">
          <PremiumLoaderPanel label={t("dashboard.loading")} />
        </div>
      </main>
    );
  }

  if (role === "client") {
    return <Navigate to="/portal" replace />;
  }

  // Senior / junior lawyers (and support) get the personal workspace dashboard.
  if (
    role === "senior_lawyer" ||
    role === "junior_lawyer" ||
    role === "support"
  ) {
    return <MyWorkspaceDashboard />;
  }

  if (role === "super_admin") return <OperationsDashboard />;
  if (role === "admin") return <AdminDashboard />;

  return (
    <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
      <p className="text-sm text-muted-foreground">{t("dashboard.noRole")}</p>
    </main>
  );
}

function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
      <div className="mx-auto w-full max-w-[1440px] space-y-7">{children}</div>
    </main>
  );
}

function MyWorkspaceDashboard() {
  const { profile, role } = useAuth();
  const { t, locale } = useLocale();
  const tag = localeTag[locale];
  const fetchMine = useServerFn(getMyDashboard);
  const [caseSheet, setCaseSheet] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["my-dashboard"],
    queryFn: () => fetchMine(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const d = data ?? {
    displayName: profile?.full_name ?? null,
    role: role,
    activeCases: 0,
    healthCounts: { on_track: 0, at_risk: 0, overdue: 0 },
    openTasks: 0,
    tasksDueToday: 0,
    tasksOverdue: 0,
    attention: [],
    myCases: [],
    myTasks: [],
    upcomingHearings: [],
  };

  const firstName =
    (
      d.displayName ??
      profile?.full_name ??
      t("dashboard.greetingFallback")
    )
      .trim()
      .split(/\s+/)[0] || t("dashboard.greetingFallback");

  const roleKey = ROLE_LABEL_KEYS[d.role ?? role ?? ""];

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {roleKey ? t(roleKey) : t("shell.workspace")}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {t("dashboard.welcomeBack", { name: firstName })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("dashboard.mySubtitle")}
          </p>
        </div>
        <RefreshButton onClick={() => refetch()} busy={isFetching} />
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label={t("dashboard.myMatters")}
          value={d.activeCases}
          icon={<Briefcase className="size-4" />}
          linkTo="/cases"
        />
        <KpiCard
          label={t("dashboard.openTasks")}
          value={d.openTasks}
          icon={<CheckSquare className="size-4" />}
          linkTo="/tasks"
        />
        <KpiCard
          label={t("dashboard.dueToday")}
          value={d.tasksDueToday}
          icon={<Calendar className="size-4" />}
          linkTo="/tasks"
        />
        <KpiCard
          label={t("dashboard.overdue")}
          value={d.tasksOverdue}
          icon={<AlertTriangle className="size-4" />}
          alert={d.tasksOverdue > 0}
          linkTo="/tasks"
        />
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <KpiCard
          label={t("dashboard.onTrack")}
          value={d.healthCounts.on_track}
          icon={<StatusDot status="ontrack" label="" />}
        />
        <KpiCard
          label={t("dashboard.atRisk")}
          value={d.healthCounts.at_risk}
          icon={<StatusDot status="atrisk" label="" />}
          alert={d.healthCounts.at_risk > 0}
        />
        <KpiCard
          label={t("dashboard.mattersOverdue")}
          value={d.healthCounts.overdue}
          icon={<AlertTriangle className="size-4" />}
          alert={d.healthCounts.overdue > 0}
        />
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader
            title={t("dashboard.needsAttention")}
            icon={<ShieldAlert className="size-4 text-priority-high/90" />}
            trailing={
              d.attention.length > 0 ? (
                <span className="rounded-full bg-priority-high/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-priority-high">
                  {d.attention.length}
                </span>
              ) : null
            }
          />
          {isLoading ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ) : d.attention.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-8 text-center">
              <StatusDot status="ontrack" label="" />
              <p className="mt-3 text-sm text-muted-foreground">
                {t("dashboard.mattersHealthy")}
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {d.attention.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setCaseSheet({ id: c.id, title: c.title })}
                    className="flex w-full flex-col gap-2 py-3 text-start transition-colors hover:text-foreground sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {c.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {c.case_ref ? (
                          <span className="font-mono">{c.case_ref}</span>
                        ) : null}
                        {c.active_stage ? (
                          <span className="flex items-center gap-1">
                            <Layers className="size-3" />
                            {c.active_stage}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <StatusDot
                      status={HEALTH_MAP[c.health ?? "on_track"] ?? "ontrack"}
                      label={
                        HEALTH_LABEL_KEYS[c.health ?? ""]
                          ? t(HEALTH_LABEL_KEYS[c.health ?? ""])
                          : ""
                      }
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader
            title={t("dashboard.myOpenTasks")}
            icon={<CheckSquare className="size-4" />}
            trailing={
              <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Link to="/tasks">
                  {t("dashboard.board")}
                  <ChevronRight className="size-3.5 rtl:rotate-180" />
                </Link>
              </Button>
            }
          />
          {isLoading ? (
            <ListSkeleton rows={4} className="mt-4" />
          ) : d.myTasks.length === 0 ? (
            <EmptyState>{t("dashboard.noOpenTasks")}</EmptyState>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {d.myTasks.map((task) => {
                const overdue =
                  task.due_date != null &&
                  task.due_date < new Date().toISOString().slice(0, 10);
                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {task.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {[task.case_ref, task.case_title]
                          .filter(Boolean)
                          .join(" · ") || t("dashboard.noMatter")}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-xs tabular-nums",
                        overdue
                          ? "font-semibold text-priority-high"
                          : "text-muted-foreground",
                      )}
                    >
                      {formatDue(
                        task.due_date,
                        tag,
                        t("dashboard.noDueDate"),
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </section>

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader
            title={t("dashboard.myMatters")}
            icon={<Briefcase className="size-4" />}
            trailing={
              <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Link to="/cases">
                  {t("dashboard.allMatters")}
                  <ChevronRight className="size-3.5 rtl:rotate-180" />
                </Link>
              </Button>
            }
          />
          {isLoading ? (
            <ListSkeleton rows={4} className="mt-4" />
          ) : d.myCases.length === 0 ? (
            <EmptyState>{t("dashboard.noActiveMatters")}</EmptyState>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {d.myCases.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/cases/$caseId"
                    params={{ caseId: c.id }}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:text-foreground"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {c.title}
                      </p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {[c.case_ref, c.active_stage].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusDot
                        status={HEALTH_MAP[c.health ?? "on_track"] ?? "ontrack"}
                        label=""
                        className="gap-0"
                      />
                      <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader
            title={t("dashboard.upcomingHearings")}
            icon={<Calendar className="size-4" />}
            trailing={
              <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
                <Link to="/calendar">
                  {t("dashboard.calendar")}
                  <ChevronRight className="size-3.5 rtl:rotate-180" />
                </Link>
              </Button>
            }
          />
          {isLoading ? (
            <ListSkeleton rows={3} className="mt-4" />
          ) : d.upcomingHearings.length === 0 ? (
            <EmptyState>{t("dashboard.noUpcomingHearings")}</EmptyState>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {d.upcomingHearings.map((h) => (
                <li key={h.id} className="py-3">
                  <p className="text-sm font-medium text-foreground">
                    {h.title ?? t("dashboard.hearing")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatWhen(h.starts_at, tag)}
                    {h.location ? ` · ${h.location}` : ""}
                  </p>
                  {(h.case_ref || h.case_title) && (
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {[h.case_ref, h.case_title].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>

      <CaseDrillDownSheet
        caseId={caseSheet?.id ?? null}
        caseTitle={caseSheet?.title ?? ""}
        onClose={() => setCaseSheet(null)}
      />
    </DashboardShell>
  );
}

function AdminDashboard() {
  const { t } = useLocale();
  const fetchDashboard = useServerFn(getOperationsDashboard);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["ops-dashboard-admin"],
    queryFn: () => fetchDashboard(),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const d = data ?? {
    totalActiveCases: 0,
    casesByStage: [],
    tasksDueToday: 0,
    tasksOverdue: 0,
    pendingApprovals: 0,
    healthCounts: { on_track: 0, at_risk: 0, overdue: 0 },
    attention: [],
    teamWorkload: [],
    casesByType: [],
  };

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {t("dashboard.firmOverview")}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {t("dashboard.opsSnapshot")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("dashboard.limitedView")}
          </p>
        </div>
        <RefreshButton onClick={() => refetch()} busy={isFetching} />
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card
                key={i}
                className="border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-5 shadow-[0_12px_32px_-20px_rgba(0,0,0,0.5)]"
              >
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="mt-4 h-8 w-16" />
              </Card>
            ))}
          </div>
          <ListSkeleton rows={4} />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={t("dashboard.activeMatters")}
              value={d.totalActiveCases}
              icon={<Briefcase className="size-4" />}
            />
            <KpiCard
              label={t("dashboard.tasksDueToday")}
              value={d.tasksDueToday}
              icon={<CheckSquare className="size-4" />}
            />
            <KpiCard
              label={t("dashboard.overdueTasks")}
              value={d.tasksOverdue}
              icon={<AlertTriangle className="size-4" />}
              alert={d.tasksOverdue > 0}
            />
            <KpiCard
              label={t("dashboard.pendingApprovals")}
              value={d.pendingApprovals}
              icon={<ClipboardCheck className="size-4" />}
            />
          </div>

          <Panel>
            <PanelHeader
              title={t("dashboard.firmWideCalendar")}
              icon={<Layers className="size-4" />}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              {t("dashboard.firmWideCalendarDesc")}
            </p>
            <Button asChild variant="outline" className="mt-5">
              <Link to="/calendar">{t("dashboard.openCalendar")}</Link>
            </Button>
          </Panel>
        </>
      )}
    </DashboardShell>
  );
}

function OperationsDashboard() {
  const { t } = useLocale();
  const fetchDashboard = useServerFn(getOperationsDashboard);
  const [memberSheet, setMemberSheet] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [caseSheet, setCaseSheet] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["ops-dashboard"],
    queryFn: () => fetchDashboard(),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const d = data ?? {
    totalActiveCases: 0,
    casesByStage: [],
    tasksDueToday: 0,
    tasksOverdue: 0,
    pendingApprovals: 0,
    healthCounts: { on_track: 0, at_risk: 0, overdue: 0 },
    attention: [],
    teamWorkload: [],
    casesByType: [],
  };

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {t("dashboard.commandCentre")}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {t("dashboard.opsDashboard")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("dashboard.firmWideSnapshot")}
          </p>
        </div>
        <RefreshButton onClick={() => refetch()} busy={isFetching} />
      </div>

      {/* KPI strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          label={t("dashboard.activeMatters")}
          value={d.totalActiveCases}
          icon={<Briefcase className="size-4" />}
        />
        <KpiCard
          label={t("dashboard.onTrack")}
          value={d.healthCounts.on_track}
          icon={<StatusDot status="ontrack" label="" />}
        />
        <KpiCard
          label={t("dashboard.atRisk")}
          value={d.healthCounts.at_risk}
          icon={<StatusDot status="atrisk" label="" />}
          alert={d.healthCounts.at_risk > 0}
        />
        <KpiCard
          label={t("dashboard.overdue")}
          value={d.healthCounts.overdue}
          icon={<AlertTriangle className="size-4" />}
          alert={d.healthCounts.overdue > 0}
        />
        <KpiCard
          label={t("dashboard.pendingApprovals")}
          value={d.pendingApprovals}
          icon={<ClipboardCheck className="size-4" />}
          alert={d.pendingApprovals > 0}
          linkTo="/approvals"
          className="col-span-2 lg:col-span-1"
        />
      </section>

      {/* Task focus */}
      <section className="grid gap-3 sm:grid-cols-2">
        <TaskStrip
          label={t("dashboard.tasksDueTodayShort")}
          value={d.tasksDueToday}
          icon={<CheckSquare className="size-4" />}
          linkTo="/tasks"
        />
        <TaskStrip
          label={t("dashboard.overdueTasksShort")}
          value={d.tasksOverdue}
          icon={<AlertTriangle className="size-4" />}
          linkTo="/tasks"
          alert={d.tasksOverdue > 0}
        />
      </section>

      {/* Pipeline + types */}
      <section className="grid gap-3 lg:grid-cols-12">
        <Panel className="lg:col-span-8">
          <PanelHeader
            title={t("dashboard.mattersByStage")}
            icon={<Layers className="size-4" />}
          />
          {isLoading ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-[85%]" />
              <Skeleton className="h-3 w-[70%]" />
            </div>
          ) : d.casesByStage.length === 0 ? (
            <EmptyState>{t("dashboard.noActiveStages")}</EmptyState>
          ) : (
            <div className="mt-5 space-y-4">
              {d.casesByStage.map((s) => {
                const pct = d.totalActiveCases
                  ? Math.round((s.count / d.totalActiveCases) * 100)
                  : 0;
                return (
                  <div key={s.stage} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-medium text-foreground">
                        {localizedDashboardLabel(s.stage, DASHBOARD_STAGE_KEYS, t)}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {s.count} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-white/55 to-white/25 transition-all duration-700 rtl:bg-gradient-to-l"
                        style={{ width: `${Math.max(pct, 2)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader
            title={t("dashboard.byMatterType")}
            icon={<TrendingUp className="size-4" />}
          />
          {isLoading ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-3 w-[70%]" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-[55%]" />
            </div>
          ) : d.casesByType.length === 0 ? (
            <EmptyState>{t("dashboard.noData")}</EmptyState>
          ) : (
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {d.casesByType.slice(0, 8).map((row) => (
                <li
                  key={row.type}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="truncate text-sm text-foreground/90">
                    {localizedDashboardLabel(row.type, DASHBOARD_TYPE_KEYS, t)}
                  </span>
                  <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {row.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>

      {/* Attention + workload — stack until wide enough (accounts for sidebar) */}
      <section className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader
            title={t("dashboard.needsAttention")}
            icon={<ShieldAlert className="size-4 text-priority-high/90" />}
            trailing={
              d.attention.length > 0 ? (
                <span className="rounded-full bg-priority-high/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-priority-high">
                  {d.attention.length}
                </span>
              ) : null
            }
          />

          {isLoading ? (
            <div className="mt-4 space-y-3">
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ) : d.attention.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-8 text-center">
              <StatusDot status="ontrack" label="" />
              <p className="mt-3 text-sm text-muted-foreground">
                {t("dashboard.allOnTrack")}
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {d.attention.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setCaseSheet({ id: c.id, title: c.title })
                    }
                    className="flex w-full flex-col gap-2 py-3 text-start transition-colors hover:text-foreground sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-foreground [overflow-wrap:anywhere] sm:line-clamp-2">
                        {c.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {c.case_ref && (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {c.case_ref}
                          </span>
                        )}
                        {c.active_stage && (
                          <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                            <Layers className="size-3 shrink-0" />
                            <span className="break-words [overflow-wrap:anywhere]">
                              {c.active_stage}
                            </span>
                          </span>
                        )}
                        {c.responsible_member && (
                          <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                            <User className="size-3 shrink-0" />
                            <span className="break-words [overflow-wrap:anywhere]">
                              {c.responsible_member}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-2 sm:mt-0.5 sm:justify-end">
                      <StatusDot
                        status={
                          HEALTH_MAP[c.health ?? "on_track"] ?? "ontrack"
                        }
                        label={
                          HEALTH_LABEL_KEYS[c.health ?? ""]
                            ? t(HEALTH_LABEL_KEYS[c.health ?? ""])
                            : ""
                        }
                      />
                      <span
                        className="rounded-md p-1 text-muted-foreground"
                        aria-hidden
                      >
                        <ChevronRight className="size-4 rtl:rotate-180" />
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="min-w-0 overflow-hidden">
          <PanelHeader
            title={t("dashboard.teamWorkload")}
            icon={<User className="size-4" />}
          />

          {isLoading ? (
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-9 w-full rounded-lg" />
              <Skeleton className="h-9 w-full rounded-lg" />
            </div>
          ) : d.teamWorkload.length === 0 ? (
            <EmptyState>{t("dashboard.noTeamMembers")}</EmptyState>
          ) : (
            <div className="mt-4 w-full min-w-0">
              {/* Mobile — full-width stacked cards */}
              <ul className="flex w-full min-w-0 flex-col gap-2 md:hidden">
                {d.teamWorkload.map((m) => (
                  <li key={m.id} className="w-full min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setMemberSheet({ id: m.id, name: m.name })
                      }
                      className={cn(
                        "box-border flex w-full min-w-0 max-w-full flex-col items-stretch gap-2.5 rounded-xl border px-3 py-3 text-start text-sm transition-all hover:border-white/15 hover:bg-white/[0.03]",
                        heatClass(m.open_tasks, m.overdue_tasks),
                      )}
                    >
                      <span className="block w-full truncate font-medium">
                        {m.name}
                      </span>
                      <div className="grid w-full min-w-0 grid-cols-3 gap-2">
                        <div className="min-w-0 rounded-lg bg-black/25 px-1.5 py-2 text-center">
                          <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                            {t("dashboard.matters")}
                          </span>
                          <span className="mt-0.5 block text-xs tabular-nums">
                            {m.active_cases}
                          </span>
                        </div>
                        <div className="min-w-0 rounded-lg bg-black/25 px-1.5 py-2 text-center">
                          <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                            {t("dashboard.tasks")}
                          </span>
                          <span className="mt-0.5 block text-xs tabular-nums">
                            {m.open_tasks}
                          </span>
                        </div>
                        <div className="min-w-0 rounded-lg bg-black/25 px-1.5 py-2 text-center">
                          <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                            {t("dashboard.overdue")}
                          </span>
                          <span
                            className={cn(
                              "mt-0.5 block text-xs font-semibold tabular-nums",
                              m.overdue_tasks > 0 && "text-priority-high",
                            )}
                          >
                            {m.overdue_tasks > 0 ? m.overdue_tasks : "—"}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              {/* Desktop / tablet — table rows */}
              <div className="hidden w-full min-w-0 space-y-1.5 md:block">
                <div className="grid w-full grid-cols-[minmax(0,1fr)_3.5rem_3.25rem_3.75rem] gap-2 px-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <span>{t("dashboard.member")}</span>
                  <span className="text-end">{t("dashboard.matters")}</span>
                  <span className="text-end">{t("dashboard.tasks")}</span>
                  <span className="text-end">{t("dashboard.overdue")}</span>
                </div>
                {d.teamWorkload.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      setMemberSheet({ id: m.id, name: m.name })
                    }
                    className={cn(
                      "grid w-full min-w-0 cursor-pointer grid-cols-[minmax(0,1fr)_3.5rem_3.25rem_3.75rem] items-center gap-2 rounded-xl border px-2.5 py-2.5 text-start text-sm transition-all hover:border-white/15 hover:bg-white/[0.03]",
                      heatClass(m.open_tasks, m.overdue_tasks),
                    )}
                  >
                    <span className="truncate font-medium">{m.name}</span>
                    <span className="text-end text-xs tabular-nums">
                      {m.active_cases}
                    </span>
                    <span className="text-end text-xs tabular-nums">
                      {m.open_tasks}
                    </span>
                    <span
                      className={cn(
                        "text-end text-xs font-semibold tabular-nums",
                        m.overdue_tasks > 0 && "text-priority-high",
                      )}
                    >
                      {m.overdue_tasks > 0 ? m.overdue_tasks : "—"}
                    </span>
                  </button>
                ))}
              </div>

              <p className="px-1 pt-3 text-[10px] leading-relaxed text-muted-foreground">
                {t("dashboard.workloadHint")}
              </p>
            </div>
          )}
        </Panel>
      </section>

      <MemberDrillDownSheet
        memberId={memberSheet?.id ?? null}
        memberName={memberSheet?.name ?? ""}
        onClose={() => setMemberSheet(null)}
      />
      <CaseDrillDownSheet
        caseId={caseSheet?.id ?? null}
        caseTitle={caseSheet?.title ?? ""}
        onClose={() => setCaseSheet(null)}
      />
    </DashboardShell>
  );
}

function RefreshButton({
  onClick,
  busy,
}: {
  onClick: () => void;
  busy: boolean;
}) {
  const { t } = useLocale();
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      disabled={busy}
      className="gap-2 border border-white/[0.08] bg-white/[0.03] text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
    >
      <RefreshCw className={cn("size-3.5", busy && "animate-spin")} />
      {t("dashboard.refresh")}
    </Button>
  );
}

function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "dashboard-panel min-w-0 border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-4 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)] backdrop-blur-sm sm:p-6",
        className,
      )}
    >
      {children}
    </Card>
  );
}

function PanelHeader({
  title,
  icon,
  trailing,
}: {
  title: string;
  icon: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-7 items-center justify-center rounded-lg bg-white/[0.05] text-muted-foreground">
        {icon}
      </span>
      <h2 className="text-sm font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      {trailing ? <div className="ms-auto">{trailing}</div> : null}
    </div>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="mt-6 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function KpiCard({
  label,
  value,
  icon,
  alert,
  linkTo,
  className,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  alert?: boolean;
  linkTo?: string;
  className?: string;
}) {
  const inner = (
    <Card
      className={cn(
        "group relative overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-4 shadow-[0_12px_32px_-20px_rgba(0,0,0,0.5)] transition-all duration-300 hover:border-white/15 hover:bg-[rgba(22,22,25,0.85)] sm:p-5",
        alert && value > 0 && "border-priority-high/25",
        className,
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-lg bg-white/[0.05] text-muted-foreground",
            alert && value > 0 && "text-priority-high",
          )}
        >
          {icon}
        </span>
      </div>
      <p
        className={cn(
          "mt-4 text-3xl font-semibold tracking-tight tabular-nums sm:text-[2rem]",
          alert && value > 0 ? "text-priority-high" : "text-foreground",
        )}
      >
        {value}
      </p>
    </Card>
  );

  if (linkTo) {
    return (
      <Link to={linkTo} className="block">
        {inner}
      </Link>
    );
  }
  return inner;
}

function TaskStrip({
  label,
  value,
  icon,
  linkTo,
  alert,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  linkTo: string;
  alert?: boolean;
}) {
  return (
    <Link to={linkTo} className="block">
      <Card
        className={cn(
          "flex items-center gap-4 border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-4 transition-all duration-300 hover:border-white/15 hover:bg-[rgba(22,22,25,0.85)] sm:p-5",
          alert && value > 0 && "border-priority-high/30",
        )}
      >
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-muted-foreground",
            alert && value > 0 && "text-priority-high",
          )}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">
            {label}
          </p>
          <p
            className={cn(
              "mt-1 text-2xl font-semibold tabular-nums tracking-tight",
              alert && value > 0 ? "text-priority-high" : "text-foreground",
            )}
          >
            {value}
          </p>
        </div>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground/70 rtl:rotate-180" />
      </Card>
    </Link>
  );
}
