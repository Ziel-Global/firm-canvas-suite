import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity as ActivityIcon,
  CalendarClock,
  CheckSquare,
  ClipboardList,
  Plus,
  CalendarDays,
  Pencil,
  Upload,
  UserCheck,
} from "lucide-react";

import { getCaseOverview } from "@/lib/cases.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { StatusDot, type StatusDotProps } from "@/components/ui/status-dot";
import { NewTaskSheet } from "@/components/new-task-sheet";
import { NewEventSheet } from "@/components/new-event-sheet";
import { EditCaseSheet } from "@/components/edit-case-sheet";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";

const HEALTH_MAP: Record<string, StatusDotProps["status"]> = {
  on_track: "ontrack",
  at_risk: "atrisk",
  overdue: "overdue",
};

const STAGE_STATUS_KEYS: Record<string, TranslationKey> = {
  pending: "caseDetail.stageStatus.pending",
  in_progress: "caseDetail.stageStatus.inProgress",
  blocked: "caseDetail.stageStatus.blocked",
  complete: "caseDetail.stageStatus.complete",
};

const STAGE_NAME_KEYS: Record<string, TranslationKey> = {
  "client intake": "dashboard.stage.clientIntake",
  "no active stage": "dashboard.stage.noActiveStage",
  "principal approval": "dashboard.stage.principalApproval",
  "case research": "dashboard.stage.caseResearch",
  "research & compliance check": "dashboard.stage.researchCompliance",
};

function stageLabel(name: string | null, t: (key: TranslationKey) => string) {
  if (!name) return "—";
  return STAGE_NAME_KEYS[name.trim().toLowerCase()]
    ? t(STAGE_NAME_KEYS[name.trim().toLowerCase()])
    : name;
}

const ACTION_BTN =
  "justify-start border border-transparent hover:border-white/[0.08] hover:bg-white/[0.05]";

const ACTIVITY_KEYS: Record<string, TranslationKey> = {
  case_created: "caseDetail.activity.caseCreated",
  case_closed: "caseDetail.activity.caseClosed",
  case_status_changed: "caseDetail.activity.caseStatusChanged",
  case_updated: "caseDetail.activity.caseUpdated",
  stage_created: "caseDetail.activity.stageCreated",
  stage_updated: "caseDetail.activity.stageUpdated",
  stage_status_changed: "caseDetail.activity.stageStatusChanged",
  task_created: "caseDetail.activity.taskCreated",
  task_status_changed: "caseDetail.activity.taskStatusChanged",
  document_created: "caseDetail.activity.documentCreated",
  document_approved: "caseDetail.activity.documentApproved",
  document_lock_changed: "caseDetail.activity.documentLockChanged",
  document_submitted_for_approval: "caseDetail.activity.documentSubmitted",
  client_updated: "caseDetail.activity.clientUpdated",
};

function actionLabel(action: string | null, t: (key: TranslationKey) => string) {
  const key = action ? ACTIVITY_KEYS[action] : undefined;
  if (key) return t(key);
  switch (action) {
    default:
      return action ? action.replace(/_/g, " ") : t("caseDetail.activity.generic");
  }
}

