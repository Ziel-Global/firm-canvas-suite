import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  FileText,
  Table as TableIcon,
  RefreshCw,
  Activity,
  Users,
  Receipt,
} from "lucide-react";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import {
  getTeamProductivityData,
  getWorkloadDistributionData,
  getApprovalQueueReportData,
  getClientFollowUpReportData,
  getArAgingReportData,
  getBillingHistoryReportData,
  getMatterBalanceReportData,
  getRevenueReportData,
} from "@/lib/reports.functions";
import { exportReport } from "@/lib/report-export";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { PremiumLoader } from "@/components/premium-loader";
import { TableSkeleton } from "@/components/loading-skeletons";
import { toast } from "sonner";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";

// ─── Data Layer ─────────────────────────────────────────────────────────────

interface ReportRow {
  case_id: string;
  case_ref: string;
  title: string;
  health: string;
  stageName: string;
  assignedMember: string;
  nextDeadline: string | null;
  daysSinceActivity: number;
  isStalled: boolean;
}

export const getReportData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReportRow[]> => {
    const { data: cases, error } = await context.supabase
      .from("cases")
      .select(`
        id, case_ref, title, health, status,
        case_stages ( name, deadline, status, assignee_id, profiles ( full_name ) ),
        tasks ( due_date, status )
      `)
      .in("status", ["active", "intake"]);

    if (error) throw new Error(error.message);

    const activeCases = cases ?? [];
    const caseIds = activeCases.map(c => c.id);

    // Fetch latest activity from audit_log
    const { data: audits } = await context.supabase
      .from("audit_log")
      .select("target_id, created_at")
      .in("target_id", caseIds)
      .order("created_at", { ascending: false });

    const now = new Date().getTime();

    return activeCases.map((c) => {
      // Find active stage
      const activeStage = (c.case_stages as any[] | null)?.find(s => s.status === "active");
      const stageName = activeStage?.name ?? "No active stage";
      const assignedMember = activeStage?.profiles?.full_name ?? "Unassigned";

      // Next deadline
      let nextDeadline: string | null = activeStage?.deadline ?? null;
      const openTasks = (c.tasks as any[] | null)?.filter(t => t.status !== "done" && t.due_date) ?? [];
      for (const t of openTasks) {
        if (!nextDeadline || t.due_date < nextDeadline) {
          nextDeadline = t.due_date;
        }
      }

      // Days since activity
      const latestAudit = audits?.find(a => a.target_id === c.id);
      let daysSinceActivity = 0;
      if (latestAudit) {
        const diffMs = now - new Date(latestAudit.created_at).getTime();
        daysSinceActivity = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      } else {
        daysSinceActivity = -1; // Unknown
      }

      const isStalled = daysSinceActivity > 14;

      return {
        case_id: c.id,
        case_ref: c.case_ref ?? "N/A",
        title: c.title,
        health: c.health ?? "on_track",
        stageName,
        assignedMember,
        nextDeadline,
        daysSinceActivity,
        isStalled,
      };
    });
  });

// ─── Route ──────────────────────────────────────────────────────────────────

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Verdio" },
      {
        name: "description",
        content: "Firm operations reports and exports.",
      },
    ],
  }),
  component: ReportsPage,
});

const PANEL =
  "overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-0 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)]";
const TH =
  "px-4 py-3 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground";
const TD = "px-4 py-3 text-sm";
const ROW = "border-b border-white/[0.06] last:border-b-0 transition-colors hover:bg-white/[0.03]";
const ROLE_KEYS: Record<string, TranslationKey> = {
  super_admin: "role.super_admin",
  admin: "role.admin",
  senior_lawyer: "role.senior_lawyer",
  junior_lawyer: "role.junior_lawyer",
  support: "role.support",
};

function PanelHeader({
  title,
  meta,
}: {
  title: string;
  meta: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-5">
      <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </span>
      <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-foreground/80">
        {meta}
      </span>
    </div>
  );
}

function money(n: number | null | undefined, locale: string) {
  return (n ?? 0).toLocaleString(locale, { style: "currency", currency: "USD" });
}

function healthBadge(health: string, stalled: boolean, t: (key: TranslationKey) => string) {
  const key = health === "overdue" ? "health.overdue" : health === "at_risk" ? "health.at_risk" : "health.on_track";
  const label = `${t(key)}${stalled ? ` · ${t("reports.stalled")}` : ""}`;
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap",
        health === "overdue"
          ? "bg-priority-high/15 text-priority-high"
          : health === "at_risk"
            ? "bg-amber-500/15 text-amber-200/90"
            : "bg-white/[0.1] text-foreground",
      )}
    >
      {label}
    </span>
  );
}

