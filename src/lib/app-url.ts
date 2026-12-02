const DEV_URL = "http://localhost:3000";

/**
 * The app's public address, for links in emails. It comes from configuration
 * because the request's Host header can be set by whoever sends the request.
 */
export function getAppUrl(): string {
  const url = process.env.APP_URL;
  if (url) {
    return url;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_URL is not set.");
  }
  return DEV_URL;
}
