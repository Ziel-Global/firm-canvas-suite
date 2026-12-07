import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Eye, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";

import {
  updateUserDetails,
  deactivateUser,
  reactivateUser,
  resetUserPassword,
} from "@/lib/user-actions.functions";
import type { ProfileRow } from "@/lib/users.functions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  STAFF_ROLES,
  type StaffRole,
} from "@/lib/roles";
import type { TranslationKey } from "@/i18n";

const ROLE_OPTIONS = [...STAFF_ROLES];
const MENU_ITEM_CLASS = "rounded-lg px-3 py-2.5 text-foreground/75 transition-colors hover:bg-white/[0.06] hover:text-foreground focus:bg-white/[0.08] focus:text-foreground data-[highlighted]:bg-white/[0.08] data-[highlighted]:text-foreground";
const MENU_DANGER_ITEM_CLASS = "rounded-lg px-3 py-2.5 text-priority-high/90 transition-colors hover:bg-priority-high/10 hover:text-priority-high focus:bg-priority-high/10 focus:text-priority-high data-[highlighted]:bg-priority-high/10 data-[highlighted]:text-priority-high";

type Confirm = "deactivate" | "reactivate" | "reset" | null;

export function UserRowActions({ user, t }: { user: ProfileRow; t: (key: TranslationKey, params?: Record<string, string | number>) => string }) {
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [roleValue, setRoleValue] = useState<StaffRole>(user.role as StaffRole);

  const update = useServerFn(updateUserDetails);
  const deactivate = useServerFn(deactivateUser);
  const reactivate = useServerFn(reactivateUser);
  const reset = useServerFn(resetUserPassword);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["profiles"] });

  const editMutation = useMutation({
    mutationFn: () =>
      update({
        data: { userId: user.id, role: roleValue },
      }),
    onSuccess: () => {
      toast.success(t("users.toast.updated"));
      invalidate();
      setEditOpen(false);
    },
    onError: (e: unknown) =>
      toast.error(t("users.toast.updateError"), {
        description: e instanceof Error ? e.message : t("users.toast.unexpected"),
      }),
  });

  const deactivateMutation = useMutation({
    mutationFn: () => deactivate({ data: { userId: user.id } }),
    onSuccess: () => {
      toast.success(t("users.toast.deactivated"), {
        description: t("users.toast.accessRevoked"),
      });
      invalidate();
      setConfirm(null);
    },
    onError: (e: unknown) =>
      toast.error(t("users.toast.deactivateError"), {
        description: e instanceof Error ? e.message : t("users.toast.unexpected"),
      }),
  });

  const reactivateMutation = useMutation({
    mutationFn: () => reactivate({ data: { userId: user.id } }),
    onSuccess: () => {
      toast.success(t("users.toast.reactivated"));
      invalidate();
      setConfirm(null);
    },
    onError: (e: unknown) =>
      toast.error(t("users.toast.reactivateError"), {
        description: e instanceof Error ? e.message : t("users.toast.unexpected"),
      }),
  });

  const resetMutation = useMutation({
    mutationFn: () => reset({ data: { userId: user.id } }),
    onSuccess: (res) => {
      toast.success(t("users.toast.passwordReset"), {
        description: t("users.toast.passwordSent", { email: res.email }),
      });
      setConfirm(null);
    },
    onError: (e: unknown) =>
      toast.error(t("users.toast.resetError"), {
        description: e instanceof Error ? e.message : t("users.toast.unexpected"),
      }),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("users.rowActions")}
            className="size-9 rounded-xl border border-transparent text-muted-foreground transition-all hover:border-white/[0.08] hover:bg-white/[0.05] hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/20 focus-visible:ring-offset-0 data-[state=open]:border-white/[0.1] data-[state=open]:bg-white/[0.07] data-[state=open]:text-foreground"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52 rounded-xl border-white/[0.1] bg-[#181A1E]/95 p-1.5 text-foreground shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <DropdownMenuItem asChild className={MENU_ITEM_CLASS}>
            <Link to="/users/$userId" params={{ userId: user.id }} className="flex cursor-default items-center gap-2">
              <Eye className="size-4" />
              {t("users.viewDetails")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem className={MENU_ITEM_CLASS} onSelect={() => setEditOpen(true)}>
            {t("users.editRole")}
          </DropdownMenuItem>
          <DropdownMenuItem className={MENU_ITEM_CLASS} onSelect={() => setConfirm("reset")}>
            {t("users.resetPassword")}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-white/[0.08]" />
          {user.is_active ? (
            <DropdownMenuItem
              className={MENU_DANGER_ITEM_CLASS}
              onSelect={() => setConfirm("deactivate")}
            >
              {t("users.deactivate")}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem className={MENU_ITEM_CLASS} onSelect={() => setConfirm("reactivate")}>
              {t("users.reactivate")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Edit sheet */}
      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t("users.editRoleTitle")}</SheetTitle>
            <SheetDescription>{t("users.editRoleDescription")}</SheetDescription>
          </SheetHeader>
          <div className="grid gap-4 px-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="edit-role">{t("users.role")}</Label>
              <Select
                value={roleValue}
                onValueChange={(v) => setRoleValue(v as StaffRole)}
              >
                <SelectTrigger id="edit-role">
                  <SelectValue />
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
          </div>
          <SheetFooter>
            <Button
              onClick={() => editMutation.mutate()}
              disabled={editMutation.isPending}
            >
              {editMutation.isPending ? t("users.saving") : t("users.saveChanges")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Confirm dialogs */}
      <AlertDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
      >
        <AlertDialogContent>
          {confirm === "deactivate" && (
            <>
              <AlertDialogHeader>
                  <AlertDialogTitle>{t("users.confirm.deactivateTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("users.confirm.deactivateDescription", { name: user.full_name ?? t("users.thisUser") })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("users.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    deactivateMutation.mutate();
                  }}
                >
                  {t("users.deactivate")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
          {confirm === "reactivate" && (
            <>
              <AlertDialogHeader>
                  <AlertDialogTitle>{t("users.confirm.reactivateTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("users.confirm.reactivateDescription", { name: user.full_name ?? t("users.thisUser") })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("users.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    reactivateMutation.mutate();
                  }}
                >
                  {t("users.reactivate")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
          {confirm === "reset" && (
            <>
              <AlertDialogHeader>
                  <AlertDialogTitle>{t("users.confirm.resetTitle")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t("users.confirm.resetDescription", { name: user.full_name ?? t("users.thisUser") })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("users.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.preventDefault();
                    resetMutation.mutate();
                  }}
                >
                  {t("users.resetPassword")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
