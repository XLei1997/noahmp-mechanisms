export type RainInput = {
  intervalMinutes: number;
  amounts: readonly number[];
};

export type RainEvent = RainInput & {
  id: "zhengzhou-2021" | "custom";
  title: string;
  location: string;
  start: number;
};

export const eventSource = {
  paper: "https://www.mdpi.com/2073-4441/18/19/2428",
  supplement: "https://pub.mdpi-res.com/water/water-18-02428/article_deploy/water-18-02428-s001.zip",
  report: "https://www.mem.gov.cn/xw/bndt/202201/t20220121_407135.shtml",
};

// Zhang, Wang & Kong (2026), doi:10.3390/w18192428, S2_hourly_720event.
// Each value is station precipitation in the one-hour interval starting at the corresponding timestamp.
export const zhengzhouEvent: RainEvent = {
  id: "zhengzhou-2021",
  title: "2021 年郑州「7·20」暴雨",
  location: "郑州国家气象站",
  start: Date.parse("2021-07-20T08:00:00+08:00"),
  intervalMinutes: 60,
  amounts: [
    10.2, 11.9, 18.2, 7.0, 13.6, 30.6, 12.3, 60.6, 201.9, 48.3, 28.7, 22.5,
    27.7, 25.0, 21.9, 11.1, 13.4, 3.0, 15.3, 17.0, 10.3, 6.1, 4.2, 3.3,
  ],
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

const chinaDateTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const dateAt = (event: RainEvent, hours: number) => {
  const elapsedSeconds = Math.round(hours * 3600);
  const seconds = elapsedSeconds % 60;
  const minuteStamp = chinaDateTime.format(event.start + (elapsedSeconds - seconds) * 1000);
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

export function parseRainEvent(data: string, name: string): RainEvent {
  // Two fields have no commas in valid input. Accept the quotes added by spreadsheet CSV exporters.
  const rows = data.replace(/^\uFEFF/,"").trimEnd().split(/\r\n|\n|\r/);
  const cells = (row: string) => row.split(",").map(field => field.trim().replace(/^"([^"]*)"$/, "$1"));
  const header = cells(rows[0]);
  if (header.length!==2 || header[0]!=="time" || header[1]!=="precip_mm") throw new Error("请使用模板列名 time,precip_mm。");
  if (rows.length < 3) throw new Error("至少需要两个连续时间段，以确认采样间隔。");
  if (rows.length > 10_081) throw new Error("一次可演示最多 7 天，请截取事件窗口。");
  const dates: number[] = [];
  const amounts: number[] = [];
  rows.slice(1).forEach((row,index)=>{
    const [time, precip, ...extra] = cells(row);
    if (extra.length || !time || !precip) throw new Error("第 "+(index+2)+" 行需填写时间和雨量。缺测请先核实，实测无雨可填 0。");
    const date = parseTimestamp(time);
    if (!Number.isFinite(date)) throw new Error("第 "+(index+2)+" 行时间无效。请用 YYYY-MM-DD HH:mm 表示时段起点。");
    const amount = Number(precip);
    if (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(precip) || !Number.isFinite(amount)) {
      throw new Error("第 "+(index+2)+" 行雨量应为非负数，单位 mm。");
    }
    dates.push(date);
    amounts.push(amount);
  });
  const step = dates[1] - dates[0];
  if (step <= 0 || dates.some((date,index) => date !== dates[0]+step*index)) {
    throw new Error("请按时间升序填写连续且等间隔的记录。重复、缺测或不规则时间段需要先核实。");
  }
  const intervalMinutes = step / 60_000;
  if (intervalMinutes * amounts.length > 10_080) throw new Error("一次可演示最多 7 天，请截取事件窗口。");
  if (!Number.isFinite(amounts.reduce((sum,value)=>sum+value,0)) || amounts.some(value=>!Number.isFinite(value*60/intervalMinutes))) {
    throw new Error("雨量超出数值范围，请核实单位。");
  }
  return {
    id:"custom",
    title:name.replace(/\.csv$/i,"").slice(0,80) || "导入的降雨事件",
    location:"站点与出处请按原文件记录",
    start:dates[0],
    intervalMinutes,
    amounts,
  };
}

export function rainCsv(event: RainEvent) {
  const hours = event.intervalMinutes/60;
  return "\uFEFFtime,precip_mm\r\n" + event.amounts.map((amount,index) => dateAt(event,index*hours)+","+amount).join("\r\n") + "\r\n";
}

export const importTemplate = "\uFEFFtime,precip_mm\r\n2025-01-01 08:00,0\r\n2025-01-01 09:00,12.5\r\n2025-01-01 10:00,4.2\r\n";
