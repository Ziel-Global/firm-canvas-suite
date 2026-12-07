import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Save, X } from "lucide-react";

import {
  FIRM_SETTING_DEFAULTS,
  getFirmSettings,
  updateFirmSettings,
  type FirmSettingsValues,
} from "@/lib/firm-settings.functions";
import { notifySessionTimeoutChanged } from "@/lib/firm-settings-events";
import {
  minutesToParts,
  partsToMinutes,
  type ReminderUnit,
} from "@/lib/reminder-utils";
import { useAuth } from "@/contexts/auth-context";
import { useLocale } from "@/contexts/locale-context";
import { SettingsSection } from "@/components/settings-section";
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
import { PremiumLoaderPanel } from "@/components/premium-loader";

interface OffsetDraft {
  id: string;
  value: number;
  unit: ReminderUnit;
}

let offsetId = 0;
function nextOffsetId() {
  offsetId += 1;
  return `fo${offsetId}`;
}

function offsetsToDraft(minutes: number[]): OffsetDraft[] {
  return [...minutes]
    .sort((a, b) => b - a)
    .map((m) => ({ id: nextOffsetId(), ...minutesToParts(m) }));
}

function draftToOffsets(draft: OffsetDraft[]): number[] {
  return Array.from(
    new Set(
      draft
        .map((d) => partsToMinutes(d.value, d.unit))
        .filter((n) => Number.isFinite(n) && n > 0),
    ),
  ).sort((a, b) => b - a);
}

