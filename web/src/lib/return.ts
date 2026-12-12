export function safeReturnTo(input: string | null): string {
  if (!input) return "/dashboard";
  if (!input.startsWith("/") || input.startsWith("//") || input.includes("\\")) return "/";
  if (/\p{Cc}/u.test(input)) return "/";
  try {
    const target = new URL(input, "https://local.invalid");
    // Dot-segment normalization and percent decoding can both expose a leading //.
    const path = decodeURIComponent(target.pathname);
    if (path.startsWith("//") || path.includes("\\") || /\p{Cc}/u.test(path)) return "/";
    if (path === "/login" || path === "/login/") return "/dashboard";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/";
  }
}
