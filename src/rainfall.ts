import type { Language } from "./i18n";

export type RainInput = {
  intervalMinutes: number;
  amounts: readonly number[];
};

type EventTiming = RainInput & {
  id: string;
  title: string;
  location: string;
  start: number;
  timeZone: string;
  clockLabel: string;
  precision: number;
};

export type ObservedRainEvent = EventTiming & {
  shortTitle: string;
  context?: string;
  source: {
    label: string;
    url: string;
    credit: string;
    method: string;
    links?: { label: string; url: string }[];
  };
};

export type RainEvent = ObservedRainEvent | (EventTiming & { id: "custom"; source?: undefined; context?: undefined });

// Zhang, Wang & Kong (2026), doi:10.3390/w18192428, S2_hourly_720event.
// Each value is station precipitation in the one-hour interval starting at the corresponding timestamp.
export const zhengzhouEvent: ObservedRainEvent = {
  id: "zhengzhou-2021",
  shortTitle: "Zhengzhou storm (China, 2021)",
  title: "20 July 2021 Zhengzhou storm",
  location: "Zhengzhou National Meteorological Station",
  start: Date.parse("2021-07-20T08:00:00+08:00"),
  timeZone: "Asia/Shanghai",
  clockLabel: "UTC+08:00",
  precision: 1,
  intervalMinutes: 60,
  amounts: [
    10.2, 11.9, 18.2, 7.0, 13.6, 30.6, 12.3, 60.6, 201.9, 48.3, 28.7, 22.5,
    27.7, 25.0, 21.9, 11.1, 13.4, 3.0, 15.3, 17.0, 10.3, 6.1, 4.2, 3.3,
  ],
  source: {
    label: "Zhang et al. (2026), Supplementary Table S2",
    url: "https://doi.org/10.3390/w18192428",
    credit: "Chunxia Zhang, Ziyu Wang and Nana Kong (2026), Water 18(19), 2428. CC BY 4.0.",
    method: "The replay uses 24 hourly observations from the Zhengzhou National Meteorological Station. Timestamps mark interval starts and rainfall amounts are retained as published. The State Council investigation report confirms the 24-hour total and peak hourly intensity.",
    links: [
      { label: "Supplementary data", url: "https://pub.mdpi-res.com/water/water-18-02428/article_deploy/water-18-02428-s001.zip" },
      { label: "State Council investigation report", url: "https://www.mem.gov.cn/gk/sgcc/tbzdsgdcbg/202201/P020220121639049697767.pdf" },
      { label: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
    ],
  },
};

export function rainStats(input: RainInput) {
  let total = 0;
  let peakIndex = 0;
  input.amounts.forEach((amount, index) => {
    total += amount;
    if (amount > input.amounts[peakIndex]) peakIndex = index;
  });
  const intervalHours = input.intervalMinutes / 60;
  return { total, intervalHours, peakIndex, end: intervalHours * input.amounts.length, peakRate: input.amounts[peakIndex] / intervalHours };
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();
const localFormat = (timeZone: string) => {
  const existing = dateFormats.get(timeZone);
  if (existing) return existing;
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  dateFormats.set(timeZone, format);
  return format;
};

export const dateAt = (event: RainEvent, hours: number) => {
  const elapsedSeconds = Math.round(hours * 3600);
  const seconds = elapsedSeconds % 60;
  const minuteStamp = localFormat(event.timeZone).format(event.start + (elapsedSeconds - seconds) * 1000);
  return seconds ? minuteStamp + ":" + String(seconds).padStart(2,"0") : minuteStamp;
};
export const eventPeakTime = (event: RainEvent) => {
  const { peakIndex, intervalHours } = rainStats(event);
  return (peakIndex + 0.5) * intervalHours;
};

function parseTimestamp(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::00)?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) return NaN;
  const [, year, month, day, hour, minute, zone = "+08:00"] = match;
  const base = new Date(year + "-" + month + "-" + day + "T" + hour + ":" + minute + ":00Z");
  if (!Number.isFinite(base.getTime()) || base.toISOString().slice(0,16) !== year + "-" + month + "-" + day + "T" + hour + ":" + minute) return NaN;
  if (zone === "Z") return base.getTime();
  const offsetHour = Number(zone.slice(1,3));
  const offsetMinute = Number(zone.slice(4,6));
  if (offsetHour > 23 || offsetMinute > 59) return NaN;
  const offset = (offsetHour * 60 + offsetMinute) * (zone.startsWith("-") ? -1 : 1);
  return base.getTime() - offset * 60_000;
}

