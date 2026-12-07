import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity as ActivityIcon } from "lucide-react";

import { getCaseActivity } from "@/lib/cases.functions";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";

const ACTION_KEYS: Record<string, TranslationKey> = {
  case_created: "caseDetail.activity.caseCreated",
  case_closed: "caseDetail.activity.caseClosed",
  case_status_changed: "caseDetail.activity.caseStatusChanged",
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
  calendar_event_auto_updated: "caseActivity.calendarEventAutoUpdated",
};

function actionLabel(action: string | null, t: (key: TranslationKey) => string) {
  const key = action ? ACTION_KEYS[action] : undefined;
  return key ? t(key) : action ? action.replace(/_/g, " ") : t("caseDetail.activity.generic");
}

function describeDetail(
  action: string | null,
  detail: Record<string, string | number | boolean | null> | null,
): string | null {
  if (!detail) return null;
  const get = (k: string) => {
    const v = detail[k];
    return v == null ? null : String(v);
  };
  switch (action) {
    case "case_created":
      return [get("case_ref"), get("title")].filter(Boolean).join(" · ") || null;
    case "case_status_changed":
    case "stage_status_changed":
    case "task_status_changed":
    case "document_lock_changed": {
      const name = get("title") ?? get("name");
      const transition =
        get("from") && get("to") ? `${get("from")} → ${get("to")}` : null;
      return [name, transition].filter(Boolean).join(" · ") || null;
    }
    case "stage_created":
    case "task_created":
    case "document_created":
      return get("title") ?? get("name");
    default:
      return get("title") ?? get("name");
  }
}

function formatTimestamp(value: string, locale: string) {
  return new Date(value).toLocaleString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CaseActivityTab({ caseId }: { caseId: string }) {
  const { t, locale } = useLocale();
  const fetchActivity = useServerFn(getCaseActivity);
  const { data, isLoading, error } = useQuery({
    queryKey: ["case-activity", caseId],
    queryFn: () => fetchActivity({ data: { caseId } }),
  });

  if (isLoading) {
    return (
      <Card className="p-6">
        <p className="text-sm text-muted-foreground">{t("caseActivity.loading")}</p>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <p className="text-sm text-destructive">{t("caseActivity.loadError")}</p>
      </Card>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card className="p-6">
        <p className="text-sm text-muted-foreground">{t("caseActivity.empty")}</p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <ActivityIcon className="size-4 text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">{t("caseActivity.title")}</h3>
      </div>

      <ol className="relative space-y-5 border-l border-border pl-5">
        {data.map((entry) => {
          const detail = describeDetail(entry.action, entry.detail);
          return (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-background" />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-medium text-foreground">
                  {actionLabel(entry.action, t)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatTimestamp(entry.created_at, localeTag[locale])}
                </span>
              </div>
              {detail && (
                <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("caseActivity.by", { name: entry.actor_name ?? t("caseActivity.system") })}
              </p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
