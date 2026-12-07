import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  BookOpen,
  Search,
  X,
  FileText,
  CalendarDays,
  User,
  ChevronDown,
  ChevronUp,
  Scale,
  Archive,
  StickyNote,
  ArrowUpRight,
} from "lucide-react";

import { searchKnowledgeBase, ClosedCaseRecord } from "@/lib/knowledge-base.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ListSkeleton } from "@/components/loading-skeletons";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";
import { DarkDatePicker } from "@/components/dark-date-picker";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/knowledge-base")({
  head: () => ({
    meta: [
      { title: "Verdio" },
      {
        name: "description",
        content:
          "Search closed matters for precedents, outcomes, and key decisions.",
      },
    ],
  }),
  component: KnowledgeBasePage,
});

const CASE_TYPES = [
  "Civil Litigation",
  "Criminal Defence",
  "Family Law",
  "Corporate",
  "Conveyancing",
  "Employment",
  "Immigration",
  "Personal Injury",
  "Intellectual Property",
];

const CASE_TYPE_KEYS: Record<string, TranslationKey> = {
  "Civil Litigation": "knowledge.type.civil",
  civil_litigation: "knowledge.type.civil",
  "Criminal Defence": "knowledge.type.criminal",
  criminal_defence: "knowledge.type.criminal",
  "Family Law": "knowledge.type.family",
  family_law: "knowledge.type.family",
  Corporate: "knowledge.type.corporate",
  corporate: "knowledge.type.corporate",
  Conveyancing: "knowledge.type.conveyancing",
  conveyancing: "knowledge.type.conveyancing",
  Employment: "knowledge.type.employment",
  employment: "knowledge.type.employment",
  Immigration: "knowledge.type.immigration",
  immigration: "knowledge.type.immigration",
  "Personal Injury": "knowledge.type.injury",
  personal_injury: "knowledge.type.injury",
  "Intellectual Property": "knowledge.type.ip",
  intellectual_property: "knowledge.type.ip",
  General: "knowledge.type.general",
  general: "knowledge.type.general",
};

const SUMMARY_ACTIVITY_KEYS: Record<string, TranslationKey> = {
  "stage updated": "knowledge.summary.activity.stageUpdated",
  "calendar event auto updated": "knowledge.summary.activity.calendarUpdated",
  "document approved": "knowledge.summary.activity.documentApproved",
  "document lock changed": "knowledge.summary.activity.documentLockChanged",
  "document submitted for approval": "knowledge.summary.activity.documentSubmitted",
  "case closed": "knowledge.summary.activity.caseClosed",
};

function localizeClosureSummary(
  summary: string,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  locale: string,
) {
  return summary.split("\n").map((sourceLine) => {
    let line = sourceLine;
    const caseLine = line.match(/^CASE: (.*?) \| CLIENT: (.*)$/);
    if (caseLine) {
      return `${t("knowledge.summary.case")}: ${caseLine[1]} · ${t("knowledge.summary.client")}: ${caseLine[2]}`;
    }

    const typeLine = line.match(/^TYPE: (.*?) \| OPENED: (.*)$/);
    if (typeLine) {
      const typeKey = CASE_TYPE_KEYS[typeLine[1]];
      const type = typeKey ? t(typeKey) : typeLine[1];
      const opened = typeLine[2] === "Unknown"
        ? t("knowledge.summary.unknown")
        : new Date(typeLine[2]).toLocaleDateString(locale);
      return `${t("knowledge.summary.type")}: ${type} · ${t("knowledge.summary.opened")}: ${opened}`;
    }

    const stagesLine = line.match(/^STAGES COMPLETED \((\d+)\/(\d+)\):$/);
    if (stagesLine) return t("knowledge.summary.stages", { completed: stagesLine[1], total: stagesLine[2] });
    const documentsLine = line.match(/^DOCUMENTS \((\d+) total, (\d+) approved\):$/);
    if (documentsLine) return t("knowledge.summary.documents", { total: documentsLine[1], approved: documentsLine[2] });
    if (line === "KEY ACTIVITIES:") return t("knowledge.summary.activities");
    if (line === "STRATEGY NOTES:") return t("knowledge.summary.notes");
    const openTasksLine = line.match(/^OPEN TASKS AT CLOSURE: (\d+)$/);
    if (openTasksLine) return t("knowledge.summary.openTasks", { count: openTasksLine[1] });

    const milestoneLine = line.match(/^(\s*•\s*)(.*) \(completed (.*)\)$/);
    if (milestoneLine) {
      return `${milestoneLine[1]}${milestoneLine[2]} (${t("knowledge.summary.completed")} ${new Date(milestoneLine[3]).toLocaleDateString(locale)})`;
    }

    line = line.replace("No stages completed", t("knowledge.summary.noStages"));
    line = line.replace("No recorded activities", t("knowledge.summary.noActivities"));
    line = line.replace("No notes recorded", t("knowledge.summary.noNotes"));

    const activityLine = line.match(/^(\s*•\s*)(\d{1,2}\/\d{1,2}\/\d{4}): (.+)$/);
    if (activityLine) {
      const date = new Date(activityLine[2]).toLocaleDateString(locale);
      const actionKey = SUMMARY_ACTIVITY_KEYS[activityLine[3].toLowerCase()];
      const action = actionKey ? t(actionKey) : activityLine[3];
      return `${activityLine[1]}${date}: ${action}`;
    }
    return line;
  }).join("\n");
}

