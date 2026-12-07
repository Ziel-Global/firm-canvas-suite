import type { ReactNode } from "react";
import { ArrowUpRight, CalendarClock, FolderKanban, Layers, User } from "lucide-react";
import { Link } from "@tanstack/react-router";

import type { TaskRow, TaskStatus } from "@/lib/tasks.functions";
import { Tag } from "@/components/ui/tag";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";

const STATUS_LABELS: Record<TaskStatus, TranslationKey> = {
  todo: "tasks.status.todo",
  in_progress: "tasks.status.inProgress",
  in_review: "tasks.status.inReview",
  done: "tasks.status.done",
};

const STATUS_ACCENT: Record<TaskStatus, string> = {
  todo: "bg-priority-low",
  in_progress: "bg-priority-med",
  in_review: "bg-priority-high",
  done: "bg-status-ontrack",
};

const PRIORITY_TAG: Record<string, { color: "high" | "medium" | "low"; labelKey: TranslationKey }> = {
  high: { color: "high", labelKey: "tasks.priority.high" },
  medium: { color: "medium", labelKey: "tasks.priority.medium" },
  low: { color: "low", labelKey: "tasks.priority.low" },
};

function formatDate(value: string | null, locale: string) {
  if (!value) return null;
  return new Date(value).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isOverdue(value: string | null, status: TaskStatus) {
  if (!value || status === "done") return false;
  const due = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due < today;
}

interface TaskDetailSheetProps {
  task: TaskRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TaskDetailSheet({ task, open, onOpenChange }: TaskDetailSheetProps) {
  const { t, locale } = useLocale();
  const priority = task?.priority ? PRIORITY_TAG[task.priority] : undefined;
  const overdue = task ? isOverdue(task.due_date, task.status) : false;
  const start = formatDate(task?.start_date ?? null, localeTag[locale]);
  const due = formatDate(task?.due_date ?? null, localeTag[locale]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="pr-8 leading-snug">
            {task?.title ?? t("tasks.detail.title")}
          </SheetTitle>
          <SheetDescription>
            {task ? (
              <span className="inline-flex items-center gap-2 pt-1 text-foreground">
                <span
                  className={cn(
                    "inline-block size-2 shrink-0 rounded-full",
                    STATUS_ACCENT[task.status],
                  )}
                />
                {t(STATUS_LABELS[task.status])}
              </span>
            ) : (
              t("tasks.detail.details")
            )}
          </SheetDescription>
        </SheetHeader>

        {task ? (
          <div className="flex-1 space-y-5 overflow-y-auto py-5">
            {task.stage_id ? (
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  <Layers className="size-3.5" />
                  {t("tasks.detail.workflowStage")}
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {t("tasks.detail.stageDescription")}
                </p>
                {task.case_id ? (
                  <Button asChild className="mt-3 w-full" size="sm">
                    <Link
                      to="/cases/$caseId"
                      params={{ caseId: task.case_id }}
                      search={{ tab: "stages", stageId: task.stage_id }}
                      onClick={() => onOpenChange(false)}
                    >
                      {t("tasks.detail.openStage")}
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  </Button>
                ) : null}
              </div>
            ) : null}

            {task.description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {task.description}
              </p>
            ) : (
              <p className="text-sm italic text-muted-foreground">{t("tasks.detail.noDescription")}</p>
            )}

            <dl className="space-y-3 border-t border-white/[0.08] pt-4">
              <DetailRow
                icon={<User className="size-3.5" />}
                label={t("tasks.column.assignee")}
                value={
                  task.assignee_name ? (
                    <span className="inline-flex items-center gap-2">
                      <AvatarStack people={[{ name: task.assignee_name }]} />
                      <span>{task.assignee_name}</span>
                    </span>
                  ) : (
                    t("tasks.unassigned")
                  )
                }
              />

              <DetailRow
                icon={<CalendarClock className="size-3.5" />}
                label={t("tasks.detail.dueDate")}
                value={
                  due ? (
                    <span className={cn(overdue && "font-medium text-priority-high")}>
                      {due}
                      {overdue ? ` · ${t("tasks.detail.overdue")}` : ""}
                    </span>
                  ) : (
                    "—"
                  )
                }
              />

              {start ? (
                <DetailRow
                  icon={<CalendarClock className="size-3.5" />}
                  label={t("tasks.detail.startDate")}
                  value={start}
                />
              ) : null}

              <DetailRow
                label={t("tasks.column.priority")}
                value={
                  priority ? (
                    <Tag color={priority.color}>{t(priority.labelKey)}</Tag>
                  ) : (
                    "—"
                  )
                }
              />

              {(task.case_ref || task.case_title) && task.case_id ? (
                <DetailRow
                  icon={<FolderKanban className="size-3.5" />}
                  label={t("tasks.column.matter")}
                  value={
                    <Link
                      to="/cases/$caseId"
                      params={{ caseId: task.case_id }}
                      search={
                        task.stage_id
                          ? { tab: "stages", stageId: task.stage_id }
                          : { tab: "tasks" }
                      }
                      onClick={() => onOpenChange(false)}
                      className="text-tag-blue hover:underline"
                    >
                      {task.case_ref
                        ? `${task.case_ref}${task.case_title ? ` — ${task.case_title}` : ""}`
                        : task.case_title}
                    </Link>
                  }
                />
              ) : null}
            </dl>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        {label}
      </dt>
      <dd className="text-right text-sm text-foreground">{value}</dd>
    </div>
  );
}