function ReportsPage() {
  const { t, locale } = useLocale();
  const tag = localeTag[locale];
  const { role } = useAuth();
  const fetchReport = useServerFn(getReportData);
  const fetchProductivity = useServerFn(getTeamProductivityData);
  const fetchWorkload = useServerFn(getWorkloadDistributionData);
  const fetchApprovalQueue = useServerFn(getApprovalQueueReportData);
  const fetchClientFollowUp = useServerFn(getClientFollowUpReportData);
  const fetchArAging = useServerFn(getArAgingReportData);
  const fetchBillingHistory = useServerFn(getBillingHistoryReportData);
  const fetchMatterBalance = useServerFn(getMatterBalanceReportData);
  const fetchRevenue = useServerFn(getRevenueReportData);
  
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
  const [activeTab, setActiveTab] = useState("cases");
  const [timeRange, setTimeRange] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [billingView, setBillingView] = useState<"aging" | "history" | "balance" | "revenue">("aging");

  const { data: casesData, isLoading: loadingCases, isFetching: fetchingCases, refetch: refetchCases } = useQuery({
    queryKey: ["reports-data", "cases"],
    queryFn: () => fetchReport(),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const { data: prodData, isLoading: loadingProd, isFetching: fetchingProd, refetch: refetchProd } = useQuery({
    queryKey: ["reports-data", "productivity", timeRange],
    queryFn: () => fetchProductivity({ data: { timeRange } }),
    enabled: role === "super_admin" && activeTab === "productivity",
    staleTime: 30_000,
  });

  const { data: workloadData, isLoading: loadingWorkload, isFetching: fetchingWorkload, refetch: refetchWorkload } = useQuery({
    queryKey: ["reports-data", "workload"],
    queryFn: () => fetchWorkload(),
    enabled: (role === "super_admin" || role === "admin") && activeTab === "workload",
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const { data: queueData, isLoading: loadingQueue, isFetching: fetchingQueue, refetch: refetchQueue } = useQuery({
    queryKey: ["reports-data", "approval-queue"],
    queryFn: () => fetchApprovalQueue(),
    enabled: role === "super_admin" && activeTab === "queue",
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const { data: followupData, isLoading: loadingFollowup, isFetching: fetchingFollowup, refetch: refetchFollowup } = useQuery({
    queryKey: ["reports-data", "client-followup"],
    queryFn: () => fetchClientFollowUp(),
    enabled: (role === "super_admin" || role === "admin") && activeTab === "followup",
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const isBillingAdmin = role === "super_admin" || role === "admin";

  const { data: agingData, isLoading: loadingAging, isFetching: fetchingAging, refetch: refetchAging } = useQuery({
    queryKey: ["reports-data", "ar-aging"],
    queryFn: () => fetchArAging(),
    enabled: isBillingAdmin && activeTab === "billing" && billingView === "aging",
    staleTime: 30_000,
  });

  const { data: historyData, isLoading: loadingHistory, isFetching: fetchingHistory, refetch: refetchHistory } = useQuery({
    queryKey: ["reports-data", "billing-history"],
    queryFn: () => fetchBillingHistory({ data: {} }),
    enabled: isBillingAdmin && activeTab === "billing" && billingView === "history",
    staleTime: 30_000,
  });

  const { data: balanceData, isLoading: loadingBalance, isFetching: fetchingBalance, refetch: refetchBalance } = useQuery({
    queryKey: ["reports-data", "matter-balance"],
    queryFn: () => fetchMatterBalance(),
    enabled: isBillingAdmin && activeTab === "billing" && billingView === "balance",
    staleTime: 30_000,
  });

  const { data: revenueData, isLoading: loadingRevenue, isFetching: fetchingRevenue, refetch: refetchRevenue } = useQuery({
    queryKey: ["reports-data", "revenue"],
    queryFn: () => fetchRevenue({ data: {} }),
    enabled: isBillingAdmin && activeTab === "billing" && billingView === "revenue",
    staleTime: 30_000,
  });

  const handleExport = async (format: "pdf" | "excel") => {
    let reportData: unknown[] | undefined = casesData;
    let title = "Active_Matters_Status_Report";

    if (activeTab === "productivity") {
      reportData = prodData;
      title = `Team_Productivity_${timeRange}`;
    } else if (activeTab === "workload") {
      reportData = workloadData;
      title = "Workload_Distribution_Report";
    } else if (activeTab === "queue") {
      reportData = queueData;
      title = "Approval_Queue_Report";
    } else if (activeTab === "followup") {
      reportData = followupData;
      title = "Client_Follow_Up_Report";
    } else if (activeTab === "billing") {
      if (billingView === "aging") {
        reportData = agingData;
        title = "AR_Aging_Report";
      } else if (billingView === "history") {
        reportData = historyData;
        title = "Billing_History_Report";
      } else if (billingView === "balance") {
        reportData = balanceData;
        title = "Matter_Balance_Report";
      } else {
        reportData = revenueData?.byTimekeeper;
        title = "Revenue_Report";
      }
    }

    if (!reportData) {
      toast.error(t("reports.toast.noData"));
      return;
    }

    setExporting(format);
    try {
      await exportReport(format, title, reportData);
      toast.success(
        format === "excel" ? t("reports.toast.csvDownloaded") : t("reports.toast.pdfDownloaded"),
      );
    } catch (err: unknown) {
      console.error("Export failed:", err);
      toast.error(
        err instanceof Error ? err.message : t("reports.toast.exportFailed"),
      );
    } finally {
      setExporting(null);
    }
  };

  const isSyncing =
    fetchingCases ||
    fetchingProd ||
    fetchingWorkload ||
    fetchingQueue ||
    fetchingFollowup ||
    fetchingAging ||
    fetchingHistory ||
    fetchingBalance ||
    fetchingRevenue;

  const canExport = Boolean(
    casesData ||
      prodData ||
      workloadData ||
      queueData ||
      followupData ||
      agingData ||
      historyData ||
      balanceData ||
      revenueData,
  );

  return (
    <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              {t("nav.group.firm")}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
              {t("reports.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("reports.subtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (activeTab === "productivity") refetchProd();
                else if (activeTab === "workload") refetchWorkload();
                else if (activeTab === "queue") refetchQueue();
                else if (activeTab === "followup") refetchFollowup();
                else if (activeTab === "billing") {
                  if (billingView === "aging") refetchAging();
                  else if (billingView === "history") refetchHistory();
                  else if (billingView === "balance") refetchBalance();
                  else refetchRevenue();
                } else refetchCases();
              }}
              disabled={isSyncing}
              className="h-9 border border-white/[0.08] bg-white/[0.03] px-3 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
            >
              <RefreshCw
                className={cn("me-2 size-4", isSyncing && "animate-spin")}
              />
              {t("reports.sync")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleExport("excel")}
              disabled={!canExport || !!exporting}
              className="h-9 border border-white/[0.08] bg-white/[0.03] px-3 text-foreground hover:bg-white/[0.06]"
            >
              {exporting === "excel" ? (
                <PremiumLoader size="sm" className="me-2" />
              ) : (
                <TableIcon className="me-2 size-4" />
              )}
              {t("reports.exportCsv")}
            </Button>
            <Button
              size="sm"
              onClick={() => handleExport("pdf")}
              disabled={!canExport || !!exporting}
              className="h-9 gap-1.5 border-0 bg-gradient-to-b from-[#F8F8F8] to-[#CFCFCF] px-3 text-[#1a1c20] shadow-[0_8px_20px_rgba(0,0,0,0.22)] hover:from-white hover:to-[#d8d8d8]"
            >
              {exporting === "pdf" ? (
                <PremiumLoader size="sm" className="me-2" />
              ) : (
                <FileText className="me-2 size-4" />
              )}
              {t("reports.exportPdf")}
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <Card className="border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-1.5 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)]">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
              <TabsTrigger
                value="cases"
                className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-white/[0.1] data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                <Activity className="size-3.5" />
                {t("reports.tab.cases")}
              </TabsTrigger>
              {(role === "super_admin" || role === "admin") && (
                <TabsTrigger
                  value="workload"
                  className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-white/[0.1] data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <TableIcon className="size-3.5" />
                  {t("reports.tab.workload")}
                </TabsTrigger>
              )}
              {(role === "super_admin" || role === "admin") && (
                <TabsTrigger
                  value="followup"
                  className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-white/[0.1] data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <Users className="size-3.5" />
                  {t("reports.tab.followup")}
                </TabsTrigger>
              )}
              {role === "super_admin" && (
                <TabsTrigger
                  value="productivity"
                  className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-white/[0.1] data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <Activity className="size-3.5" />
                  {t("reports.tab.productivity")}
                </TabsTrigger>
              )}
              {role === "super_admin" && (
                <TabsTrigger
                  value="queue"
                  className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-white/[0.1] data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <FileText className="size-3.5" />
                  {t("reports.tab.queue")}
                </TabsTrigger>
              )}
              {isBillingAdmin && (
                <TabsTrigger
                  value="billing"
                  className="gap-1.5 rounded-lg px-3 py-2 text-xs data-[state=active]:bg-white/[0.1] data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                >
                  <Receipt className="size-3.5" />
                  {t("reports.tab.billing")}
                </TabsTrigger>
              )}
            </TabsList>
          </Card>

          <TabsContent value="cases" className="mt-4">
            <Card className={PANEL}>
              <PanelHeader
                title={t("reports.tab.cases")}
                meta={
                  casesData
                    ? t("reports.count.activeMatters", { count: casesData.length })
                    : t("reports.loading")
                }
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th className={TH}>{t("reports.columns.ref")}</th>
                      <th className={TH}>{t("reports.columns.matterTitle")}</th>
                      <th className={TH}>{t("reports.columns.currentStage")}</th>
                      <th className={TH}>{t("reports.columns.assigned")}</th>
                      <th className={TH}>{t("reports.columns.nextDeadline")}</th>
                      <th className={cn(TH, "text-end")}>{t("reports.columns.lastActivity")}</th>
                      <th className={cn(TH, "text-end")}>{t("reports.columns.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loadingCases ? (
                      <tr>
                        <td colSpan={7} className="p-0">
                          <TableSkeleton
                            rows={6}
                            cols={7}
                            className="rounded-none border-0 shadow-none"
                          />
                        </td>
                      </tr>
                    ) : !casesData || casesData.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-12 text-center text-sm text-muted-foreground"
                        >
                          {t("reports.empty.noActiveMatters")}
                        </td>
                      </tr>
                    ) : (
                      casesData.map((row) => (
                        <tr
                          key={row.case_id}
                          className={cn(
                            ROW,
                            row.isStalled && "bg-amber-500/[0.04]",
                            row.health === "overdue" &&
                              "bg-priority-high/[0.04]",
                          )}
                        >
                          <td
                            className={cn(
                              TD,
                              "whitespace-nowrap text-xs tabular-nums text-muted-foreground",
                            )}
                          >
                            {row.case_ref}
                          </td>
                          <td
                            className={cn(
                              TD,
                              "max-w-[220px] truncate font-medium tracking-tight text-foreground",
                            )}
                          >
                            {row.title}
                          </td>
                          <td className={cn(TD, "text-xs text-muted-foreground")}>
                            {row.stageName.toLowerCase() === "no active stage" ? t("dashboard.stage.noActiveStage") : row.stageName}
                          </td>
                          <td className={cn(TD, "text-xs text-muted-foreground")}>
                            {row.assignedMember === "Unassigned" ? t("tasks.unassigned") : row.assignedMember}
                          </td>
                          <td
                            className={cn(
                              TD,
                              "text-xs tabular-nums text-muted-foreground",
                            )}
                          >
                            {row.nextDeadline
                              ? new Date(row.nextDeadline).toLocaleDateString(tag)
                              : "—"}
                          </td>
                          <td className={cn(TD, "text-end tabular-nums")}>
                            {row.daysSinceActivity === -1 ? (
                              "—"
                            ) : (
                              <span
                                className={
                                  row.isStalled
                                    ? "font-semibold text-amber-200/90"
                                    : "text-muted-foreground"
                                }
                              >
                                {row.daysSinceActivity === 0
                                  ? t("reports.today")
                                  : t("reports.daysAgo", { count: row.daysSinceActivity })}
                              </span>
                            )}
                          </td>
                          <td className={cn(TD, "text-end")}>
                            {healthBadge(row.health, row.isStalled, t)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>

          {role === "super_admin" && (
            <TabsContent value="productivity" className="mt-4 space-y-4">
              <div className="flex justify-end">
                <div className="inline-flex rounded-xl border border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-1">
                  {(["daily", "weekly", "monthly"] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() => setTimeRange(tr)}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                        timeRange === tr
                          ? "bg-white/[0.1] text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {t(`reports.time.${tr}`)}
                    </button>
                  ))}
                </div>
              </div>

              <Card className={PANEL}>
                <PanelHeader
                  title={t("reports.productivity.title", { range: t(`reports.time.${timeRange}`) })}
                  meta={
                    prodData ? t("reports.count.members", { count: prodData.length }) : t("reports.loading")
                  }
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={TH}>{t("reports.columns.member")}</th>
                        <th className={TH}>{t("reports.columns.role")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.completed")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.avgTimeHours")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.overdue")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.active")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.docsSubmitted")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.approved")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.revisions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingProd ? (
                        <tr>
                          <td colSpan={9} className="p-0">
                            <TableSkeleton
                              rows={5}
                              cols={9}
                              className="rounded-none border-0 shadow-none"
                            />
                          </td>
                        </tr>
                      ) : !prodData || prodData.length === 0 ? (
                        <tr>
                          <td
                            colSpan={9}
                            className="px-4 py-12 text-center text-sm text-muted-foreground"
                          >
                            {t("reports.empty.noTeamData")}
                          </td>
                        </tr>
                      ) : (
                        prodData.map((row) => (
                          <tr key={row.id} className={ROW}>
                            <td
                              className={cn(
                                TD,
                                "whitespace-nowrap font-medium tracking-tight text-foreground",
                              )}
                            >
                              {row.name}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-xs capitalize text-muted-foreground",
                              )}
                            >
                              {ROLE_KEYS[row.role] ? t(ROLE_KEYS[row.role]) : row.role}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums font-semibold",
                              )}
                            >
                              {row.tasksCompleted}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.avgTaskTimeHrs}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums font-medium",
                                row.overdueTasks > 0 && "text-priority-high",
                              )}
                            >
                              {row.overdueTasks}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.activeTasks}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.docsSubmitted}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-foreground",
                              )}
                            >
                              {row.docsApproved}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums",
                                row.docsReturned > 0 &&
                                  "font-medium text-amber-200/90",
                              )}
                            >
                              {row.docsReturned}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>
          )}

          {(role === "super_admin" || role === "admin") && (
            <TabsContent value="workload" className="mt-4">
              <Card className={PANEL}>
                <PanelHeader
                  title={t("reports.workload.title")}
                  meta={
                    workloadData
                      ? t("reports.count.members", { count: workloadData.length })
                      : t("reports.loading")
                  }
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={TH}>{t("reports.columns.member")}</th>
                        <th className={TH}>{t("reports.columns.role")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.activeMatters")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.activeTasks")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.estimatedHours")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.bandwidth")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingWorkload ? (
                        <tr>
                          <td colSpan={6} className="p-0">
                            <TableSkeleton
                              rows={5}
                              cols={6}
                              className="rounded-none border-0 shadow-none"
                            />
                          </td>
                        </tr>
                      ) : !workloadData || workloadData.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-12 text-center text-sm text-muted-foreground"
                          >
                            {t("reports.empty.noTeamData")}
                          </td>
                        </tr>
                      ) : (
                        workloadData.map((row) => (
                          <tr key={row.id} className={ROW}>
                            <td
                              className={cn(
                                TD,
                                "whitespace-nowrap font-medium tracking-tight text-foreground",
                              )}
                            >
                              {row.name}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-xs capitalize text-muted-foreground",
                              )}
                            >
                              {ROLE_KEYS[row.role] ? t(ROLE_KEYS[row.role]) : row.role}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.activeCases}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.activeTasks}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-right tabular-nums text-muted-foreground",
                              )}
                            >
                                {t("reports.hours", { count: row.estHoursRemaining })}
                            </td>
                            <td className={cn(TD, "text-right")}>
                              <span
                                className={cn(
                                  "inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap",
                                  row.bandwidth === "Available"
                                    ? "bg-white/[0.1] text-foreground"
                                    : row.bandwidth === "Moderate"
                                      ? "bg-white/[0.06] text-foreground/80"
                                      : row.bandwidth === "High Load"
                                        ? "bg-amber-500/15 text-amber-200/90"
                                        : "bg-priority-high/15 text-priority-high",
                                )}
                              >
                                {t(
                                  row.bandwidth === "Available"
                                    ? "reports.bandwidth.available"
                                    : row.bandwidth === "Moderate"
                                      ? "reports.bandwidth.moderate"
                                      : row.bandwidth === "High Load"
                                        ? "reports.bandwidth.highLoad"
                                        : "reports.bandwidth.overloaded",
                                )}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>
          )}

          {role === "super_admin" && (
            <TabsContent value="queue" className="mt-4">
              <Card className={PANEL}>
                <PanelHeader
                  title={t("reports.queue.title")}
                  meta={
                    queueData
                      ? t("reports.count.pending", { count: queueData.length })
                      : t("reports.loading")
                  }
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={TH}>{t("reports.columns.document")}</th>
                        <th className={TH}>{t("reports.columns.matterRef")}</th>
                        <th className={TH}>{t("reports.columns.matterTitle")}</th>
                        <th className={TH}>{t("reports.columns.submittedBy")}</th>
                        <th className={TH}>{t("reports.columns.submittedAt")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.waitDays")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingQueue ? (
                        <tr>
                          <td colSpan={6} className="p-0">
                            <TableSkeleton
                              rows={4}
                              cols={6}
                              className="rounded-none border-0 shadow-none"
                            />
                          </td>
                        </tr>
                      ) : !queueData || queueData.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-4 py-12 text-center text-sm text-muted-foreground"
                          >
                            {t("reports.empty.noPendingApprovals")}
                          </td>
                        </tr>
                      ) : (
                        queueData.map((row) => (
                          <tr key={row.id} className={ROW}>
                            <td
                              className={cn(
                                TD,
                                "whitespace-nowrap font-medium tracking-tight text-foreground",
                              )}
                            >
                              {row.documentName}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-xs tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.caseRef}
                            </td>
                            <td className={cn(TD, "text-xs text-muted-foreground")}>
                              {row.caseTitle}
                            </td>
                            <td className={cn(TD, "text-xs text-muted-foreground")}>
                              {row.submittedBy}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-xs tabular-nums text-muted-foreground",
                              )}
                            >
                              {new Date(row.submittedAt).toLocaleDateString(tag)}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-end tabular-nums font-medium",
                                row.waitedDays > 2
                                  ? "text-priority-high"
                                  : "text-foreground",
                              )}
                            >
                              {row.waitedDays}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>
          )}

          {(role === "super_admin" || role === "admin") && (
            <TabsContent value="followup" className="mt-4">
              <Card className={PANEL}>
                <PanelHeader
                  title={t("reports.followup.title")}
                  meta={
                    followupData
                      ? t("reports.count.clients", { count: followupData.length })
                      : t("reports.loading")
                  }
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-white/[0.06]">
                        <th className={TH}>{t("reports.columns.client")}</th>
                        <th className={TH}>{t("reports.columns.email")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.activeMatters")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.lastCommunication")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.nextHearing")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.billing")}</th>
                        <th className={cn(TH, "text-end")}>{t("reports.columns.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loadingFollowup ? (
                        <tr>
                          <td colSpan={7} className="p-0">
                            <TableSkeleton
                              rows={5}
                              cols={7}
                              className="rounded-none border-0 shadow-none"
                            />
                          </td>
                        </tr>
                      ) : !followupData || followupData.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-4 py-12 text-center text-sm text-muted-foreground"
                          >
                            {t("reports.empty.noActiveClients")}
                          </td>
                        </tr>
                      ) : (
                        followupData.map((row) => (
                          <tr
                            key={row.clientId}
                            className={cn(
                              ROW,
                              row.isOverdue && "bg-amber-500/[0.04]",
                            )}
                          >
                            <td
                              className={cn(
                                TD,
                                "whitespace-nowrap font-medium tracking-tight text-foreground",
                              )}
                            >
                              {row.clientName}
                            </td>
                            <td className={cn(TD, "text-xs text-muted-foreground")}>
                              {row.email}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-end tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.activeCases}
                            </td>
                            <td className={cn(TD, "text-end tabular-nums")}>
                              {row.lastCommunicationDate ? (
                                <span
                                  className={
                                    row.isOverdue
                                      ? "font-semibold text-amber-200/90"
                                      : "text-muted-foreground"
                                  }
                                >
                                  {new Date(
                                    row.lastCommunicationDate,
                                  ).toLocaleDateString(tag)}
                                </span>
                              ) : (
                                <span className="font-semibold text-amber-200/90">
                                  —
                                </span>
                              )}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-end tabular-nums text-muted-foreground",
                              )}
                            >
                              {row.upcomingHearingDate
                                ? new Date(
                                    row.upcomingHearingDate,
                                  ).toLocaleDateString(tag)
                                : "—"}
                            </td>
                            <td
                              className={cn(
                                TD,
                                "text-end tabular-nums text-muted-foreground",
                              )}
                            >
                              {money(row.outstandingBilling, tag)}
                            </td>
                            <td className={cn(TD, "text-end")}>
                              <span
                                className={cn(
                                  "inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap",
                                  row.isOverdue
                                    ? "bg-amber-500/15 text-amber-200/90"
                                    : "bg-white/[0.1] text-foreground",
                                )}
                              >
                                {row.isOverdue ? t("reports.status.overdueContact") : t("reports.status.onTrack")}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>
          )}

          {isBillingAdmin && (
            <TabsContent value="billing" className="mt-4 space-y-4">
              <ToggleGroup
                type="single"
                value={billingView}
                onValueChange={(v) => v && setBillingView(v as typeof billingView)}
                className="w-fit rounded-xl border border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-1"
              >
                <ToggleGroupItem value="aging" className="text-xs">
                  {t("reports.billingView.aging")}
                </ToggleGroupItem>
                <ToggleGroupItem value="history" className="text-xs">
                  {t("reports.billingView.history")}
                </ToggleGroupItem>
                <ToggleGroupItem value="balance" className="text-xs">
                  {t("reports.billingView.balance")}
                </ToggleGroupItem>
                <ToggleGroupItem value="revenue" className="text-xs">
                  {t("reports.billingView.revenue")}
                </ToggleGroupItem>
              </ToggleGroup>

              {billingView === "aging" ? (
                <Card className={PANEL}>
                  <PanelHeader
                    title={t("reports.aging.title")}
                    meta={agingData ? t("reports.count.unpaidInvoices", { count: agingData.length }) : t("reports.loading")}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-white/[0.06]">
                          <th className={TH}>{t("billing.invoice")}</th>
                          <th className={TH}>{t("billing.column.matter")}</th>
                          <th className={TH}>{t("billing.column.client")}</th>
                          <th className={cn(TH, "text-end")}>{t("billing.column.balance")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.daysOverdue")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.bucket")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingAging ? (
                          <tr>
                            <td colSpan={6} className="p-0">
                              <TableSkeleton rows={5} cols={6} className="rounded-none border-0 shadow-none" />
                            </td>
                          </tr>
                        ) : !agingData || agingData.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                              {t("reports.empty.nothingOutstanding")}
                            </td>
                          </tr>
                        ) : (
                          agingData.map((row) => (
                            <tr key={row.invoiceId} className={ROW}>
                              <td className={cn(TD, "font-mono text-xs")}>{row.invoiceNumber}</td>
                              <td className={cn(TD, "max-w-[200px] truncate")}>{row.caseTitle ?? "—"}</td>
                              <td className={cn(TD, "text-muted-foreground")}>{row.clientName ?? "—"}</td>
                              <td className={cn(TD, "text-end tabular-nums")}>{money(row.balance, tag)}</td>
                              <td className={cn(TD, "text-end tabular-nums text-muted-foreground")}>
                                {row.daysOverdue}
                              </td>
                              <td className={cn(TD, "text-end")}>
                                <span
                                  className={cn(
                                    "inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                                    row.bucket === "90+" || row.bucket === "61-90"
                                      ? "bg-priority-high/15 text-priority-high"
                                      : row.bucket === "31-60"
                                        ? "bg-amber-500/15 text-amber-200/90"
                                        : "bg-white/[0.1] text-foreground",
                                  )}
                                >
                                  {row.bucket}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : billingView === "history" ? (
                <Card className={PANEL}>
                  <PanelHeader
                    title={t("reports.history.title")}
                    meta={historyData ? t("reports.count.invoices", { count: historyData.length }) : t("reports.loading")}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-white/[0.06]">
                          <th className={TH}>{t("billing.invoice")}</th>
                          <th className={TH}>{t("billing.column.matter")}</th>
                          <th className={TH}>{t("billing.column.client")}</th>
                          <th className={TH}>{t("billing.column.status")}</th>
                          <th className={TH}>{t("reports.columns.issued")}</th>
                          <th className={cn(TH, "text-end")}>{t("billing.column.total")}</th>
                          <th className={cn(TH, "text-end")}>{t("billing.paid")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingHistory ? (
                          <tr>
                            <td colSpan={7} className="p-0">
                              <TableSkeleton rows={5} cols={7} className="rounded-none border-0 shadow-none" />
                            </td>
                          </tr>
                        ) : !historyData || historyData.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground">
                              {t("reports.empty.noInvoices")}
                            </td>
                          </tr>
                        ) : (
                          historyData.map((row) => (
                            <tr key={row.invoiceId} className={ROW}>
                              <td className={cn(TD, "font-mono text-xs")}>{row.invoiceNumber}</td>
                              <td className={cn(TD, "max-w-[200px] truncate")}>{row.caseTitle ?? "—"}</td>
                              <td className={cn(TD, "text-muted-foreground")}>{row.clientName ?? "—"}</td>
                              <td className={cn(TD, "text-xs capitalize text-muted-foreground")}>
                                {t(({
                                  draft: "billing.status.draft",
                                  sent: "billing.status.sent",
                                  partially_paid: "billing.status.partiallyPaid",
                                  paid: "billing.status.paid",
                                  overdue: "billing.status.overdue",
                                  void: "billing.status.void",
                                } as Record<string, TranslationKey>)[row.status] ?? "billing.column.status")}
                              </td>
                              <td className={cn(TD, "text-muted-foreground")}>{row.issueDate ? new Date(row.issueDate).toLocaleDateString(tag) : "—"}</td>
                              <td className={cn(TD, "text-end tabular-nums")}>{money(row.total, tag)}</td>
                              <td className={cn(TD, "text-end tabular-nums text-muted-foreground")}>
                                {money(row.amountPaid, tag)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : billingView === "balance" ? (
                <Card className={PANEL}>
                  <PanelHeader
                    title={t("reports.balance.title")}
                    meta={balanceData ? t("reports.count.matters", { count: balanceData.length }) : t("reports.loading")}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-white/[0.06]">
                          <th className={TH}>{t("billing.column.matter")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.billed")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.paid")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.outstanding")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingBalance ? (
                          <tr>
                            <td colSpan={4} className="p-0">
                              <TableSkeleton rows={5} cols={4} className="rounded-none border-0 shadow-none" />
                            </td>
                          </tr>
                        ) : !balanceData || balanceData.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-12 text-center text-sm text-muted-foreground">
                              {t("reports.empty.noBilledMatters")}
                            </td>
                          </tr>
                        ) : (
                          balanceData.map((row) => (
                            <tr key={row.caseId} className={ROW}>
                              <td className={cn(TD, "max-w-[260px] truncate")}>
                                {row.caseRef ? `${row.caseRef} · ` : ""}
                                {row.caseTitle}
                              </td>
                              <td className={cn(TD, "text-end tabular-nums")}>{money(row.totalBilled, tag)}</td>
                              <td className={cn(TD, "text-end tabular-nums text-muted-foreground")}>
                                {money(row.totalPaid, tag)}
                              </td>
                              <td
                                className={cn(
                                  TD,
                                  "text-end tabular-nums",
                                  row.outstanding > 0 ? "text-priority-high" : "text-foreground",
                                )}
                              >
                                {money(row.outstanding, tag)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : (
                <Card className={PANEL}>
                  <PanelHeader
                    title={t("reports.revenue.title")}
                    meta={revenueData ? t("reports.total", { amount: money(revenueData.totalRevenue, tag) }) : t("reports.loading")}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-white/[0.06]">
                          <th className={TH}>{t("reports.columns.timekeeper")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.billedHours")}</th>
                          <th className={cn(TH, "text-end")}>{t("reports.columns.revenue")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingRevenue ? (
                          <tr>
                            <td colSpan={3} className="p-0">
                              <TableSkeleton rows={5} cols={3} className="rounded-none border-0 shadow-none" />
                            </td>
                          </tr>
                        ) : !revenueData || revenueData.byTimekeeper.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="px-4 py-12 text-center text-sm text-muted-foreground">
                              {t("reports.empty.noBilledTime")}
                            </td>
                          </tr>
                        ) : (
                          revenueData.byTimekeeper.map((row) => (
                            <tr key={row.timekeeperId} className={ROW}>
                              <td className={cn(TD, "font-medium text-foreground")}>{row.timekeeperName}</td>
                              <td className={cn(TD, "text-end tabular-nums text-muted-foreground")}>
                                {t("reports.hours", { count: row.billedHours })}
                              </td>
                              <td className={cn(TD, "text-end tabular-nums")}>{money(row.revenue, tag)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </TabsContent>
          )}
        </Tabs>
      </div>
    </main>
  );
}

