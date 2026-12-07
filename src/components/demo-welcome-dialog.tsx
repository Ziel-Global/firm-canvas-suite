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
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  Database,
  FileText,
  LayoutDashboard,
  Sparkles,
} from "lucide-react";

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
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-white/[0.12] bg-[#111214] p-0 text-white shadow-[0_40px_120px_-28px_rgba(0,0,0,0.95)] sm:max-w-5xl sm:rounded-[28px] [&>button:first-of-type]:right-5 [&>button:first-of-type]:top-5 [&>button:first-of-type]:z-20 [&>button:first-of-type]:flex [&>button:first-of-type]:size-9 [&>button:first-of-type]:items-center [&>button:first-of-type]:justify-center [&>button:first-of-type]:rounded-full [&>button:first-of-type]:bg-white/[0.06] [&>button:first-of-type]:text-white/60 [&>button:first-of-type]:opacity-100 [&>button:first-of-type]:transition [&>button:first-of-type]:hover:bg-white/[0.12] [&>button:first-of-type]:hover:text-white">
        <div className="grid min-h-[590px] md:grid-cols-[1.08fr_0.92fr]">
          <section className="flex flex-col px-7 pb-7 pt-7 sm:px-10 sm:pb-9 sm:pt-9 lg:px-12">
            <div className="mb-12 flex items-center gap-3 sm:mb-16">
              <span className="flex size-10 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.035]">
                <img src="/onlylogo.png" alt="" className="size-10 scale-[2.75] object-contain" />
              </span>
              <span className="text-lg font-semibold tracking-tight text-white">Verdio</span>
            </div>

            <div className="mb-auto">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.045] px-3.5 py-2 text-xs font-medium tracking-wide text-white/80">
                <Sparkles className="size-3.5 text-white/80" />
                {t("demo.welcomeEyebrow")}
              </p>
              <DialogHeader className="space-y-4 text-start">
                <DialogTitle className="max-w-xl text-[34px] font-semibold leading-[1.08] tracking-[-0.045em] text-white sm:text-[44px]">
                  {t("demo.welcomeTitle")}
                </DialogTitle>
                <DialogDescription className="max-w-lg text-[15px] leading-7 text-white/60 sm:text-base">
                  {t("demo.welcomeDescription")}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-8 grid grid-cols-3 divide-x divide-white/[0.12] rtl:divide-x-reverse">
                <DemoFeature icon={<Database />} label={t("demo.sampleData")} detail={t("demo.sampleDataDetail")} />
                <DemoFeature icon={<Sparkles />} label={t("demo.configurableWorkflows")} detail={t("demo.flexibleDetail")} />
                <DemoFeature icon={<BriefcaseBusiness />} label={t("demo.firmSpecific")} detail={t("demo.firmSpecificDetail")} />
              </div>
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                autoFocus
                onClick={() => setOpen(false)}
                className="h-12 rounded-full bg-[#e7e7e5] px-6 font-semibold text-[#111214] shadow-[0_8px_32px_-12px_rgba(255,255,255,0.22)] transition hover:bg-white"
              >
                {t("demo.explore")}
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-2 py-2 text-sm font-medium text-white/55 transition hover:text-white"
              >
                {t("demo.maybeLater")}
              </button>
            </div>
          </section>

          <DemoPreview t={t} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DemoFeature({ icon, label, detail }: { icon: ReactNode; label: string; detail: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 px-2 text-center first:ps-0 last:pe-0 sm:px-4">
      <span className="flex size-10 items-center justify-center rounded-xl border border-white/[0.09] bg-white/[0.045] text-white/75 [&_svg]:size-[18px]">
        {icon}
      </span>
      <span className="text-[11px] font-semibold leading-4 text-white/85 sm:text-xs">{label}</span>
      <span className="hidden text-[10px] leading-4 text-white/40 sm:block">{detail}</span>
    </div>
  );
}

