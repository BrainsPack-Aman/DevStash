/**
 * Auth.js redirect callback. Only URLs on this site are allowed. The home page
 * is what Auth.js falls back to when sign-in has no callbackUrl, so it goes to
 * the dashboard instead. That includes an explicit "/", so sign-out goes to the
 * sign-in page.
 */
export function redirectAfterSignIn({ url, baseUrl }: { url: string; baseUrl: string }): string {
  const dashboard = `${baseUrl}/dashboard`;
  let target: URL;
  try {
    target = new URL(url, baseUrl);
  } catch {
    return dashboard;
  }

  if (target.origin !== baseUrl || target.pathname === "/") {
    return dashboard;
  }
  return target.href;
}
