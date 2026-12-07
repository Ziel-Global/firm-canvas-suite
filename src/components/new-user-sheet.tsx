import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { createUser, type CreateUserInput } from "@/lib/create-user.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CREATE_USER_ROLES,
  type CreateUserRole,
} from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { TranslationKey } from "@/i18n";

const FIELD =
  "border-border bg-surface shadow-none focus-visible:ring-1 focus-visible:ring-white/15";

const ROLE_OPTIONS = [...CREATE_USER_ROLES];

interface NewUserSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const EMPTY: CreateUserInput = {
  fullName: "",
  fullNameArabic: "",
  email: "",
  password: "",
  role: "junior_lawyer",
  phone: "",
  requireTwoFactor: false,
};

export function NewUserSheet({ open, onOpenChange, t }: NewUserSheetProps) {
  const [form, setForm] = useState<CreateUserInput>(EMPTY);
  const submit = useServerFn(createUser);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (input: CreateUserInput) => submit({ data: input }),
    onSuccess: (res) => {
      toast.success(t("users.toast.created", { email: res.email }), {
        description: t("users.toast.emailQueued"),
      });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      setForm(EMPTY);
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      toast.error(t("users.toast.createError"), {
        description: err instanceof Error ? err.message : t("users.toast.unexpected"),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.fullNameArabic.trim() || !form.email.trim() || !form.password.trim()) {
      toast.error(t("users.toast.required"));
      return;
    }
    if (form.password.length < 6) {
      toast.error(t("users.toast.passwordLength"));
      return;
    }
    mutation.mutate(form);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t("users.new")}</SheetTitle>
          <SheetDescription>
            {t("users.createDescription")}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-5">
          <div className="grid gap-2">
            <Label htmlFor="full-name">{t("users.fullNameEnglish")}</Label>
            <Input
              id="full-name"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="Jane Vance"
              required
              autoComplete="off"
              className={FIELD}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="full-name-arabic">{t("users.fullNameArabic")}</Label>
            <Input
              id="full-name-arabic"
              value={form.fullNameArabic}
              onChange={(e) => setForm((f) => ({ ...f, fullNameArabic: e.target.value }))}
              placeholder="الاسم الكامل"
              dir="rtl"
              autoComplete="off"
              className={FIELD}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">{t("users.email")}</Label>
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="jane@marlowevance.com"
              autoComplete="off"
              className={FIELD}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">{t("users.password")}</Label>
            <Input
              id="password"
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="••••••••"
              autoComplete="new-password"
              className={FIELD}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="role">{t("users.role")}</Label>
            <Select
              value={form.role}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, role: v as CreateUserRole }))
              }
            >
              <SelectTrigger id="role" className={cn(FIELD, "w-full")}>
                <SelectValue placeholder={t("users.selectRole")} />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                      {t((`role.${r}`) as TranslationKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="phone">{t("users.phone")}</Label>
            <Input
              id="phone"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+1 555 0100"
              autoComplete="off"
              className={FIELD}
            />
          </div>

          <div className="flex items-center justify-between rounded-control border border-white/[0.12] bg-white/[0.03] px-4 py-3">
            <div>
            <Label htmlFor="require-2fa">{t("users.require2fa")}</Label>
              <p className="text-xs text-muted-foreground">
                {t("users.require2faHelp")}
              </p>
            </div>
            <Switch
              id="require-2fa"
              checked={form.requireTwoFactor}
              onCheckedChange={(v) => setForm((f) => ({ ...f, requireTwoFactor: v }))}
            />
          </div>

          <SheetFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
              className="border-white/[0.12] bg-white/[0.06] text-foreground hover:bg-white/[0.1] hover:text-foreground"
            >
              {t("users.cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? t("users.creating") : t("users.create")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