function DemoPreview({ t }: { t: (key: "demo.previewTitle" | "demo.previewSubtitle" | "demo.previewMatters" | "demo.previewDeadlines" | "demo.previewActivity" | "demo.previewUpdated" | "nav.dashboard" | "nav.matters" | "nav.documents") => string }) {
  return (
    <aside aria-hidden="true" className="relative hidden overflow-hidden border-s border-white/[0.08] bg-[radial-gradient(ellipse_at_68%_25%,rgba(255,255,255,0.09),transparent_54%),linear-gradient(145deg,#191a1c,#101113_68%)] p-7 md:flex md:items-center md:justify-center lg:p-10">
      <div className="absolute -bottom-36 -end-32 size-[28rem] rounded-full border border-white/[0.08]" />
      <div className="absolute -bottom-24 -end-20 size-[22rem] rounded-full border border-white/[0.055]" />
      <div className="relative w-full max-w-[430px] rotate-[1.5deg] rounded-[22px] border border-white/[0.12] bg-[#0d0e10]/90 p-3 shadow-[0_35px_90px_-35px_rgba(0,0,0,0.95)]">
        <div className="flex items-center gap-1.5 px-2 pb-3 pt-1">
          <span className="size-1.5 rounded-full bg-white/20" />
          <span className="size-1.5 rounded-full bg-white/15" />
          <span className="size-1.5 rounded-full bg-white/10" />
        </div>
        <div className="grid min-h-[340px] grid-cols-[102px_1fr] overflow-hidden rounded-xl border border-white/[0.07] bg-[#121315]">
          <div className="border-e border-white/[0.06] bg-white/[0.018] p-3">
            <div className="mb-7 flex items-center gap-1.5 text-[10px] font-semibold text-white/80">
              <img src="/onlylogo.png" alt="" className="size-5 scale-[2.75] object-contain" />
              Verdio
            </div>
            <div className="space-y-3 text-[9px] text-white/40">
              <p className="flex items-center gap-2 rounded-md bg-white/[0.075] px-2 py-1.5 text-white/85"><LayoutDashboard className="size-3" />{t("nav.dashboard")}</p>
              <p className="flex items-center gap-2 px-2"><BriefcaseBusiness className="size-3" />{t("nav.matters")}</p>
              <p className="flex items-center gap-2 px-2"><FileText className="size-3" />{t("nav.documents")}</p>
            </div>
          </div>
          <div className="space-y-3 p-3.5">
            <div className="rounded-lg border border-white/[0.07] bg-white/[0.035] p-3.5">
              <p className="text-[11px] font-semibold text-white/90">{t("demo.previewTitle")}</p>
              <p className="mt-1 text-[9px] text-white/40">{t("demo.previewSubtitle")}</p>
              <svg viewBox="0 0 180 44" className="mt-3 h-9 w-full" fill="none">
                <path d="M2 37 L28 31 L48 34 L72 20 L91 25 L116 13 L139 18 L160 7 L178 4" stroke="rgba(255,255,255,.72)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M2 37 L28 31 L48 34 L72 20 L91 25 L116 13 L139 18 L160 7 L178 4 V44 H2 Z" fill="url(#demo-fill)" />
                <defs><linearGradient id="demo-fill" x1="90" y1="4" x2="90" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="white" stopOpacity=".13" /><stop offset="1" stopColor="white" stopOpacity="0" /></linearGradient></defs>
              </svg>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <PreviewStat icon={<BriefcaseBusiness />} label={t("demo.previewMatters")} />
              <PreviewStat icon={<CalendarClock />} label={t("demo.previewDeadlines")} />
            </div>
            <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-semibold text-white/75">{t("demo.previewActivity")}</p>
                <span className="text-[8px] text-white/35">{t("demo.previewUpdated")}</span>
              </div>
              {["w-[88%]", "w-[72%]", "w-[80%]"].map((width, index) => (
                <div key={width} className="mb-2.5 flex items-center gap-2 last:mb-0">
                  <span className="size-1.5 shrink-0 rounded-full bg-white/60" />
                  <span className={`h-1.5 rounded-full bg-white/[0.11] ${width}`} />
                  {index === 0 ? <Check className="ms-auto size-3 text-white/45" /> : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function PreviewStat({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] p-2.5">
      <span className="flex size-7 items-center justify-center rounded-md bg-white/[0.06] text-white/70 [&_svg]:size-3.5">{icon}</span>
      <div className="min-w-0">
        <div className="h-2 w-7 rounded-full bg-white/70" />
        <p className="mt-1 truncate text-[8px] text-white/40">{label}</p>
      </div>
    </div>
  );
}
