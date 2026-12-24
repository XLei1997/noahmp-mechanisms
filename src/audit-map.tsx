import { useMemo, useState } from "react";
import type { AuditRow } from "./audit";
import { useTranslation } from "./i18n";
import type { Study } from "./study-data";
import WorldMap from "./world-map";

type Props = {
  rows: AuditRow[];
  current?: AuditRow;
  onSelect: (n: number) => void;
};
type Place = { id: string; lon: number; lat: number; papers: AuditRow[]; items: Study[] };

// WorldMap counts unique paper IDs across clustered pins and looks up outlines by
// study ID. A separate namespace prevents an approximate pin inheriting an outline.
function mapStudy(row: AuditRow): Study {
  return {
    id: "audit-" + row.n, title: row.title, cite: row.author, year: row.year,
    doi: row.doi, region: row.region, processes: [], schemes: [],
    design: ["", ""], finding: ["", ""], scope: ["", ""], tryIt: ["", ""],
  };
}

function indexPlaces(rows: AuditRow[]) {
  const places = new Map<string, Place>();
  const byPaper = new Map<number, Place>();
  for (const row of rows) {
    const { lon, lat } = row;
    if (lon == null || lat == null || !Number.isFinite(lon) || !Number.isFinite(lat)
      || Math.abs(lon) > 180 || Math.abs(lat) > 90 || byPaper.has(row.n)) continue;
    const id = lon + "," + lat;
    let place = places.get(id);
    if (!place) {
      place = { id, lon, lat, papers: [], items: [] };
      places.set(id, place);
    }
    place.papers.push(row);
    place.items.push(mapStudy(row));
    byPaper.set(row.n, place);
  }
  return { places, byPaper };
}

export function AuditMap({ rows, current, onSelect }: Props) {
  const { t, language } = useTranslation();
  const i = language === "zh" ? 1 : 0;
  const { places, byPaper } = useMemo(() => indexPlaces(rows), [rows]);
  const active = current && byPaper.get(current.n);
  const [focus, setFocus] = useState({ id: "", count: 0 });
  const markers = useMemo(() => Array.from(places.values(), place => ({
    id: place.id, lon: place.lon, lat: place.lat, items: place.items,
    label: (place === active && current ? current : place.papers[0]).region[i],
    count: place.papers.length,
  })), [places, active, current, i]);

  if (!places.size) return <div className="wm-reading" role="status">
    {t("No representative points for these results. Papers are still available in the list.",
      "当前结果没有可标注的代表点，仍可在列表中查阅论文。")}
  </div>;

  // WorldMap expands blue clusters by zooming. Keep coincident coordinates on
  // one pin, and offer a keyboard-accessible shortcut to adjacent pins as well.
  const nearby = active ? Array.from(places.values()).filter(place =>
    place !== active && Math.hypot(place.lon - active.lon, place.lat - active.lat) <= 1
  ).flatMap(place => place.papers) : [];
  function select(n: number) {
    const place = byPaper.get(n);
    if (!place) return;
    setFocus(previous => ({ id: place.id, count: previous.count + 1 }));
    onSelect(n);
  }
  function option(row: AuditRow) {
    return <option key={row.n} value={row.n}>
      {row.author} ({row.year}) · {row.region[i]} · {row.title}
    </option>;
  }
  return <div>
    <p className="wm-scope" style={{ margin: "0 0 10px" }}>
      {t("Pins approximate study locations. Boundaries are unconfirmed. Select a blue cluster to zoom in.",
        "点位仅示意研究区域，边界待确认。点击蓝色聚合点放大。")}
    </p>
    <WorldMap markers={markers} active={active?.id ?? ""}
      study={active && current ? mapStudy(current) : undefined}
      focus={focus.id === active?.id ? focus.count : active ? 1 : 0}
      onSelect={id => {
        const place = places.get(id);
        if (place) select(place === active && current ? current.n : place.papers[0].n);
      }}>
      {current && !active && <div className="wm-reading" role="status">
        {t("This paper has no pin in the current view.", "当前论文在本次结果中没有标注点。")}
      </div>}
      {active && active.papers.length + nearby.length > 1 && <label className="wm-picker">
        <span>{nearby.length ? t("Papers at this pin and nearby", "此点及邻近点的论文")
          : t("Papers at this pin", "同一标注点的论文")}</span>
        <select value={current?.n} onChange={event => select(Number(event.target.value))}>
          <optgroup label={t("This pin", "当前标注点")}>{active.papers.map(option)}</optgroup>
          {nearby.length > 0 && <optgroup label={t("Nearby pins", "附近标注点")}>
            {nearby.map(option)}
          </optgroup>}
        </select>
      </label>}
    </WorldMap>
  </div>;
}
