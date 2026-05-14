

export const KENYA_TZ = "Africa/Nairobi";

const defaultOptions: Intl.DateTimeFormatOptions = {
  timeZone: KENYA_TZ,
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
};


export function formatInKenya(
  date: Date | string | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (date == null) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", { ...defaultOptions, ...options }).format(d);
}


export function formatInKenyaForDateTimeLocal(date: Date): string {
  const d = new Date(date);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: KENYA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}


export function parseKenyaDateTimeToISO(localStr: string): string {
  if (!localStr) return "";
  
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(localStr)) return "";
  return new Date(localStr + "+03:00").toISOString();
}


export function parseUTC(isoOrNaive: string | null | undefined): Date | null {
  if (isoOrNaive == null || isoOrNaive === "") return null;
  const s = isoOrNaive.trim();
  if (!s) return null;
  const withZ = /Z|[+-]\d{2}:?\d{2}$/.test(s) ? s : s.replace(/\.\d+$/, "") + "Z";
  const d = new Date(withZ);
  return Number.isNaN(d.getTime()) ? null : d;
}
