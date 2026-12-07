import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useLocale } from "@/contexts/locale-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BriefcaseBusiness, Database, SlidersHorizontal, Sparkles } from "lucide-react";

export function DemoWelcomeDialog() {
  const { user, profile, loading } = useAuth();
  const { t } = useLocale();
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        setPendingUserId(session.user.id);
      } else if (event === "SIGNED_OUT") {
        setPendingUserId(null);
        setOpen(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!pendingUserId || loading || user?.id !== pendingUserId || !profile) return;
    setPendingUserId(null);
    if (profile.role !== "client" && profile.is_active) setOpen(true);
  }, [pendingUserId, loading, user?.id, profile]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden border-white/[0.1] bg-[#101114] p-0 shadow-[0_32px_100px_-24px_rgba(0,0,0,0.9)] sm:max-w-xl">
        <div className="relative isolate overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-28 -z-10 size-80 rounded-full bg-sky-400/[0.12] blur-3xl"
          />
          <div className="border-b border-white/[0.07] bg-gradient-to-br from-white/[0.045] to-transparent px-7 pb-6 pt-8 sm:px-9 sm:pt-10">
            <div className="mb-6 flex size-12 items-center justify-center rounded-2xl border border-sky-300/20 bg-sky-300/[0.08] text-sky-200 shadow-[0_0_32px_-10px_rgba(125,211,252,0.35)]">
              <Sparkles className="size-5" />
            </div>
            <p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-200/80">
              <span className="size-1.5 rounded-full bg-sky-300" />
              {t("demo.welcomeEyebrow")}
            </p>
            <DialogHeader className="space-y-3 text-start">
              <DialogTitle className="max-w-md text-2xl font-semibold leading-tight tracking-tight text-white sm:text-[28px]">
                {t("demo.welcomeTitle")}
              </DialogTitle>
              <DialogDescription className="max-w-lg text-sm leading-6 text-white/60">
                {t("demo.welcomeDescription")}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-6 px-7 py-6 sm:px-9 sm:py-7">
            <div className="grid gap-2 sm:grid-cols-3">
              <DemoFeature icon={<Database />} label={t("demo.sampleData")} />
              <DemoFeature icon={<SlidersHorizontal />} label={t("demo.configurableWorkflows")} />
              <DemoFeature icon={<BriefcaseBusiness />} label={t("demo.firmSpecific")}/>
            </div>
            <div className="flex flex-col gap-4 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-[15rem] text-xs leading-5 text-white/45">
                {t("demo.welcomeFootnote")}
              </p>
              <Button
                autoFocus
                onClick={() => setOpen(false)}
                className="shrink-0 bg-white text-[#101114] hover:bg-white/90"
              >
                {t("demo.explore")}
                <span aria-hidden="true" className="inline-block text-base rtl:rotate-180">→</span>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DemoFeature({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex min-h-20 items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.055] text-white/65 [&_svg]:size-4">
        {icon}
      </span>
      <span className="text-xs font-medium leading-5 text-white/75">{label}</span>
    </div>
  );
}
