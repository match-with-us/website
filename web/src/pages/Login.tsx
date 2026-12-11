import IconArrowRight from "@tabler/icons-react/icons/IconArrowRight";
import IconSchool from "@tabler/icons-react/icons/IconSchool";
import { useEffect, useState } from "react";
import { Brand, ErrorNotice, Loading } from "@/components/common";
import { OptionsSelect } from "@/components/OptionsSelect";
import { PreferencesControls } from "@/components/PreferencesControls";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { type Provider, safeReturnTo, useMe, useResource } from "@/lib/api";
import { useLocale } from "@/lib/locale";
import { useLoginError } from "@/lib/login-error";

function returnPath() {
  return safeReturnTo(new URLSearchParams(location.search).get("returnTo"));
}
export function Login() {
  const { t, localized } = useLocale();
  const error = useLoginError(new URLSearchParams(location.search).get("error"));
  const providers = useResource<Provider[]>("/auth/providers");
  const [school, setSchool] = useState("");
  const selected = school || providers.data?.[0]?.key;
  const me = useMe();
  useEffect(() => {
    const user = me.data?.user;
    if (user) {
      const dest = returnPath();
      location.replace(user.complete ? dest : `/profile?returnTo=${encodeURIComponent(dest)}`);
    }
  }, [me.data?.user]);
  return (
    <section className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-8 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Brand />
          <div className="flex items-center gap-3">
            <PreferencesControls language />
            <PreferencesControls />
          </div>
        </div>
        <div className="m-auto w-full max-w-sm space-y-5 py-10">
          <IconSchool className="text-primary" size={36} stroke={1.4} />
          <h1>{t("account.signIn")}</h1>
          <p className="text-muted-foreground">{t("account.chooseSchool")}</p>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {providers.error ? (
            <ErrorNotice error={providers.error} />
          ) : providers.isPending ? (
            <Loading />
          ) : providers.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("account.noSchools")}</p>
          ) : (
            <form
              className="grid gap-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (selected)
                  location.assign(
                    "/api/v1/auth/login/" +
                      encodeURIComponent(selected) +
                      "?returnTo=" +
                      encodeURIComponent(returnPath()),
                  );
              }}
            >
              <Field>
                <FieldLabel htmlFor="login-school">{t("account.school")}</FieldLabel>
                <OptionsSelect
                  id="login-school"
                  label={t("account.school")}
                  value={selected ?? ""}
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
          )}
          <a className="inline-flex text-sm underline underline-offset-4" href="/competition">
            {t("account.browse")}
          </a>
        </div>
      </div>
      <div
        className="hidden items-center justify-center border-l bg-muted p-12 lg:flex"
        aria-hidden="true"
      >
        <IconSchool className="size-40 text-muted-foreground/30" stroke={1} />
      </div>
    </section>
  );
}
