"""Derive climate context, never performance, from Beck et al. v2 (1991–2020).
Run from the repository root. See README for input files and attribution.
"""
import argparse
import json
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

import numpy as np
import shapefile
from PIL import Image
from shapely.geometry import Polygon, box, shape
from shapely.ops import unary_union

import rasterio
from rasterio.features import geometry_mask, geometry_window
from rasterio.windows import Window

CODES = "- Af Am Aw BWh BWk BSh BSk Csa Csb Csc Cwa Cwb Cwc Cfa Cfb Cfc Dsa Dsb Dsc Dsd Dwa Dwb Dwc Dwd Dfa Dfb Dfc Dfd ET EF".split()
PALETTE = ["000000", "148169", "e7a23b", "94b84f", "5287c5", "9468b4"]
NE = ("Natural Earth 1:10m", "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/")
TP = ("Liu & Zhu (2022)", "https://doi.org/10.5281/zenodo.6432940")
ASIA = ("HydroATLAS v1 · Linke et al. (2019)", "https://doi.org/10.6084/m9.figshare.9890531")
US = ("USGS WBD", "https://www.usgs.gov/national-hydrography/watershed-boundary-dataset")
REF = ("Study extent · 论文范围", "")
MAP = Path("public/map")


def read(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


@lru_cache(None)
def path_geometry(path):
    # Map assets store (longitude, -latitude) in degrees with even-odd fill.
    pieces = []
    for ring in path.split("M")[1:]:
        xs = list(map(float, re.findall(r"-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?", ring)))
        if len(xs) >= 6:
            pieces.append(Polygon(zip(xs[::2], [-y for y in xs[1::2]])).buffer(0))
    pieces.sort(key=lambda g: -g.area)
    result = pieces[0]
    for other in pieces[1:]:
        result = result.symmetric_difference(other)
    return result


def geo(file, key):
    return path_geometry(read(MAP / (file + ".json"))[key]["d"])


def summarize(src, polygon):
    """Cell-centre mask. Spherical cell areas in km², in latitude strips."""
    w = geometry_window(src, [polygon])
    km2 = np.zeros(len(CODES))
    for y in range(int(w.row_off), int(w.row_off + w.height), 384):
        win = Window(w.col_off, y, w.width, min(384, w.row_off + w.height - y))
        t = src.window_transform(win)
        pixels = src.read(1, window=win)
        inside = geometry_mask([polygon], pixels.shape, t, invert=True, all_touched=False)
        edges = t.f + t.e * np.arange(len(pixels)+1)
        weights = 6371.0088**2 * np.radians(t.a) * -np.diff(np.sin(np.radians(edges)))
        km2 += np.bincount(pixels[inside], weights=np.broadcast_to(weights[:, None], inside.shape)[inside], minlength=len(CODES))
    valid = float(sum(km2[1:]))
    if not valid:
        raise ValueError("No classified cells at " + str(polygon.bounds))
    areas = {CODES[k]: round(float(km2[k]), 5) for k in np.argsort(-km2) if k and km2[k]}
    return dict(areas=areas, valid=round(valid, 5), total=round(float(sum(km2)), 5))


def preview(src):
    # Categorical overview only. Never sample it for data cards.
    cells = src.read(1, out_shape=(1800, 3600), resampling=rasterio.enums.Resampling.nearest)
    lut = np.array(["-ABCDE".index(code[0]) for code in CODES], dtype=np.uint8)
    img = Image.fromarray(lut[cells], mode="P")
    img.putpalette(bytes.fromhex("".join(PALETTE)))
    img.save(MAP / "koppen.png", transparency=0, optimize=True)


def natural_earth(folder, keys):
    data = {}
    for layer, field, sub in [("admin_0_countries", "ISO_A2", False), ("admin_1_states_provinces", "iso_3166_2", True)]:
        wanted = {k for k in keys if ("-" in k) == sub}
        if not wanted:
            continue
        with shapefile.Reader(str(folder / ("ne_10m_" + layer + ".zip"))) as sf:
            for row in sf.iterRecords(fields=[field, "region_cod"] if sub else [field]):
                key = row[field].strip("\x00 ")
                if sub and row["region_cod"].replace(".", "-") in {"IT-45", "ES-CT"}:
                    key = row["region_cod"].replace(".", "-")
                if key in wanted:
                    geom = shape(sf.shape(row.oid).__geo_interface__).buffer(0)
                    data[key] = data[key].union(geom) if key in data else geom
    if keys - data.keys():
        raise ValueError("No Natural Earth boundary " + str(keys - data.keys()))
    return data


def calculate(src, args):
    result = {}
    def assign(ids, kind, en, zh, credit, values):
        for key in ids.split():
            if key in result:
                raise ValueError("Conflicting footprints for " + key)
            result[key] = dict(kind=kind, name=[en, zh], source=credit[0], url=credit[1], **values)

    assign("lei-2025 yang-yarlung-2024", "basin", "Yarlung Tsangpo upstream of Nuxia", "雅鲁藏布江 · 奴下站以上",
           ASIA, summarize(src, geo("asia", "nuxia")))
    assign("hong-han-2014", "basin", "Upper Han, Korea", "韩国汉江南北支汇合处以上", ASIA, summarize(src, geo("asia", "han")))
    assign("cho-missouri-2026", "basin", "Missouri · HUC 10", "密苏里河 · HUC 10", US, summarize(src, geo("us-basins", "missouri")))
    assign("gupta-california-2026", "basin", "Sacramento & San Joaquin", "萨克拉门托河与圣华金河", US,
           summarize(src, unary_union([geo("us-basins", k) for k in ["sacramento", "sanJoaquin"]])))
    assign("cuntz-2016", "basin", "12 MOPEX watersheds", "12 个 MOPEX 汇水区合并范围",
           ("USGS NLDI", "https://api.water.usgs.gov/nldi/"), summarize(src, geo("us-basins", "mopex")))
    for feature in read(args.basins)["features"]:
        p = feature["properties"]
        assign(" ".join(p["ids"]), "basin", p["en"], p["zh"], (p["source"], p["url"]),
               summarize(src, shape(feature["geometry"])))

    for ids, key, en, zh in [("donaire-2025", "iberia", "Iberian Peninsula", "伊比利亚半岛"),
                             ("zhang-2024-sa", "southernAfrica", "Africa south of 19°S", "南纬 19° 以南的非洲大陆")]:
        assign(ids, "context", en, zh, NE, summarize(src, geo("regions", key)))

    # Published domain corners and coordinate limits are separate from evaluation masks.
    definitions = Path("src/map-areas.ts").read_text(encoding="utf-8")
    for key, en, zh, ref in [("devanand-2025", "Australia · 4 km", "澳大利亚 · 4 km 模式域", "13836371"),
                            ("bieri-2025", "Amazon · 4 km", "亚马孙 · 4 km 模式域", "13061970")]:
        d = re.search('"' + key + '".*?d:"(M[^"]+)"', definitions).group(1)
        assign(key, "domain", en, zh, ("Zenodo", "https://doi.org/10.5281/zenodo."+ref), summarize(src, path_geometry(d)))
    scopes = read(args.scopes)
    for key, bounds in re.findall(r'"([^"]+)":\{kind:"(?:extent|domain)",shape:box\(\[([^\]]+)', definitions):
        if key not in result and scopes.get(key, {}).get("kind") != "site":
            assign(key, "domain", "Published coordinate limits", "论文经纬度外框", REF,
                   summarize(src, box(*map(float, bounds.split(",")))))
    assign("scherrer-europe-2023 heyvaert-europe-2024", "domain", "European grid extent", "欧洲网格外框",
           REF, summarize(src, box(-11.375, 29.875, 40.125, 71.625)))

    special = {"TP":"plateau", "CN":"CHN", "US-MAIN":"USA", "US-WEST":"western", "US-PAC":"pacific"}
    keys = {key for s in scopes.values() for key in s.get("keys", [])}
    boundaries = natural_earth(args.natural, keys-special.keys())
    for key in keys.intersection(special):
        boundaries[key] = geo("plateau" if key=="TP" else "regions", special[key])
    cache = {}
    for key, spec in scopes.items():
        if key in result:
            continue  # Prefer checked watershed or published bounds over regional context.
        names = spec["en"], spec["zh"]
        if spec["kind"] == "site":
            coords = spec["points"]
            if not coords or not all(-180 <= x < 180 and -90 < y <= 90 for x, y in coords):
                raise ValueError(key)
            points = [[x, y, CODES[int(code[0])] if code[0] else None] for (x, y), code in zip(coords, src.sample(coords))]
            if not any(p[2] for p in points):
                print("Unclassified site", key, coords)
                continue
            assign(key, "site", *names, ("Location · 位置依据", spec.get("source") or ""),
                   dict(points=points, exact=spec.get("exact", False)))
        else:
            ids = tuple(sorted(spec["keys"]))
            if ids not in cache:
                cache[ids] = summarize(src, unary_union([boundaries[k] for k in ids]))
            credit = TP if ids==("TP",) else ("1:4M · 国家基础地理信息系统", "") if ids==("CN",) else NE
            assign(key, "context", *names, credit, cache[ids])
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("raster", type=Path, help="1991_2020/koppen_geiger_0p00833333.tif")
    ap.add_argument("--natural", type=Path, required=True)
    ap.add_argument("--basins", type=Path, required=True)
    ap.add_argument("--scopes", type=Path, default="scripts/kg-scopes.json")
    args = ap.parse_args()
    with rasterio.open(args.raster) as src:
        if ((src.width, src.height, src.nodata) != (43200, 21600, 0) or not src.crs.is_geographic
                or "WGS 84" not in src.crs.to_wkt() or not np.allclose(src.bounds, [-180, -90, 180, 90])):
            raise ValueError("Expected 30 arcsecond Köppen-Geiger data")
        preview(src)
        data = calculate(src, args)
    out = Path("src/kg-data.json")
    out.write_text(json.dumps(dict(sorted(data.items())), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(data), Counter(v["kind"] for v in data.values()), data["lei-2025"])


if __name__ == "__main__":
    main()