const fieldClass =
  "h-10 border-white/[0.08] bg-[#17191D] focus-visible:ring-white/10";
function KnowledgeBasePage() {
  const { t, locale } = useLocale();
  const tag = localeTag[locale];
  const fetchKB = useServerFn(searchKnowledgeBase);

  const [q, setQ] = useState("");
  const [caseType, setCaseType] = useState("");
  const [clientName, setClientName] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [activeParams, setActiveParams] = useState<Record<string, string>>({});

  const { data: results, isLoading } = useQuery({
    queryKey: ["knowledge-base", activeParams],
    queryFn: () => fetchKB({ data: activeParams }),
    enabled: true,
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params: Record<string, string> = {};
    if (q.trim()) params.q = q.trim();
    if (caseType) params.caseType = caseType;
    if (clientName.trim()) params.clientName = clientName.trim();
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    setHasSearched(true);
    setActiveParams(params);
  }

  function handleClear() {
    setQ("");
    setCaseType("");
    setClientName("");
    setFromDate("");
    setToDate("");
    setHasSearched(false);
    setActiveParams({});
    setExpandedId(null);
  }

  const filterCount = [
    q.trim(),
    caseType,
    clientName.trim(),
    fromDate,
    toDate,
  ].filter(Boolean).length;

  return (
    <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1">
              <Scale className="size-3 text-muted-foreground" />
              <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                {t("knowledge.eyebrow")}
              </span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-[2rem]">
              {t("nav.knowledgeBase")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("knowledge.subtitle")}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[rgba(18,18,20,0.72)] px-4 py-3 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)]">
            <div className="flex size-9 items-center justify-center rounded-xl bg-white/[0.05] text-muted-foreground">
              <Archive className="size-4" />
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {t("knowledge.closedArchive")}
              </p>
              <p className="mt-0.5 text-sm font-medium text-foreground">
                {isLoading
                  ? t("knowledge.searching")
                  : results
                    ? t("knowledge.matches", { count: results.length })
                    : t("knowledge.ready")}
              </p>
            </div>
          </div>
        </div>

        {/* Search */}
        <Card className="relative overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.78)] p-0 shadow-[0_20px_50px_-28px_rgba(0,0,0,0.65)]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
          <form onSubmit={handleSearch} className="space-y-5 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {t("knowledge.queryBuilder")}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("knowledge.queryHelp")}
                </p>
              </div>
              {filterCount > 0 ? (
                <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-foreground/80">
                  {t("knowledge.activeFilters", { count: filterCount })}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                <Label className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {t("knowledge.keywordSearch")}
                </Label>
                <div className="relative">
                  <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className={cn(fieldClass, "ps-9")}
                    placeholder={t("knowledge.keywordPlaceholder")}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {t("knowledge.matterType")}
                </Label>
                <Select
                  value={caseType || "all"}
                  onValueChange={(value) => setCaseType(value === "all" ? "" : value)}
                >
                  <SelectTrigger className="h-10 w-full border-white/[0.08] bg-[#17191D]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("knowledge.allTypes")}</SelectItem>
                  {CASE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(CASE_TYPE_KEYS[type])}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                <Label className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {t("knowledge.clientName")}
                </Label>
                <Input
                  className={fieldClass}
                  placeholder={t("knowledge.clientPlaceholder")}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {t("knowledge.closedFrom")}
                </Label>
                <DarkDatePicker
                  className={cn("w-full", fieldClass)}
                  placeholder={t("knowledge.pickDate")}
                  value={fromDate ? parseISO(fromDate) : undefined}
                  onChange={(date) => setFromDate(date ? format(date, "yyyy-MM-dd") : "")}
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  {t("knowledge.closedTo")}
                </Label>
                <DarkDatePicker
                  className={cn("w-full", fieldClass)}
                  placeholder={t("knowledge.pickDate")}
                  value={toDate ? parseISO(toDate) : undefined}
                  onChange={(date) => setToDate(date ? format(date, "yyyy-MM-dd") : "")}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={handleClear}
                className="h-9 border border-white/[0.08] bg-white/[0.03] px-3 text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
              >
                <X className="me-1.5 size-4" />
                {t("knowledge.clear")}
              </Button>
              <Button
                type="submit"
                className="h-9 gap-1.5 border-0 bg-gradient-to-b from-[#F8F8F8] to-[#CFCFCF] px-4 text-[#1a1c20] shadow-[0_8px_20px_rgba(0,0,0,0.22)] hover:from-white hover:to-[#d8d8d8]"
              >
                <Search className="size-4" />
                {t("knowledge.searchArchive")}
              </Button>
            </div>
          </form>
        </Card>

        {/* Results */}
        <section className="space-y-4">
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : results && results.length > 0 ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    {t("knowledge.results")}
                  </span>
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-foreground/80">
                    {results.length}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t("knowledge.expandHelp")}
                </p>
              </div>

              <Card className="overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-0 shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)]">
                <ul className="divide-y divide-white/[0.06]">
                  {results.map((c) => (
                    <KBCaseCard
                      key={c.id}
                      record={c}
                      expanded={expandedId === c.id}
                      t={t}
                      tag={tag}
                      onToggle={() =>
                        setExpandedId((prev) => (prev === c.id ? null : c.id))
                      }
                    />
                  ))}
                </ul>
              </Card>
            </>
          ) : (
            <Card className="relative overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.72)] px-6 py-20 text-center shadow-[0_16px_40px_-24px_rgba(0,0,0,0.55)]">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.07),transparent_55%)]"
              />
              <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl border border-white/[0.1] bg-gradient-to-b from-white/[0.08] to-white/[0.02] text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <BookOpen className="size-7" />
              </div>
              <h3 className="relative mt-6 text-lg font-semibold tracking-tight text-foreground">
                {hasSearched || Object.keys(activeParams).length > 0
                  ? t("knowledge.emptyTitle")
                  : t("knowledge.startTitle")}
              </h3>
              <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                {hasSearched || Object.keys(activeParams).length > 0
                  ? t("knowledge.emptyHelp")
                  : t("knowledge.startHelp")}
              </p>
            </Card>
          )}
        </section>
      </div>
    </main>
  );
}

