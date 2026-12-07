import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight } from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { listInvoices } from "@/lib/invoices.functions";
import { Card } from "@/components/ui/card";
import { Pill } from "@/components/ui/pill";
import { PremiumSelect } from "@/components/premium-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/loading-skeletons";
import { cn } from "@/lib/utils";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";

export const Route = createFileRoute("/billing")({
  head: () => ({
    meta: [
      { title: "Verdio" },
      { name: "description", content: "Invoices across the firm's matters." },
    ],
  }),
  component: BillingPage,
});

const STATUS_LABELS: Record<string, TranslationKey> = {
  draft: "billing.status.draft",
  sent: "billing.status.sent",
  partially_paid: "billing.status.partiallyPaid",
  paid: "billing.status.paid",
  overdue: "billing.status.overdue",
  void: "billing.status.void",
};

const STATUS_OPTION_KEYS: { value: string; key: TranslationKey }[] = [
  { value: "all", key: "billing.status.all" },
  { value: "draft", key: "billing.status.draft" },
  { value: "sent", key: "billing.status.sent" },
  { value: "partially_paid", key: "billing.status.partiallyPaid" },
  { value: "paid", key: "billing.status.paid" },
  { value: "overdue", key: "billing.status.overdue" },
  { value: "void", key: "billing.status.void" },
];

function money(n: number | null | undefined, locale: string) {
  return (n ?? 0).toLocaleString(locale, { style: "currency", currency: "USD" });
}

function formatDate(value: string, locale: string) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function BillingPage() {
  const { t, locale } = useLocale();
  const tag = localeTag[locale];
  const { role } = useAuth();
  const fetchInvoices = useServerFn(listInvoices);
  const [statusFilter, setStatusFilter] = useState("all");

  const isAdmin = role === "super_admin" || role === "admin";

  const { data, isLoading, error } = useQuery({
    queryKey: ["billing-invoices"],
    queryFn: () => fetchInvoices({ data: {} }),
    enabled: isAdmin,
  });

  const rows = useMemo(() => {
    if (!data) return [];
    if (statusFilter === "all") return data;
    return data.filter((inv) => inv.status === statusFilter);
  }, [data, statusFilter]);

  const totals = useMemo(() => {
    const outstanding = rows
      .filter((r) => ["sent", "partially_paid", "overdue"].includes(r.status))
      .reduce((sum, r) => sum + (r.total - r.amount_paid), 0);
    const paid = rows.filter((r) => r.status === "paid").reduce((sum, r) => sum + r.total, 0);
    return { outstanding, paid };
  }, [rows]);

  if (!isAdmin) {
    return (
      <main className="dashboard-shell px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">{t("billing.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("billing.permission")}
        </p>
      </main>
    );
  }

  return (
    <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-3 py-4 sm:px-5 sm:py-6 md:px-7 lg:px-8 xl:px-10">
      <div className="mx-auto w-full max-w-[1440px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              {t("nav.group.firm")}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
              {t("billing.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("billing.subtitle")}
            </p>
          </div>
        </div>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("billing.outstanding")}</p>
            <p className="mt-1 text-lg font-semibold text-priority-high">{money(totals.outstanding, tag)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("billing.paid")}</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{money(totals.paid, tag)}</p>
          </Card>
        </section>

        <Card className="border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-3 sm:p-4">
          <PremiumSelect
            aria-label={t("billing.filter.status")}
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTION_KEYS.map(({ value, key }) => ({ value, label: t(key) }))}
            emptyLabel={t("billing.status.all")}
            className="h-10 lg:w-48"
          />
        </Card>

        {isLoading ? (
          <TableSkeleton rows={7} cols={6} />
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">{t("billing.loadError")}</p>
        ) : rows.length === 0 ? (
          <Card className="border-white/[0.08] bg-[rgba(18,18,20,0.72)] px-6 py-14 text-center">
            <p className="text-sm font-medium text-foreground">{t("billing.empty")}</p>
          </Card>
        ) : (
          <Card className="relative overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.78)] p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/[0.06] hover:bg-transparent">
                    <TableHead>{t("billing.column.number")}</TableHead>
                    <TableHead>{t("billing.column.matter")}</TableHead>
                    <TableHead>{t("billing.column.client")}</TableHead>
                    <TableHead>{t("billing.column.status")}</TableHead>
                    <TableHead>{t("billing.column.due")}</TableHead>
                    <TableHead className="text-end">{t("billing.column.total")}</TableHead>
                    <TableHead className="text-end">{t("billing.column.balance")}</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((inv) => (
                    <TableRow key={inv.id} className="border-white/[0.05]">
                      <TableCell className="font-mono text-xs">{inv.invoice_number}</TableCell>
                      <TableCell className="max-w-[220px] truncate">{inv.case_title ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground">{inv.client_name ?? "—"}</TableCell>
                      <TableCell>
                        <Pill
                          className={cn(
                            "text-[10px]",
                            inv.status === "paid"
                              ? "bg-emerald-500/12 text-emerald-300/90"
                              : inv.status === "overdue"
                                ? "bg-priority-high/12 text-priority-high"
                                : "bg-white/[0.06] text-muted-foreground",
                          )}
                        >
                          {STATUS_LABELS[inv.status] ? t(STATUS_LABELS[inv.status]) : inv.status}
                        </Pill>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{inv.due_date ? formatDate(inv.due_date, tag) : "—"}</TableCell>
                      <TableCell className="text-end tabular-nums">{money(inv.total, tag)}</TableCell>
                      <TableCell className="text-end tabular-nums text-muted-foreground">
                        {money(inv.total - inv.amount_paid, tag)}
                      </TableCell>
                      <TableCell className="pr-5">
                        <Link
                          to="/billing/$invoiceId"
                          params={{ invoiceId: inv.id }}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground/50 hover:bg-white/[0.04] hover:text-foreground"
                        >
                          <ChevronRight className="size-4" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}
      </div>
    </main>
  );
}
