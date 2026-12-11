import type { ObservedRainEvent } from "./rainfall";

const hourlyArchive = "https://www.ncei.noaa.gov/pub/data/uscrn/products/hourly02";
const hurricaneReport = "https://www.nhc.noaa.gov/data/tcr/AL092017_Harvey.pdf";

// USCRN Hourly02, WBAN 23906, column P_CALC in millimeters.
// Select records ending 2017-08-25 18:00 through 2017-08-27 17:00 UTC, inclusive.
// The replay places each reported total at the start of the preceding hour.
export const usEvent: ObservedRainEvent = {
  id: "harvey-2017",
  shortTitle: "Hurricane Harvey (United States, 2017)",
  title: "Hurricane Harvey rainfall, August 2017",
  location: "USCRN TX Port Aransas 32 NNE, coastal Texas (WBAN 23906)",
  start: Date.parse("2017-08-25T12:00:00-05:00"),
  intervalMinutes: 60,
  timeZone: "America/Chicago",
  clockLabel: "CDT · UTC−05:00",
  precision: 1,
  amounts: [
    5.1, 3.4, 12.3, 22.6, 3.8, 8.4, 14.4, 12.4, 12.9, 14.5, 15.0, 13.5,
    11.1, 15.2, 18.5, 23.5, 18.3, 11.5, 14.7, 15.6, 15.9, 7.7, 0.5, 2.9,
    3.8, 8.5, 4.5, 5.2, 0.2, 0.0, 0.0, 0.2, 1.5, 0.4, 0.0, 0.0,
    0.4, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.3, 0.0, 0.0, 0.0,
  ],
  source: {
    label: "NOAA USCRN Hourly02 station file",
    url: hourlyArchive + "/2017/CRNH0203-2017-TX_Port_Aransas_32_NNE.txt",
    credit: "NOAA National Centers for Environmental Information, U.S. Climate Reference Network (CC0 1.0). Network reference: Diamond et al. (2013).",
    method: "Uses 48 consecutive quality-controlled P_CALC rainfall totals in millimeters. Each source timestamp marks the end of an hour. Replay timestamps mark its start in Central Daylight Time. All 48 totals are available, including 14 reported zero-rain hours.",
    links: [
      { label: "Hourly data documentation", url: hourlyArchive + "/README.txt" },
      { label: "USCRN data citation", url: "https://www.ncei.noaa.gov/access/crn/publications.html" },
      { label: "Data license", url: "https://catalog.data.gov/dataset/united-states-climate-reference-network-uscrn-quality-controlled-datasets" },
      { label: "NOAA Hurricane Harvey report", url: hurricaneReport },
    ],
  },
  context: "The selected window spans Harvey's first landfall and the following hours at a coastal Texas station near the landfall location.",
};
