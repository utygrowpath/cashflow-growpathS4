const EVENT_TIME_ZONE = "Asia/Jakarta";

export function getWibDateAndHour(value: string): { date: string; hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: EVENT_TIME_ZONE,
  }).formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "00";
  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    hour: `${part("hour")}:00`,
    minute: part("minute"),
  };
}

export function formatEventDate(date: string, options: Intl.DateTimeFormatOptions = {}) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
    ...options,
  }).format(parsed);
}

export function formatEventDayLabel(date: string): string {
  return formatEventDate(date, { weekday: "long" });
}