const csvHeaders = { en: ["time", "precip_mm"], zh: ["时间", "降水量_mm"] } as const;

export function parseRainEvent(data: string, name: string): RainEvent {
  // Two fields have no commas in valid input. Accept the quotes added by spreadsheet CSV exporters.
  const rows = data.replace(/^\uFEFF/,"").trimEnd().split(/\r\n|\n|\r/);
  const cells = (row: string) => row.split(",").map(field => field.trim().replace(/^"([^"]*)"$/, "$1"));
  const header = cells(rows[0]);
  if (header.length !== 2 || !Object.values(csvHeaders).some(columns => columns.every((column, index) => column === header[index]))) {
    throw new Error("Use the template header time,precip_mm.");
  }
  if (rows.length < 3) throw new Error("Provide at least two consecutive records to determine the sampling interval.");
  if (rows.length > 10_081) throw new Error("Limit the event window to seven days.");
  const dates: number[] = [];
  const amounts: number[] = [];
  rows.slice(1).forEach((row,index)=>{
    const [time, precip, ...extra] = cells(row);
    if (extra.length || !time || !precip) throw new Error("Row "+(index+2)+" needs a timestamp and a rainfall amount. Use 0 for a measured dry interval. Check any missing records before importing.");
    const date = parseTimestamp(time);
    if (!Number.isFinite(date)) throw new Error("Row "+(index+2)+" has an invalid timestamp. Use YYYY-MM-DD HH:mm for the start of the interval.");
    const amount = Number(precip);
    if (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(precip) || !Number.isFinite(amount)) {
      throw new Error("Row "+(index+2)+" needs a nonnegative rainfall amount in mm.");
    }
    dates.push(date);
    amounts.push(amount);
  });
  const step = dates[1] - dates[0];
  if (step <= 0 || dates.some((date,index) => date !== dates[0]+step*index)) {
    throw new Error("Use consecutive, equally spaced timestamps in chronological order. Check for duplicates, missing records, or irregular intervals.");
  }
  const intervalMinutes = step / 60_000;
  if (intervalMinutes * amounts.length > 10_080) throw new Error("Limit the event window to seven days.");
  if (!Number.isFinite(amounts.reduce((sum,value)=>sum+value,0)) || amounts.some(value=>!Number.isFinite(value*60/intervalMinutes))) {
    throw new Error("Rainfall exceeds the numeric range. Check the units and values.");
  }
  return {
    id:"custom",
    title:name.replace(/\.csv$/i,"").slice(0,80) || "Imported rainfall event",
    location:"Station and provenance unverified",
    start:dates[0],
    timeZone:"Asia/Shanghai",
    clockLabel:"UTC+08:00",
    precision:2,
    intervalMinutes,
    amounts,
  };
}

export function rainCsv(event: RainEvent, language: Language = "en") {
  return "\uFEFF" + csvHeaders[language].join(",") + "\r\n" + event.amounts.map((amount,index) => {
    const start = new Date(event.start + 60_000 * event.intervalMinutes * index).toISOString().slice(0,16);
    return start + "Z," + amount;
  }).join("\r\n") + "\r\n";
}

export function rainfallTemplate(language: Language = "en") {
  return "\uFEFF" + csvHeaders[language].join(",") + "\r\n2025-01-01 08:00,0\r\n2025-01-01 09:00,12.5\r\n2025-01-01 10:00,4.2\r\n";
}