function KBCaseCard({
  record,
  expanded,
  onToggle,
  t,
  tag,
}: {
  record: ClosedCaseRecord;
  expanded: boolean;
  onToggle: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  tag: string;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        className="group flex w-full items-start gap-3.5 px-4 py-4 text-start transition-colors hover:bg-white/[0.03] sm:px-5"
      >
        <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-muted-foreground transition-colors group-hover:border-white/15 group-hover:text-foreground">
          <FileText className="size-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
                  {record.title}
                </h3>
                {record.case_ref ? (
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide tabular-nums text-muted-foreground">
                    {record.case_ref}
                  </span>
                ) : null}
                {record.case_type ? (
                  <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground/85">
                      {CASE_TYPE_KEYS[record.case_type] ? t(CASE_TYPE_KEYS[record.case_type]) : record.case_type}
                  </span>
                ) : null}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {record.client_name ? (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="size-3 shrink-0" />
                    <span className="truncate">{record.client_name}</span>
                  </span>
                ) : null}
                {record.closed_at ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-3 shrink-0" />
                    {t("knowledge.closedDate", { date: new Date(record.closed_at).toLocaleDateString(tag, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    }) })}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5">
                  <Archive className="size-3 shrink-0" />
                  {t("knowledge.docs", { count: record.document_count })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <StickyNote className="size-3 shrink-0" />
                  {t("knowledge.notes", { count: record.note_count })}
                </span>
              </div>
            </div>

            <span className="mt-1 shrink-0 text-muted-foreground/70 transition-colors group-hover:text-foreground">
              {expanded ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </span>
          </div>
        </div>
      </button>

      {expanded ? (
        <div className="border-t border-white/[0.06] bg-white/[0.015] px-4 py-5 sm:px-5 sm:pl-[4.25rem]">
          <div className="space-y-4">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {t("knowledge.closureSummary")}
              </p>
              <div className="mt-2 rounded-xl border border-white/[0.08] bg-[#141518] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                <pre dir="auto" className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground/85">
                  {record.closure_summary
                    ? localizeClosureSummary(record.closure_summary, t, tag)
                    : t("knowledge.noSummary")}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {record.retention_until ? (
                <p className="text-xs text-muted-foreground">
                  {t("knowledge.retainedUntil")}{" "}
                  <span className="font-medium text-foreground/80">
                    {new Date(record.retention_until).toLocaleDateString(
                      tag,
                      {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      },
                    )}
                  </span>
                </p>
              ) : (
                <span />
              )}

              <Link
                to="/cases/$caseId"
                params={{ caseId: record.id }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-white/[0.08]"
              >
                {t("knowledge.openMatter")}
                <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </li>
  );
}
