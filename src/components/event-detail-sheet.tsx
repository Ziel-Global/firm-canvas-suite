import type { ReactNode } from "react";
import { format } from "date-fns";
import { CalendarClock, FolderKanban, Lock, MapPin, Tag } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ar as arabicDateFns } from "date-fns/locale";

import type { CalendarEvent } from "@/lib/calendar.functions";
import { useLocale } from "@/contexts/locale-context";
import type { TranslationKey } from "@/i18n";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const EVENT_TYPE_KEYS: Record<string, TranslationKey> = {
  meeting: "calendar.event.meeting",
  hearing: "calendar.event.hearing",
  deadline: "calendar.event.deadline",
  call: "calendar.event.call",
  internal: "calendar.event.internal",
};

interface EventDetailSheetProps {
  event: CalendarEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EventDetailSheet({
  event,
  open,
  onOpenChange,
}: EventDetailSheetProps) {
  const { t, locale } = useLocale();
  const dateFnsLocale = locale === "ar" ? { locale: arabicDateFns } : undefined;
  const typeLabel = event?.event_type
    ? EVENT_TYPE_KEYS[event.event_type]
      ? t(EVENT_TYPE_KEYS[event.event_type])
      : event.event_type
    : null;

  const dateLabel = event?.starts_at
    ? format(new Date(event.starts_at), "EEEE, MMM d, yyyy", dateFnsLocale)
    : null;

  const timeLabel = formatTimeRange(event?.starts_at ?? null, event?.ends_at ?? null, dateFnsLocale);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="pr-8 leading-snug">
            {event?.title ?? t("calendar.detail.event")}
          </SheetTitle>
          <SheetDescription>
            {typeLabel ? (
              <span className="inline-flex items-center gap-1.5 pt-1 text-foreground">
                {event?.is_private ? (
                  <Lock className="size-3.5 text-muted-foreground" />
                ) : null}
                {typeLabel}
                {event?.is_private ? ` · ${t("calendar.detail.private")}` : ""}
              </span>
            ) : (
              t("calendar.detail.details")
            )}
          </SheetDescription>
        </SheetHeader>

        {event ? (
          <div className="flex-1 space-y-5 overflow-y-auto py-5">
            {event.description ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {event.description}
              </p>
            ) : (
              <p className="text-sm italic text-muted-foreground">{t("calendar.detail.noDescription")}</p>
            )}

            <dl className="space-y-3 border-t border-white/[0.08] pt-4">
              <DetailRow
                icon={<CalendarClock className="size-3.5" />}
                label={t("calendar.field.date")}
                value={dateLabel ?? "—"}
              />

              <DetailRow
                icon={<CalendarClock className="size-3.5" />}
                label={t("calendar.detail.time")}
                value={timeLabel ?? "—"}
              />

              {event.location ? (
                <DetailRow
                  icon={<MapPin className="size-3.5" />}
                  label={t("calendar.field.location")}
                  value={event.location}
                />
              ) : null}

              {typeLabel ? (
                <DetailRow
                  icon={<Tag className="size-3.5" />}
                  label={t("calendar.field.type")}
                  value={typeLabel}
                />
              ) : null}

              {event.case_id ? (
                <DetailRow
                  icon={<FolderKanban className="size-3.5" />}
                  label={t("calendar.field.matter")}
                  value={
                    <Link
                      to="/cases/$caseId"
                      params={{ caseId: event.case_id }}
                      onClick={() => onOpenChange(false)}
                      className="text-tag-blue hover:underline"
                    >
                      {event.case_ref ?? t("calendar.detail.openMatter")}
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

function formatTimeRange(
  startsAt: string | null,
  endsAt: string | null,
  dateFnsLocale?: Parameters<typeof format>[2],
) {
  if (!startsAt) return null;
  const start = format(new Date(startsAt), "h:mm a", dateFnsLocale);
  if (!endsAt) return start;
  return `${start} – ${format(new Date(endsAt), "h:mm a", dateFnsLocale)}`;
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
