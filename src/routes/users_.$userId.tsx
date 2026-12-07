import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  CalendarClock,
  KeyRound,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { useLocale } from "@/contexts/locale-context";
import { localeTag, type TranslationKey } from "@/i18n";
import { getUserDetails } from "@/lib/users.functions";
import { updateUserDetails } from "@/lib/user-actions.functions";
import { STAFF_ROLES, type StaffRole } from "@/lib/roles";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/users_/$userId")({
  head: () => ({
    meta: [
      { title: "Verdio" },
      { name: "description", content: "Staff account details." },
    ],
  }),
  component: UserDetailsPage,
});

function initials(name: string | null) {
  return name?.trim().split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "?";
}

function UserDetailsPage() {
  const { t, locale } = useLocale();
  const tag = localeTag[locale];
  const { role } = useAuth();
  const { userId } = Route.useParams();
  const queryClient = useQueryClient();
  const fetchUser = useServerFn(getUserDetails);
  const saveUser = useServerFn(updateUserDetails);
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [fullNameArabic, setFullNameArabic] = useState("");
  const [phone, setPhone] = useState("");
  const [roleValue, setRoleValue] = useState<StaffRole>("junior_lawyer");
  const { data: user, isLoading, error } = useQuery({
    queryKey: ["user-details", userId],
    queryFn: () => fetchUser({ data: { userId } }),
    enabled: role === "super_admin",
  });

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name ?? "");
    setFullNameArabic(user.full_name_ar ?? "");
    setPhone(user.phone ?? "");
    setRoleValue(user.role as StaffRole);
  }, [user]);

  const editMutation = useMutation({
    mutationFn: () => saveUser({
      data: { userId, fullName: fullName.trim(), fullNameArabic: fullNameArabic.trim(), phone: phone.trim(), role: roleValue },
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["user-details", userId] }),
        queryClient.invalidateQueries({ queryKey: ["profiles"] }),
      ]);
      toast.success(t("users.toast.updated"));
      setEditing(false);
    },
    onError: (cause: unknown) => toast.error(t("users.toast.updateError"), {
      description: cause instanceof Error ? cause.message : t("users.toast.unexpected"),
    }),
  });

  const formatDate = (value: string | null, includeTime = false) => {
    if (!value) return t("users.details.never");
    return new Date(value).toLocaleString(tag, includeTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { year: "numeric", month: "short", day: "numeric" });
  };

  if (role !== "super_admin") {
    return (
      <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-4 py-8 sm:px-7">
        <Card className="mx-auto max-w-3xl p-6 text-center text-sm text-muted-foreground">
          {t("users.permission")}
        </Card>
      </main>
    );
  }

  return (
    <main className="dashboard-shell min-h-[calc(100dvh-3.5rem)] px-4 py-6 sm:px-7 lg:px-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12">
        <Button asChild variant="ghost" className="w-fit gap-2 px-2 text-muted-foreground hover:text-foreground">
          <Link to="/users">
            <ArrowLeft className="size-4 rtl:rotate-180" />
            {t("users.details.back")}
          </Link>
        </Button>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        ) : error || !user ? (
          <Card className="border-priority-high/25 p-6">
            <h1 className="text-lg font-semibold">{t("users.details.loadError")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {error instanceof Error ? error.message : t("users.details.notFound")}
            </p>
          </Card>
        ) : (
          <>
            <Card className="relative overflow-hidden border-white/[0.08] bg-[rgba(18,18,20,0.78)] p-6 sm:p-8">
              <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex size-16 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.05] text-lg font-semibold text-foreground">
                  {initials(locale === "ar" ? user.full_name_ar : user.full_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{t("users.details.eyebrow")}</p>
                  <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-foreground">
                    {(locale === "ar" ? user.full_name_ar : user.full_name) || t("users.details.unnamed")}
                  </h1>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{user.email || "—"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-lg border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide">
                    {t((`role.${user.role}`) as TranslationKey)}
                  </span>
                  <span className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", user.is_active ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200" : "border-rose-400/20 bg-rose-400/10 text-rose-200")}>
                    {user.is_active ? t("users.active") : t("users.inactive")}
                  </span>
                </div>
              </div>
            </Card>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t("users.details.accountDetails")}</h2>
                <Button variant="outline" size="sm" onClick={() => {
                  if (!editing && user) {
                    setFullName(user.full_name ?? "");
                    setFullNameArabic(user.full_name_ar ?? "");
                    setPhone(user.phone ?? "");
                    setRoleValue(user.role as StaffRole);
                  }
                  setEditing((value) => !value);
                }}>
                  <Pencil className="me-2 size-3.5" />
                  {editing ? t("users.cancel") : t("users.details.editButton")}
                </Button>
              </div>
              {editing ? (
                <Card className="grid gap-4 border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-5 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="user-details-name">{t("users.fullNameEnglish")}</Label>
                    <Input id="user-details-name" value={fullName} onChange={(event) => setFullName(event.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="user-details-name-ar">{t("users.fullNameArabic")}</Label>
                    <Input id="user-details-name-ar" value={fullNameArabic} onChange={(event) => setFullNameArabic(event.target.value)} dir="rtl" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="user-details-phone">{t("users.phone")}</Label>
                    <Input id="user-details-phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label>{t("users.role")}</Label>
                    <Select value={roleValue} onValueChange={(value) => setRoleValue(value as StaffRole)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {STAFF_ROLES.map((staffRole) => (
                          <SelectItem key={staffRole} value={staffRole}>{t((`role.${staffRole}`) as TranslationKey)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end justify-end">
                    <Button onClick={() => editMutation.mutate()} disabled={editMutation.isPending || !fullName.trim() || !fullNameArabic.trim()}>
                      {editMutation.isPending ? t("users.saving") : t("users.saveChanges")}
                    </Button>
                  </div>
                </Card>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <Detail label={t("users.email")} value={user.email || "—"} icon={<Mail />} />
                <Detail label={t("users.phone")} value={user.phone || "—"} icon={<Phone />} />
                <Detail label={t("users.role")} value={t((`role.${user.role}`) as TranslationKey)} icon={<UserRound />} />
                <Detail label={t("users.status")} value={user.is_active ? t("users.active") : t("users.inactive")} icon={<ShieldCheck />} />
                <Detail label={t("users.details.createdAt")} value={formatDate(user.created_at)} icon={<CalendarClock />} />
                <Detail label={t("users.details.lastSignIn")} value={formatDate(user.last_sign_in_at, true)} icon={<CalendarClock />} />
                <Detail label={t("users.details.emailVerification")} value={user.email_confirmed_at ? t("users.details.verified") : t("users.details.unverified")} icon={<Mail />} />
                <Detail label={t("users.details.twoFactor")} value={user.two_factor_enabled ? t("users.details.enabled") : t("users.details.disabled")} icon={<KeyRound />} />
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Detail({
  label,
  value,
  icon,
  className,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex items-start gap-3 border-white/[0.08] bg-[rgba(18,18,20,0.72)] p-4", className)}>
      <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 break-all text-sm font-medium text-foreground">{value}</p>
      </div>
    </Card>
  );
}
