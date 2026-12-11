import type { ObservedRainEvent } from "./rainfall";

const hourlyArchive = "https://www.ncei.noaa.gov/pub/data/uscrn/products/hourly02";
const droughtArchive = "https://droughtmonitor.unl.edu/data/shapefiles_m";

function stationSource(year: number, stationFile: string, firstMap: string, lastMap: string): ObservedRainEvent["source"] {
  return {
    label: "NOAA USCRN Hourly02 station record",
    url: hourlyArchive + "/" + year + "/CRNH0203-" + year + "-" + stationFile + ".txt",
    credit: "NOAA National Centers for Environmental Information, U.S. Climate Reference Network (CC0 1.0). Cite Diamond et al. (2013). Drought classifications are from the U.S. Drought Monitor (NDMC, USDA and NOAA).",
    method: "The replay retains 168 consecutive quality-controlled hourly precipitation totals from the P_CALC field in millimeters, including reported zeros. It converts each observation’s UTC hour end to the preceding hour start in local daylight time. Drought classifications come from intersecting the station’s published coordinates with the start and end weekly map polygons.",
    links: [
      { label: "Precipitation fields and time conventions", url: hourlyArchive + "/README.txt" },
      { label: "USCRN data citation", url: "https://www.ncei.noaa.gov/access/crn/publications.html" },
      { label: "USCRN data license", url: "https://catalog.data.gov/dataset/united-states-climate-reference-network-uscrn-quality-controlled-datasets" },
      { label: "U.S. Drought Monitor map at start (GIS download)", url: droughtArchive + "/USDM_" + firstMap + "_M.zip" },
      { label: "U.S. Drought Monitor map at end (GIS download)", url: droughtArchive + "/USDM_" + lastMap + "_M.zip" },
    ],
  };
}

export const observedDroughtEvents: readonly ObservedRainEvent[] = [
  // WBAN 53150 (37.76, -119.82), observation hour ends 2014-07-15T08:00Z through 2014-07-22T07:00Z.
  // NOAA station file SHA-256 at extraction: 76c55aa339c66633630d21f7be6a51ffcda5b80e4714cd5f7b51083f541cf124
  {
    id: "california-drought-2014",
    shortTitle: "California drought (2014)",
    title: "Rainfall during the California drought, July 2014",
    location: "USCRN CA Yosemite Village 12 W, California (WBAN 53150)",
    start: Date.parse("2014-07-15T00:00:00-07:00"),
    intervalMinutes: 60,
    timeZone: "America/Los_Angeles",
    clockLabel: "PDT · UTC−07:00",
    precision: 1,
    amounts: [
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.3, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      12.4, 1.4, 0.7, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    ],
    source: stationSource(2014, "CA_Yosemite_Village_12_W", "20140715", "20140722"),
    context: "The U.S. Drought Monitor classified this station location as exceptional drought (D4) on July 15 and 22, 2014. The seven-day record captures local rainfall during the regional drought.",
  },
  // WBAN 23907 (30.62, -98.08), observation hour ends 2011-10-04T06:00Z through 2011-10-11T05:00Z.
  // NOAA station file SHA-256 at extraction: 894395965da1c6b4ae0e0db4a9408d500fde44c66aeb2f9dba3f233d5920abec
  {
    id: "texas-drought-2011",
    shortTitle: "Texas drought (2011)",
    title: "Rainfall during the Texas drought, October 2011",
    location: "USCRN TX Austin 33 NW, Texas (WBAN 23907)",
    start: Date.parse("2011-10-04T00:00:00-05:00"),
    intervalMinutes: 60,
    timeZone: "America/Chicago",
    clockLabel: "CDT · UTC−05:00",
    precision: 1,
    amounts: [
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.1, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.0, 0.0,
      0.3, 0.0, 0.0, 0.5, 0.0, 0.6, 6.2, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 2.5, 7.4, 20.7, 27.6, 5.9, 4.1, 1.5, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    ],
    source: stationSource(2011, "TX_Austin_33_NW", "20111004", "20111011"),
    context: "The U.S. Drought Monitor classified this station location as exceptional drought (D4) on October 4 and 11, 2011. The seven-day record captures local rainfall during the regional drought.",
  },
  // WBAN 94995 (40.85, -96.57), observation hour ends 2012-07-24T06:00Z through 2012-07-31T05:00Z.
  // NOAA station file SHA-256 at extraction: 1d033271ec6626bed88dd8db2ec9a9966b2f86b5b4b0abe4aefadde05942bb8e
  {
    id: "central-plains-drought-2012",
    shortTitle: "Central Plains drought (2012)",
    title: "Rainfall during the Central Plains drought, July 2012",
    location: "USCRN NE Lincoln 8 ENE, Nebraska (WBAN 94995)",
    start: Date.parse("2012-07-24T00:00:00-05:00"),
    intervalMinutes: 60,
    timeZone: "America/Chicago",
    clockLabel: "CDT · UTC−05:00",
    precision: 1,
    amounts: [
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.4, 1.4,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.4, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
      0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    ],
    source: stationSource(2012, "NE_Lincoln_8_ENE", "20120724", "20120731"),
    context: "The U.S. Drought Monitor classified this station location as severe drought (D2) on July 24 and 31, 2012. The seven-day record captures local rainfall during the regional drought.",
  },
];
