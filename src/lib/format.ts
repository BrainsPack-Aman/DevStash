const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatLongDate(isoDate: string): string {
  return LONG_DATE.format(new Date(isoDate));
}

export function formatShortDate(isoDate: string): string {
  return SHORT_DATE.format(new Date(isoDate));
}
