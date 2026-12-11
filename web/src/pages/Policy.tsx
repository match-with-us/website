import { Page, PageTitle } from "@/components/common";
import { useLocale } from "@/lib/locale";
export function Policy({ kind }: { kind: "privacy" | "terms" }) {
  const { t } = useLocale();
  const privacy = kind === "privacy";
  const content = privacy
    ? [
        [t("account.identity"), t("policy.identityBody")],
        [t("policy.profileTitle"), t("policy.profileBody")],
        [t("policy.preferencesTitle"), t("policy.preferencesBody")],
      ]
    : [
        [t("policy.usageTitle"), t("policy.usageBody")],
        [t("policy.creditTitle"), t("policy.creditBody")],
        [t("policy.registrationTitle"), t("policy.registrationBody")],
      ];
  return (
    <Page className="max-w-3xl">
      <PageTitle
        title={privacy ? t("policy.privacy") : t("policy.terms")}
        description={t("policy.draft")}
      />
      {content.map(([heading, body]) => (
        <section key={heading} className="space-y-3 border-t pt-6">
          <h2>{heading}</h2>
          <p>{body}</p>
        </section>
      ))}
    </Page>
  );
}
