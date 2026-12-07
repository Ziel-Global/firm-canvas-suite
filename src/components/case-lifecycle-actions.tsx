import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { RefreshCw, UserCog, Lock, Sparkles, Loader2 } from "lucide-react";

import {
  changeCaseStatus,
  closeCase,
} from "@/lib/case-lifecycle.functions";
import { generateClosureSummary } from "@/lib/knowledge-base.functions";
import { AssignLeadDialog } from "@/components/assign-lead-dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/contexts/locale-context";
import type { TranslationKey } from "@/i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STATUS_OPTIONS = ["intake", "active", "on_hold"] as const;

export function CaseLifecycleActions({
  caseId,
  status,
}: {
  caseId: string;
  status: string | null;
}) {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const changeStatus = useServerFn(changeCaseStatus);
  const close = useServerFn(closeCase);
  const genSummary = useServerFn(generateClosureSummary);

  const [statusOpen, setStatusOpen] = useState(false);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);

  const [newStatus, setNewStatus] = useState<string>(status ?? "active");
  const [summary, setSummary] = useState("");
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [busy, setBusy] = useState(false);

  const isClosed = status === "closed";

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["case", caseId] });
    queryClient.invalidateQueries({ queryKey: ["case-overview", caseId] });
    queryClient.invalidateQueries({ queryKey: ["case-activity", caseId] });
    queryClient.invalidateQueries({ queryKey: ["cases"] });
  }

  async function handleStatus() {
    setBusy(true);
    try {
      await changeStatus({ data: { caseId, status: newStatus as never } });
      toast.success(t("caseLifecycle.toast.statusUpdated"));
      setStatusOpen(false);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("caseLifecycle.toast.statusError"));
    } finally {
      setBusy(false);
    }
  }

  async function handleClose() {
    setBusy(true);
    try {
      await close({ data: { caseId, closureSummary: summary } });
      toast.success(t("caseLifecycle.toast.closed"));
      setCloseOpen(false);
      setSummary("");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("caseLifecycle.toast.closeError"));
    } finally {
      setBusy(false);
    }
  }

  async function handleAutoGenerate() {
    setGeneratingSummary(true);
    try {
      const result = await genSummary({ data: { caseId } });
      setSummary(result.summary);
      toast.success(t("caseLifecycle.toast.summaryGenerated"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("caseLifecycle.toast.summaryError"));
    } finally {
      setGeneratingSummary(false);
    }
  }

  return (
    <Card className="space-y-2 border-white/[0.08] bg-[rgba(18,18,20,0.78)] p-5">
      <h3 className="text-sm font-semibold text-foreground">{t("caseLifecycle.title")}</h3>
      <div className="grid gap-2">
        <Button
          variant="ghost"
          className="justify-start border border-transparent hover:border-white/[0.08]"
          disabled={isClosed}
          onClick={() => {
            setNewStatus(status && status !== "closed" ? status : "active");
            setStatusOpen(true);
          }}
        >
          <RefreshCw className="size-4" />
          {t("caseLifecycle.changeStatus")}
        </Button>
        <Button
          variant="ghost"
          className="justify-start border border-transparent hover:border-white/[0.08]"
          disabled={isClosed}
          onClick={() => setReassignOpen(true)}
        >
          <UserCog className="size-4" />
          {t("caseLifecycle.assignChangeLead")}
        </Button>
        <Button
          variant="destructive"
          className="justify-start"
          disabled={isClosed}
          onClick={() => setCloseOpen(true)}
        >
          <Lock className="size-4" />
          {isClosed ? t("caseLifecycle.closed") : t("caseLifecycle.closeMatter")}
        </Button>
      </div>

      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("caseLifecycle.changeStatusTitle")}</DialogTitle>
            <DialogDescription>
              {t("caseLifecycle.changeStatusDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t("caseLifecycle.status")}</Label>
            <Select value={newStatus} onValueChange={setNewStatus}>
              <SelectTrigger className="border-border bg-surface">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {t((`cases.status.${o === "on_hold" ? "onHold" : o}`) as TranslationKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              className="border border-white/[0.12] bg-white/[0.06]"
              onClick={() => setStatusOpen(false)}
            >
              {t("users.cancel")}
            </Button>
            <Button onClick={handleStatus} disabled={busy}>
              {t("caseLifecycle.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AssignLeadDialog
        open={reassignOpen}
        onOpenChange={setReassignOpen}
        caseId={caseId}
        onAssigned={() => refresh()}
      />

      <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("caseLifecycle.closeMatter")}</DialogTitle>
            <DialogDescription>
              {t("caseLifecycle.closeDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="summary">{t("caseLifecycle.summaryLabel")}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAutoGenerate}
                disabled={generatingSummary || busy}
                className="h-7 text-xs text-tag-blue border-tag-blue/30 hover:bg-tag-blue/10"
              >
                {generatingSummary ? (
                  <>
                    <Loader2 className="mr-1 size-3 animate-spin" />
                    {t("caseLifecycle.generating")}
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-1 size-3" />
                    {t("caseLifecycle.autoGenerate")}
                  </>
                )}
              </Button>
            </div>
            <Textarea
              id="summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={t("caseLifecycle.summaryPlaceholder")}
              rows={7}
              className="border-border bg-surface"
            />
            <p className="text-xs text-muted-foreground">
              {t("caseLifecycle.summaryHelp")}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              className="border border-white/[0.12] bg-white/[0.06]"
              onClick={() => setCloseOpen(false)}
            >
              {t("users.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleClose}
              disabled={busy || summary.trim().length < 3}
            >
              {t("caseLifecycle.closeMatter")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
