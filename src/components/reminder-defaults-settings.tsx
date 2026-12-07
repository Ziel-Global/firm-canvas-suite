import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";

import {
  getReminderDefaults,
  updateReminderDefault,
  type ReminderChannel,
} from "@/lib/reminders.functions";
import {
  ALL_CHANNELS,
  CHANNEL_LABELS,
  minutesToParts,
  partsToMinutes,
  type ReminderUnit,
} from "@/lib/reminder-utils";
import { useAuth } from "@/contexts/auth-context";
import { useLocale } from "@/contexts/locale-context";
import type { TranslationKey } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SettingsSection } from "@/components/settings-section";
import { cn } from "@/lib/utils";

const TYPE_KEYS: Record<string, TranslationKey> = {
  meeting: "settings.event.meeting",
  hearing: "settings.event.hearing",
  deadline: "settings.event.deadline",
  call: "settings.event.call",
  internal: "settings.event.internal",
};

const CHANNEL_KEYS: Record<string, TranslationKey> = {
  email: "settings.channel.email",
  sms: "settings.channel.sms",
  in_app: "settings.channel.inApp",
};

interface OffsetRule {
  id: string;
  value: number;
  unit: ReminderUnit;
}

interface Draft {
  offsets: OffsetRule[];
  channels: ReminderChannel[];
}

let idCounter = 0;
function makeId() {
  idCounter += 1;
  return `o${idCounter}`;
}

function TypeCard({
  eventType,
  initial,
  canEdit,
}: {
  eventType: string;
  initial: { offsets: number[]; channels: ReminderChannel[] };
  canEdit: boolean;
}) {
  const { t } = useLocale();
  const queryClient = useQueryClient();
  const save = useServerFn(updateReminderDefault);

  const baseline = useMemo<Draft>(
    () => ({
      offsets: [...initial.offsets]
        .sort((a, b) => b - a)
        .map((m) => ({ id: makeId(), ...minutesToParts(m) })),
      channels: [...initial.channels],
    }),
    [initial],
  );

  const [draft, setDraft] = useState<Draft>(baseline);
  useEffect(() => setDraft(baseline), [baseline]);

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          event_type: eventType,
          offsets: draft.offsets.map((o) => partsToMinutes(o.value, o.unit)),
          channels: draft.channels,
        },
      }),
    onSuccess: () => {
      toast.success(t("settings.toast.remindersSaved", { type: TYPE_KEYS[eventType] ? t(TYPE_KEYS[eventType]) : eventType }));
      queryClient.invalidateQueries({ queryKey: ["reminder-defaults"] });
      queryClient.invalidateQueries({ queryKey: ["reminder-defaults-settings"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function updateOffset(id: string, patch: Partial<OffsetRule>) {
    setDraft((d) => ({
      ...d,
      offsets: d.offsets.map((o) => (o.id === id ? { ...o, ...patch } : o)),
    }));
  }
  function toggleChannel(channel: ReminderChannel) {
    setDraft((d) => ({
      ...d,
      channels: d.channels.includes(channel)
        ? d.channels.filter((c) => c !== channel)
        : [...d.channels, channel],
    }));
  }

  return (
    <Card className="border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-5 shadow-[0_12px_32px_-20px_rgba(0,0,0,0.5)]">
      <h3 className="text-sm font-semibold tracking-tight text-foreground">
        {TYPE_KEYS[eventType] ? t(TYPE_KEYS[eventType]) : eventType}
      </h3>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {t("settings.defaultRemindersHelp", { type: TYPE_KEYS[eventType] ? t(TYPE_KEYS[eventType]) : eventType })}
      </p>

      <div className="mt-4 space-y-2">
        <Label className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {t("settings.offsetsBefore")}
        </Label>
        {draft.offsets.length === 0 && (
          <p className="text-xs text-muted-foreground">{t("settings.noReminders")}</p>
        )}
        {draft.offsets.map((o) => (
          <div key={o.id} className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              value={o.value}
              disabled={!canEdit}
              onChange={(e) =>
                updateOffset(o.id, {
                  value: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="h-9 w-20 border-white/[0.08] bg-[#17191D]"
            />
            <Select
              value={o.unit}
              onValueChange={(v) =>
                updateOffset(o.id, { unit: v as ReminderUnit })
              }
              disabled={!canEdit}
            >
              <SelectTrigger className="h-9 w-32 border-white/[0.08] bg-[#17191D]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="minutes">{t("settings.minutes")}</SelectItem>
                <SelectItem value="hours">{t("settings.hours")}</SelectItem>
                <SelectItem value="days">{t("settings.days")}</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">{t("settings.before")}</span>
            {canEdit && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ms-auto h-8 w-8 border border-white/[0.08] bg-white/[0.03]"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    offsets: d.offsets.filter((x) => x.id !== o.id),
                  }))
                }
                aria-label={t("settings.removeOffset")}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
        {canEdit && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5 border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]"
            onClick={() =>
              setDraft((d) => ({
                ...d,
                offsets: [
                  ...d.offsets,
                  { id: makeId(), value: 1, unit: "hours" },
                ],
              }))
            }
          >
            <Plus className="h-4 w-4" />
            {t("settings.addOffset")}
          </Button>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <Label className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {t("settings.channels")}
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {ALL_CHANNELS.map((channel) => {
            const active = draft.channels.includes(channel);
            return (
              <button
                key={channel}
                type="button"
                disabled={!canEdit}
                onClick={() => toggleChannel(channel)}
                className={cn(
                  "rounded-md border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-white/15 bg-white/[0.12] text-foreground"
                    : "border-white/[0.08] bg-white/[0.03] text-muted-foreground hover:text-foreground",
                )}
              >
                {t(CHANNEL_KEYS[channel])}
              </button>
            );
          })}
        </div>
      </div>

      {canEdit && (
        <div className="mt-5 flex justify-end">
          <Button
            size="sm"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="border-0 bg-gradient-to-b from-[#F8F8F8] to-[#CFCFCF] text-[#1a1c20] shadow-[0_8px_20px_rgba(0,0,0,0.22)] hover:from-white hover:to-[#d8d8d8]"
          >
            {mutation.isPending ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
      )}
    </Card>
  );
}

export function ReminderDefaultsSettings() {
  const { t } = useLocale();
  const { role } = useAuth();
  const canEdit = role === "super_admin" || role === "admin";
  const fetchDefaults = useServerFn(getReminderDefaults);

  const { data, isLoading } = useQuery({
    queryKey: ["reminder-defaults-settings"],
    queryFn: () => fetchDefaults(),
  });

  return (
    <SettingsSection
      eyebrow={t("settings.delivery")}
      title={t("settings.eventReminders")}
      description={t("settings.eventRemindersDescription")}
      bare
    >
      {isLoading && (
        <p className="text-sm text-muted-foreground">{t("settings.loadingDefaults")}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {(data ?? []).map((d) => (
          <TypeCard
            key={d.event_type}
            eventType={d.event_type}
            initial={{ offsets: d.offsets, channels: d.channels }}
            canEdit={canEdit}
          />
        ))}
      </div>
    </SettingsSection>
  );
}
