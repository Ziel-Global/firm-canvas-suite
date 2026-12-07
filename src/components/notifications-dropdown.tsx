import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check, ExternalLink } from "lucide-react";
import { Link } from "@tanstack/react-router";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { getMyNotifications, markNotificationRead, markAllNotificationsRead } from "@/lib/notifications.functions";
import { cn } from "@/lib/utils";
import { PremiumLoader } from "@/components/premium-loader";
import { InlineLoaderSkeleton } from "@/components/loading-skeletons";
import { useLocale } from "@/contexts/locale-context";
import { localeTag } from "@/i18n";

function localizeNotification(title: string, body: string, locale: "en" | "ar", t: (key: "notifications.overdueTitle" | "notifications.atRiskTitle" | "notifications.stagePastDeadline", params?: Record<string, string | number>) => string) {
  if (locale !== "ar") return { title, body };

  const localizedTitle = title.replace(/^(Overdue|At risk):\s*/, (prefix, kind: string) =>
    `${t(kind === "Overdue" ? "notifications.overdueTitle" : "notifications.atRiskTitle")}: `,
  );
  const match = body.match(/^Stage "(.+)" is (\d+) days? past its deadline on (.+)\.$/);
  if (!match) return { title: localizedTitle, body };

  return {
    title: localizedTitle,
    body: t("notifications.stagePastDeadline", {
      stage: match[1],
      days: new Intl.NumberFormat(localeTag[locale]).format(Number(match[2])),
      matter: match[3],
    }),
  };
}

export function NotificationsDropdown() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { t, locale } = useLocale();
  
  const fetchNotifications = useServerFn(getMyNotifications);
  const markReadFn = useServerFn(markNotificationRead);
  const markAllReadFn = useServerFn(markAllNotificationsRead);

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchNotifications(),
    refetchInterval: 30000,
  });

  const markAsRead = useMutation({
    mutationFn: (id: string) => markReadFn({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: () => markAllReadFn(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const unreadCount = notifications?.filter(n => !n.is_read).length ?? 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t("notifications.title")}
          className={cn(
            "relative flex size-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-muted-foreground",
            "transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20",
          )}
        >
          <Bell className="size-[18px]" strokeWidth={1.75} />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-priority-high shadow-[0_0_0_2px_rgba(12,12,14,0.95)]" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-80 border-white/[0.1] bg-[rgba(16,16,18,0.98)] p-0 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] backdrop-blur-xl"
        sideOffset={8}
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
          <h3 className="text-sm font-semibold tracking-tight">{t("notifications.title")}</h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => markAllAsRead.mutate()}
              disabled={markAllAsRead.isPending}
            >
              {t("notifications.markAllRead")}
            </Button>
          )}
        </div>
        <div className="max-h-[400px] overflow-y-auto p-1">
          {isLoading ? (
            <div className="space-y-2 p-3">
              <div className="flex justify-center py-2">
                <PremiumLoader size="sm" />
              </div>
              <InlineLoaderSkeleton lines={3} className="p-0" />
            </div>
          ) : !notifications || notifications.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">
              {t("notifications.empty")}
            </div>
          ) : (
            notifications.map((n) => {
              const localized = localizeNotification(n.title, n.body, locale, t);
              const createdAt = new Date(n.created_at);
              return (
              <div 
                key={n.id} 
                className={cn(
                  "relative flex flex-col gap-1 rounded-sm px-3 py-2.5 text-sm transition-colors",
                  !n.is_read ? "bg-muted/30" : "hover:bg-muted/10",
                  n.link ? "cursor-pointer" : ""
                )}
                onClick={() => {
                  if (!n.is_read) markAsRead.mutate(n.id);
                  setOpen(false);
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  {n.link ? (
                    <Link to={n.link} className="font-medium text-foreground hover:underline">
                      {localized.title}
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">{localized.title}</span>
                  )}
                  {!n.is_read && (
                    <div className="mt-1 size-1.5 shrink-0 rounded-full bg-priority-high" />
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{localized.body}</p>
                <span className="text-[10px] text-muted-foreground/60 mt-0.5">
                  {createdAt.toLocaleDateString(localeTag[locale])} {createdAt.toLocaleTimeString(localeTag[locale], {hour: '2-digit', minute:'2-digit'})}
                </span>
              </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
