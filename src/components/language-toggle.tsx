import { cn } from "@/lib/utils";
import { useLocale } from "@/contexts/locale-context";

interface LanguageToggleProps {
  className?: string;
}

export function LanguageToggle({ className }: LanguageToggleProps) {
  const { locale, setLocale, t } = useLocale();

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn(
        "inline-flex h-9 items-center rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5",
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        aria-label={t("lang.switchToEnglish")}
        className={cn(
          "min-w-8 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20",
          locale === "en"
            ? "bg-white/[0.12] text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {t("lang.en")}
      </button>
      <button
        type="button"
        onClick={() => setLocale("ar")}
        aria-pressed={locale === "ar"}
        aria-label={t("lang.switchToArabic")}
        className={cn(
          "min-w-8 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20",
          locale === "ar"
            ? "bg-white/[0.12] text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {t("lang.ar")}
      </button>
    </div>
  );
}
