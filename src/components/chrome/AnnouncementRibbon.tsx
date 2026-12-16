import { getTranslations } from "next-intl/server";

export async function AnnouncementRibbon({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "announcement" });

  return (
    <div className="w-full rounded-none bg-brand-cobalt px-4 py-2 text-center text-xs font-semibold tracking-wide text-brand-anchor md:text-sm">
      {t("banner")}
    </div>
  );
}
