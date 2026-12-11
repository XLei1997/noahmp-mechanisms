import type { ObservedRainEvent } from "./rainfall";

export const pacificEvent: ObservedRainEvent = {
  id: "hagibis-2019",
  shortTitle: "Typhoon Hagibis (Japan, 2019)",
  title: "Typhoon Hagibis at Hakone",
  location: "Hakone AMeDAS, Kanagawa Prefecture, Japan",
  start: Date.parse("2019-10-12T00:00:00+09:00"),
  timeZone: "Asia/Tokyo",
  clockLabel: "JST · UTC+09:00",
  precision: 1,
  intervalMinutes: 60,
  amounts: [
    9.0, 6.0, 18.0, 18.0, 32.0, 40.0, 45.0, 39.5, 51.5, 53.5, 74.5, 58.5,
    78.5, 72.5, 47.0, 53.0, 44.5, 52.5, 76.5, 48.5, 3.0, 1.0, 0.0, 0.0,
  ],
  context: "The replay covers 12 October 2019 and uses fixed clock hours. JMA also reported 85.0 mm in the moving one-hour window ending at 19:21 JST.",
  source: {
    label: "JMA hourly precipitation · Hakone, 12 October 2019",
    url: "https://www.data.jma.go.jp/stats/etrn/view/hourly_a1.php?block_no=0390&day=12&month=10&prec_no=46&view=p1&year=2019",
    credit: "Created by Noah-MP Process Lab from Japan Meteorological Agency (JMA) Hakone AMeDAS observations. Public Data License 1.0.",
    method: "The lab transcribed 24 consecutive unflagged precipitation totals in mm. Published hour-ending labels 01–24 JST were represented as interval starts. All amounts are retained, including both reported 0.0 mm values. At the 0.5 mm reporting resolution, 0.0 mm may include trace rainfall.",
    links: [
      { label: "JMA observation times", url: "https://www.data.jma.go.jp/stats/data/mdrr/man/nikkai.html" },
      { label: "JMA quality symbols and trace amounts", url: "https://www.data.jma.go.jp/stats/data/mdrr/man/remark.html" },
      { label: "JMA Hagibis event report", url: "https://www.data.jma.go.jp/stats/data/bosai/report/2019/20191012/pdf/2019_3_yokohama_1.pdf#page=15" },
      { label: "JMA terms of use", url: "https://www.jma.go.jp/jma/en/copyright.html" },
      { label: "Public Data License 1.0", url: "https://www.digital.go.jp/en/resources/open_data/public_data_license_v1.0" },
    ],
  },
};
