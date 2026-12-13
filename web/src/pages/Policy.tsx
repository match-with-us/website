import { Page } from "@/components/common";
import { useLocale } from "@/lib/locale";

export function Policy({ kind }: { kind: "privacy" | "terms" }) {
  const { t } = useLocale();
  const privacy = kind === "privacy";
  const content = privacy
    ? [
        [t("account.identity"), t("policy.identityBody")],
        [t("policy.profileTitle"), t("policy.profileBody")],
        [t("policy.importTitle"), t("policy.importBody")],
        [t("policy.preferencesTitle"), t("policy.preferencesBody")],
      ]
    : [
        [t("policy.usageTitle"), t("policy.usageBody")],
        [t("policy.creditTitle"), t("policy.creditBody")],
        [t("policy.registrationTitle"), t("policy.registrationBody")],
      ];
  return (
    <Page className="max-w-3xl">
      <article className="typeset">
        <h1>{privacy ? t("policy.privacy") : t("policy.terms")}</h1>
        {content.map(([heading, body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{body}</p>
          </section>
        ))}
      </article>
    </Page>
  );
}
