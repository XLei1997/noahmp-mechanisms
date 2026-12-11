import type { ObservedRainEvent } from "./rainfall";

const dwd = "https://opendata.dwd.de/climate_environment/CDC";
const hourly = dwd + "/observations_germany/climate/hourly/precipitation";
const tenMinute = dwd + "/observations_germany/climate/10_minutes/precipitation";

// DWD CDC, station 02968, nominal UTC reference rows 2021071323 through 2021071422.
// The corresponding measured intervals end at :50 UTC, ten minutes before the hourly reference.
export const europeEvent: ObservedRainEvent = {
  id: "germany-2021",
  shortTitle: "Western Germany storm (2021)",
  title: "14 July 2021 western Germany storm",
  location: "Cologne-Stammheim, Germany · DWD station 02968",
  start: Date.parse("2021-07-13T21:50:00Z"),
  timeZone: "Europe/Berlin",
  clockLabel: "CEST · UTC+02:00",
  precision: 1,
  intervalMinutes: 60,
  amounts: [
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.8, 2.3, 18.2, 13.8, 4.7, 11.1,
    5.5, 9.0, 6.1, 6.1, 14.9, 8.4, 14.1, 32.7, 8.4, 0.5, 0.0, 0.0,
  ],
  context: "Prolonged heavy rainfall associated with the low-pressure system Bernd contributed to severe flooding in western Germany and neighboring countries.",
  source: {
    label: "DWD CDC hourly station archive",
    url: hourly + "/historical/stundenwerte_RR_02968_20081201_20240902_hist.zip",
    credit: "Deutscher Wetterdienst (DWD), Climate Data Center. Hourly station observations of precipitation for Germany, station 02968. CC BY 4.0.",
    method: "Uses hourly R1 totals in mm from 24 successive records. The nominal UTC reference times run from 2021071323 to 2021071422. The replay uses intervals ending at :50 UTC, verified against the same station’s 10-minute observations. Hourly amounts are retained as published, including recorded zeros. All rows have QN_8 = 3, which denotes automatic quality control and correction. Precipitation-form flags are unavailable for these rows.",
    links: [
      { label: "DWD hourly dataset description", url: hourly + "/DESCRIPTION_obsgermany_climate_hourly_precipitation_en.pdf" },
      { label: "DWD 10-minute archive for timing check", url: tenMinute + "/historical/10minutenwerte_nieder_02968_20200101_20240902_hist.zip" },
      { label: "DWD terms (CC BY 4.0)", url: dwd + "/Terms_of_use.pdf" },
      { label: "Flood event analysis (Mohr et al., 2023)", url: "https://doi.org/10.5194/nhess-23-525-2023" },
    ],
  },
};