function formatDate(value: string | null, locale: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(value: string, locale: string) {
  return new Date(value).toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function daysUntil(value: string | null): number | null {
  if (!value) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(value);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function CaseOverviewTab({
  caseId,
  role,
  onOpenDocuments,
}: {
  caseId: string;
  role: string | null;
  /** Switch the case detail page to the Documents tab (for uploads). */
  onOpenDocuments?: () => void;
}) {
  const { t, locale } = useLocale();
  const dateLocale = localeTag[locale];
  const fetchOverview = useServerFn(getCaseOverview);
  const { data, isLoading, error } = useQuery({
    queryKey: ["case-overview", caseId],
    queryFn: () => fetchOverview({ data: { id: caseId } }),
  });

  const [taskOpen, setTaskOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading) {
    return (
      <Card className="p-6">
        <p className="text-sm text-muted-foreground">{t("caseDetail.loadingOverview")}</p>
      </Card>
    );
  }
  if (error || !data) {
    return (
      <Card className="p-6">
        <p className="text-sm text-destructive">{t("caseDetail.overviewError")}</p>
      </Card>
    );
  }

  const dd = daysUntil(data.next_deadline);
  const deadlineHint =
    dd == null
      ? t("caseDetail.deadline.none")
      : dd < 0
        ? t("caseDetail.deadline.overdue", { count: Math.abs(dd) })
        : dd === 0
          ? t("caseDetail.deadline.today")
          : t("caseDetail.deadline.inDays", { count: dd });

  const canManage =
    role === "super_admin" ||
    role === "admin" ||
    role === "senior_lawyer" ||
    role === "junior_lawyer";
  const canEditCase = role === "super_admin" || role === "admin";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Current stage + responsible person */}
        <Card className="space-y-3 p-5">
          <div className="flex items-center gap-2">
            <CheckSquare className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">{t("caseDetail.currentStage")}</h3>
          </div>
          <p className="text-lg font-semibold text-foreground">
            {stageLabel(data.current_stage_name ?? "No Active Stage", t)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {data.current_stage_status && (
              <Tag color="purple">
                {STAGE_STATUS_KEYS[data.current_stage_status]
                  ? t(STAGE_STATUS_KEYS[data.current_stage_status])
                  : data.current_stage_status}
              </Tag>
            )}
            {data.total_stages > 0 && (
              <span className="text-xs text-muted-foreground">
                {t("caseDetail.stageNumber", { current: data.completed_stages + 1, total: data.total_stages })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <UserCheck className="size-4" />
            <span>
              {t("caseDetail.responsible")}: {" "}
              <span className="text-foreground">
                {data.current_stage_assignee ?? t("cases.unassigned")}
              </span>
            </span>
          </div>
        </Card>

        {/* Next deadline */}
        <Card className="space-y-3 p-5">
          <div className="flex items-center gap-2">
            <CalendarClock className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">{t("caseDetail.nextDeadline")}</h3>
          </div>
          <p className="text-lg font-semibold text-foreground">
            {formatDate(data.next_deadline, dateLocale)}
          </p>
          <p
            className={
              dd != null && dd < 0
                ? "text-sm font-medium text-destructive"
                : "text-sm text-muted-foreground"
            }
          >
            {deadlineHint}
          </p>
          {data.next_deadline_stage && (
            <p className="text-xs text-muted-foreground">
              {t("caseDetail.forStage", { stage: stageLabel(data.next_deadline_stage, t) })}
            </p>
          )}
        </Card>
      </div>

      {/* Health panel */}
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <ActivityIcon className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">{t("caseDetail.health")}</h3>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {data.health && HEALTH_MAP[data.health] && (
                <StatusDot status={HEALTH_MAP[data.health]} label="" />
              )}
              <span className="text-sm font-semibold text-foreground">
                {data.health ? t((`health.${data.health}`) as TranslationKey) : "—"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{t("caseDetail.overallHealth")}</p>
          </div>
          <Metric
            value={`${data.completed_stages}/${data.total_stages}`}
            label={t("caseDetail.stagesComplete")}
          />
          <Metric value={data.open_tasks} label={t("caseDetail.openTasks")} />
          <Metric
            value={data.overdue_stages}
            label={t("caseDetail.overdueStages")}
            alert={data.overdue_stages > 0}
          />
        </div>
      </Card>

      {/* Recent activity — admins only */}
      {canEditCase ? (
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <ClipboardList className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">{t("caseDetail.recentActivity")}</h3>
          </div>
          {data.activity.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{t("caseDetail.noActivity")}</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {data.activity.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-pill bg-primary" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {actionLabel(a.action, t)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(a.created_at, dateLocale)}
                      {a.actor_name ? ` · ${a.actor_name}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      ) : null}

      {/* Role-appropriate quick actions */}
      {canManage && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-foreground">{t("caseDetail.quickActions")}</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="ghost"
              className={ACTION_BTN}
              onClick={() => setTaskOpen(true)}
            >
              <Plus className="size-4" />
              {t("caseDetail.newTask")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={ACTION_BTN}
              onClick={() => onOpenDocuments?.()}
            >
              <Upload className="size-4" />
              {t("caseDetail.uploadDocument")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={ACTION_BTN}
              onClick={() => setEventOpen(true)}
            >
              <CalendarDays className="size-4" />
              {t("caseDetail.addEvent")}
            </Button>
            {canEditCase ? (
              <Button
                type="button"
                variant="ghost"
                className={ACTION_BTN}
                onClick={() => setEditOpen(true)}
              >
                <Pencil className="size-4" />
                {t("caseDetail.editMatter")}
              </Button>
            ) : null}
          </div>
        </Card>
      )}

      <NewTaskSheet
        open={taskOpen}
        onOpenChange={setTaskOpen}
        defaultCaseId={caseId}
        lockCase
      />
      <NewEventSheet
        open={eventOpen}
        onOpenChange={setEventOpen}
        defaultCaseId={caseId}
        lockCase
      />
      {canEditCase ? (
        <EditCaseSheet
          open={editOpen}
          onOpenChange={setEditOpen}
          caseId={caseId}
        />
      ) : null}
    </div>
  );
}

function Metric({
  value,
  label,
  alert,
}: {
  value: string | number;
  label: string;
  alert?: boolean;
}) {
  return (
    <div className="space-y-1">
      <p
        className={
          alert
            ? "text-lg font-semibold text-destructive"
            : "text-lg font-semibold text-foreground"
        }
      >
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
