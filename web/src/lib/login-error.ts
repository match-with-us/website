import { useLocale } from "./locale";

export function useLoginError(code: string | null) {
  const { t } = useLocale();
  if (code === null || code === "denied" || code === "expired_login") return null;
  switch (code) {
    case "invalid_login_state":
    case "provider_unavailable":
    case "identity_verification_failed":
      return t(`account.${code}`);
    default:
      return t("account.interrupted");
  }
}
