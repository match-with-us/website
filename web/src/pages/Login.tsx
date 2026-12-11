import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconSchool from "@tabler/icons-react/icons/IconSchool";
import { type ReactNode, useState } from "react";
import { ActionLink, Brand, ErrorNotice, Loading } from "@/components/common";
import { OptionsSelect } from "@/components/OptionsSelect";
import { PreferenceControls } from "@/components/PreferencesControls";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { type Provider, safeReturnTo, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { useLoginError } from "@/lib/login-error";

const documentSearch = () => (typeof location === "undefined" ? "" : location.search);

export function LoginForm({ search = documentSearch() }: { search?: string }) {
  const { t, localized } = useLocale();
  const providers = useResource<Provider[]>("/auth/providers");
  const [school, setSchool] = useState("");
  if (providers.error) return <ErrorNotice error={providers.error} />;
  if (!providers.data) return <Loading />;
  if (providers.data.length === 0)
    return <p className="text-sm text-muted-foreground">{t("account.noSchools")}</p>;
  const selected = school || providers.data[0].key;
  return (
    <form
      className="grid gap-5"
      action={`/api/v1/auth/login/${encodeURIComponent(selected)}`}
      method="get"
    >
      <input
        type="hidden"
        name="returnTo"
        value={safeReturnTo(new URLSearchParams(search).get("returnTo"))}
      />
      <Field>
        <FieldLabel htmlFor="login-school">{t("account.school")}</FieldLabel>
        <OptionsSelect
          id="login-school"
          label={t("account.school")}
          value={selected}
          onChange={setSchool}
          options={providers.data.map((p) => ({
            value: p.key,
            label: localized(p.nameZh, p.nameEn),
          }))}
        />
      </Field>
      <Button type="submit">
        {t("account.continue")}
        <IconArrowRight />
      </Button>
    </form>
  );
}

export function LoginAlert({ code }: { code: string | null }) {
  const message = useLoginError(code);
  return message ? (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : null;
}

export function Login({
  form,
  alert,
  search = documentSearch(),
}: {
  form?: ReactNode;
  alert?: ReactNode;
  search?: string;
}) {
  const { t } = useLocale();
  return (
    <section className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-8">
        <header className="@container flex items-center justify-between gap-2">
          <Brand compact />
          <PreferenceControls />
        </header>
        <div className="m-auto w-full max-w-sm space-y-5 py-10">
          <IconSchool className="text-primary dark:text-sidebar-primary" size={36} stroke={1.4} />
          <h1>{t("account.signIn")}</h1>
          <p className="text-muted-foreground">{t("account.chooseSchool")}</p>
          {alert ?? <LoginAlert code={new URLSearchParams(search).get("error")} />}
          <div data-island="login-form">{form ?? <LoginForm search={search} />}</div>
          <div className="text-center">
            <ActionLink href="/competition" variant="secondary">
              {t("account.browse")}
            </ActionLink>
          </div>
        </div>
      </div>
      <div
        className="grid-paper relative hidden overflow-hidden bg-foreground p-12 text-background [--color-border:color-mix(in_oklab,var(--background)_12%,transparent)] lg:grid lg:items-end lg:p-16"
        aria-hidden="true"
      >
        <div className="absolute -right-1/6 top-[6%] aspect-square w-5/6 rounded-full border-[3rem] border-sidebar-primary outline outline-offset-8 outline-sidebar-primary" />
        <div className="relative font-serif text-7xl leading-none font-semibold xl:text-8xl">
          Match
          <br />
          with Us<span className="text-sidebar-primary">.</span>
        </div>
      </div>
    </section>
  );
}
