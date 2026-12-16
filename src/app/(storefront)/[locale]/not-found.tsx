import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function LocaleNotFound() {
  const t = useTranslations("notFound");

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-6 px-4 text-center">
      <h1 className="font-display text-3xl font-semibold text-ink-heading">
        {t("title")}
      </h1>
      <p className="text-base text-ink-body">{t("body")}</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center justify-center rounded-sm bg-cta-primary px-6 py-3 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
      >
        {t("backHome")}
      </Link>
    </main>
  );
}
