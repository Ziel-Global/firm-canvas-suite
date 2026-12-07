import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useLocale } from "@/contexts/locale-context";
import type { TranslationKey } from "@/i18n";

import { recordPayment } from "@/lib/payments.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

const METHOD_LABELS: Record<string, TranslationKey> = {
  check: "billing.payment.method.check",
  wire: "billing.payment.method.wire",
  cash: "billing.payment.method.cash",
  card_offline: "billing.payment.method.card",
  other: "billing.payment.method.other",
};

interface RecordPaymentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  balanceDue: number;
  onRecorded?: () => void;
}

export function RecordPaymentSheet({
  open,
  onOpenChange,
  invoiceId,
  balanceDue,
  onRecorded,
}: RecordPaymentSheetProps) {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const record = useServerFn(recordPayment);

  const [amount, setAmount] = useState(() => (balanceDue > 0 ? balanceDue.toFixed(2) : ""));
  const [method, setMethod] = useState("check");
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");

  function reset() {
    setAmount(balanceDue > 0 ? balanceDue.toFixed(2) : "");
    setMethod("check");
    setNote("");
  }

  const mutation = useMutation({
    mutationFn: () =>
      record({ data: { invoiceId, amount: Number(amount), method, paidAt, note: note.trim() || undefined } }),
    onSuccess: () => {
      toast.success(t("billing.payment.toastRecorded"));
      queryClient.invalidateQueries({ queryKey: ["invoice-payments", invoiceId] });
      queryClient.invalidateQueries({ queryKey: ["invoice-detail", invoiceId] });
      onRecorded?.();
      reset();
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) {
      toast.error(t("billing.payment.validAmount"));
      return;
    }
    mutation.mutate();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("billing.payment.title")}</DialogTitle>
          <DialogDescription>
            {t("billing.payment.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="payment-amount">{t("billing.payment.amount")} *</Label>
              <Input
                id="payment-amount"
                type="number"
                min={0}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="payment-date">{t("billing.payment.date")}</Label>
              <Input
                id="payment-date"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t("billing.payment.method")}</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger className="border-border bg-surface">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(METHOD_LABELS).map(([value, labelKey]) => (
                  <SelectItem key={value} value={value}>
                    {t(labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-note">{t("billing.payment.note")}</Label>
            <Textarea
              id="payment-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder={t("billing.payment.notePlaceholder")}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              className="border border-white/[0.12] bg-white/[0.06]"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              {t("billing.payment.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? t("billing.payment.saving") : t("billing.payment.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