export function FirmSettingsPanel() {
  const { t } = useLocale();
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const load = useServerFn(getFirmSettings);
  const save = useServerFn(updateFirmSettings);

  const { data, isLoading, error } = useQuery({
    queryKey: ["firm-settings"],
    queryFn: () => load(),
    enabled: role === "super_admin",
  });

  const [draft, setDraft] = useState<FirmSettingsValues | null>(null);
  const [offsetDraft, setOffsetDraft] = useState<OffsetDraft[]>([]);

  useEffect(() => {
    if (!data) return;
    setDraft(data);
    setOffsetDraft(offsetsToDraft(data.reminder_offsets));
  }, [data]);

  const dirty = useMemo(() => {
    if (!data || !draft) return false;
    const offsets = draftToOffsets(offsetDraft);
    return (
      draft.retention_days !== data.retention_days ||
      draft.session_timeout_minutes !== data.session_timeout_minutes ||
      draft.morning_digest_time !== data.morning_digest_time ||
      draft.max_failed_logins !== data.max_failed_logins ||
      draft.lockout_minutes !== data.lockout_minutes ||
      offsets.join(",") !== data.reminder_offsets.join(",")
    );
  }, [data, draft, offsetDraft]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!draft) throw new Error(t("settings.nothingToSave"));
      return save({
        data: {
          retention_days: draft.retention_days,
          session_timeout_minutes: draft.session_timeout_minutes,
          morning_digest_time: draft.morning_digest_time,
          max_failed_logins: draft.max_failed_logins,
          lockout_minutes: draft.lockout_minutes,
          reminder_offsets: draftToOffsets(offsetDraft),
        },
      });
    },
    onSuccess: (next) => {
      queryClient.setQueryData(["firm-settings"], next);
      queryClient.invalidateQueries({ queryKey: ["reminder-defaults"] });
      queryClient.invalidateQueries({ queryKey: ["reminder-defaults-settings"] });
      queryClient.invalidateQueries({ queryKey: ["morning-digest"] });
      notifySessionTimeoutChanged(next.session_timeout_minutes);
      toast.success(t("settings.toast.saved"));
      setDraft(next);
      setOffsetDraft(offsetsToDraft(next.reminder_offsets));
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : t("settings.toast.saveError"));
    },
  });

  if (role !== "super_admin") {
    return (
      <SettingsSection
        eyebrow={t("settings.firmPolicy")}
        title={t("settings.firmSettings")}
        description={t("settings.firmSettingsSummary")}
      >
        <div className="px-5 py-10 text-center text-sm text-muted-foreground">
          {t("settings.superAdminOnly")}
        </div>
      </SettingsSection>
    );
  }

  if (isLoading || !draft) {
    return (
      <SettingsSection
        eyebrow={t("settings.firmPolicy")}
        title={t("settings.firmSettings")}
        description={t("settings.firmSettingsSummary")}
      >
        <div className="px-5 py-10">
          <PremiumLoaderPanel label={t("settings.loadingFirmSettings")} />
        </div>
      </SettingsSection>
    );
  }

  if (error) {
    return (
      <SettingsSection
        eyebrow={t("settings.firmPolicy")}
        title={t("settings.firmSettings")}
        description={t("settings.firmSettingsSummary")}
      >
        <div className="px-5 py-8 text-sm text-priority-high">
          {error instanceof Error ? error.message : t("settings.loadError")}
        </div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      eyebrow={t("settings.firmPolicy")}
      title={t("settings.firmSettings")}
      description={t("settings.firmSettingsDescription")}
      action={
        <Button
          type="button"
          disabled={!dirty || mutation.isPending}
          onClick={() => mutation.mutate()}
          className="h-9 gap-1.5 border-0 bg-gradient-to-b from-[#F8F8F8] to-[#CFCFCF] text-[#1a1c20] hover:from-white hover:to-[#d8d8d8]"
        >
          <Save className="size-3.5" />
          {mutation.isPending ? t("settings.saving") : t("settings.saveChanges")}
        </Button>
      }
    >
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-2">
        <Field
          label={t("settings.retentionLabel")}
          hint={t("settings.retentionHint")}
        >
          <Input
            type="number"
            min={30}
            max={36500}
            value={draft.retention_days}
            onChange={(e) =>
              setDraft((d) =>
                d
                  ? {
                      ...d,
                      retention_days:
                        Number(e.target.value) || FIRM_SETTING_DEFAULTS.retention_days,
                    }
                  : d,
              )
            }
            className="border-white/[0.08] bg-[#17191D]"
          />
        </Field>

        <Field
          label={t("settings.sessionTimeoutLabel")}
          hint={t("settings.sessionTimeoutHint")}
        >
          <Input
            type="number"
            min={5}
            max={1440}
            value={draft.session_timeout_minutes}
            onChange={(e) =>
              setDraft((d) =>
                d
                  ? {
                      ...d,
                      session_timeout_minutes:
                        Number(e.target.value) ||
                        FIRM_SETTING_DEFAULTS.session_timeout_minutes,
                    }
                  : d,
              )
            }
            className="border-white/[0.08] bg-[#17191D]"
          />
        </Field>

        <Field
          label={t("settings.digestTimeLabel")}
          hint={t("settings.digestTimeHint")}
        >
          <Input
            type="time"
            value={draft.morning_digest_time}
            onChange={(e) =>
              setDraft((d) =>
                d ? { ...d, morning_digest_time: e.target.value || "07:30" } : d,
              )
            }
            className="border-white/[0.08] bg-[#17191D]"
          />
        </Field>

        <Field
          label={t("settings.failedLoginsLabel")}
          hint={t("settings.failedLoginsHint")}
        >
          <Input
            type="number"
            min={3}
            max={20}
            value={draft.max_failed_logins}
            onChange={(e) =>
              setDraft((d) =>
                d
                  ? {
                      ...d,
                      max_failed_logins:
                        Number(e.target.value) ||
                        FIRM_SETTING_DEFAULTS.max_failed_logins,
                    }
                  : d,
              )
            }
            className="border-white/[0.08] bg-[#17191D]"
          />
        </Field>

        <Field
          label={t("settings.lockoutDurationLabel")}
          hint={t("settings.lockoutDurationHint")}
        >
          <Input
            type="number"
            min={1}
            max={1440}
            value={draft.lockout_minutes}
            onChange={(e) =>
              setDraft((d) =>
                d
                  ? {
                      ...d,
                      lockout_minutes:
                        Number(e.target.value) ||
                        FIRM_SETTING_DEFAULTS.lockout_minutes,
                    }
                  : d,
              )
            }
            className="border-white/[0.08] bg-[#17191D]"
          />
        </Field>

        <div className="space-y-3 lg:col-span-2">
          <div>
            <Label className="text-sm font-medium text-foreground">
              {t("settings.reminderOffsetDefaults")}
            </Label>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("settings.reminderOffsetHint")}
            </p>
          </div>

          <ul className="space-y-2">
            {offsetDraft.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5"
              >
                <Input
                  type="number"
                  min={1}
                  value={row.value}
                  onChange={(e) => {
                    const value = Math.max(1, Number(e.target.value) || 1);
                    setOffsetDraft((rows) =>
                      rows.map((r) => (r.id === row.id ? { ...r, value } : r)),
                    );
                  }}
                  className="h-9 w-24 border-white/[0.08] bg-[#17191D]"
                />
                <Select
                  value={row.unit}
                  onValueChange={(unit: ReminderUnit) =>
                    setOffsetDraft((rows) =>
                      rows.map((r) => (r.id === row.id ? { ...r, unit } : r)),
                    )
                  }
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
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ms-auto h-9 w-9 p-0 text-muted-foreground"
                  onClick={() =>
                    setOffsetDraft((rows) => rows.filter((r) => r.id !== row.id))
                  }
                  disabled={offsetDraft.length <= 1}
                  aria-label={t("settings.removeOffset")}
                >
                  <X className="size-4" />
                </Button>
              </li>
            ))}
          </ul>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 border-white/[0.1] bg-white/[0.03]"
            onClick={() =>
              setOffsetDraft((rows) => [
                ...rows,
                { id: nextOffsetId(), value: 1, unit: "days" },
              ])
            }
          >
            <Plus className="size-3.5" />
            {t("settings.addOffset")}
          </Button>
        </div>
      </div>
    </SettingsSection>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-foreground">{label}</Label>
      {children}
      <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  );
}
