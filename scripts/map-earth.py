"""Make site-ready map layers from Natural Earth ZIPs. No GIS dependency in the browser.

Run with Python 3.9+, pyshp, pyproj and shapely. Supply the national boundary
shapefile and an optional Natural Earth cache directory.
See README for scale, versions and geographic limitations.
"""
import io
import json
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from urllib.request import urlretrieve

import shapefile
from china_boundary import read_china
from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import unary_union

root = Path(__file__).resolve().parents[1]
if len(sys.argv) < 2:
    sys.exit("Usage: python scripts/map-earth.py <national-boundary.shp> [cache]")
cache = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "node_modules" / ".cache" / "earth"
dest = root / "public" / "map"
cache.mkdir(parents=True, exist_ok=True)
dest.mkdir(parents=True, exist_ok=True)


def features(name, version, scale="10m"):
    stem = "ne_" + scale + "_" + name
    archive = cache / (stem + ".zip")
    if not zipfile.is_zipfile(archive):
        folder = "cultural" if name.startswith("admin_") else "physical"
        urlretrieve(f"https://naturalearth.s3.amazonaws.com/{scale}_{folder}/{archive.name}", archive)
    with zipfile.ZipFile(archive) as z:
        assert z.read(stem + ".VERSION.txt").decode().strip() == version
        reader = shapefile.Reader(**{e: io.BytesIO(z.read(stem + "." + e)) for e in ("shp", "shx", "dbf")})
        for item in reader.iterShapeRecords():
            if item.shape.shapeType != shapefile.NULL:
                yield item.record, item.shape


def parts(g):
    if g.is_empty:
        return
    if g.geom_type in ("LineString", "Polygon"):
        yield g
    elif hasattr(g, "geoms"):
        for sub in g.geoms:
            yield from parts(sub)


def path(g, compact=True):
    # The tiled background uses delta coordinates in hundredths of a degree.
    # Area boundaries instead use plain longitude and negative latitude.
    out = []
    for item in parts(g):
        poly = isinstance(item, Polygon)
        for ring in ([item.exterior, *item.interiors] if poly else [item]):
            coords = list(ring.coords)
            if poly:
                coords.pop()
            if len(coords) < (3 if poly else 2):
                continue
            if compact:
                points = [(round(x*100), round(-y*100)) for x, y in coords]
                x, y = points[0]
                deltas = [f"{a-x} {b-y}" for (x, y), (a, b) in zip(points, points[1:]) if x != a or y != b]
                if len(deltas) < (2 if poly else 1):
                    continue
                out.append(f"M{x} {y}l" + " ".join(deltas))
            else:
                out.append("M" + " ".join(f"{round(x, 3)} {round(-y, 3)}" for x, y in coords))
            if poly:
                out.append("Z")
    return "".join(out)


def save(key, obj):
    out = dest / (key + ".json")
    out.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False)+"\n", encoding="utf-8")
    print(key, out.stat().st_size)


areas = {}
tiles = defaultdict(lambda: defaultdict(list))
overview = defaultdict(list)


def region(key, geom):
    g = geom.simplify(.022, preserve_topology=True)
    areas[key] = {"bbox": [round(i, 4) for i in g.bounds], "d": path(g, False)}


def tile(x, y):
    return f"ne-{x}-{y}"


def label(kind, record, x, y, span):
    en = (record.name_en.strip("\0") or record.name.strip("\0"))
    zh = record.name_zh.strip("\0") or en
    if not en or not -180 <= x < 180 or not -90 <= y < 90:
        return
    if kind == "water":
        if en == "Yarlung":
            en = "Yarlung Tsangpo"
        zh = {"密蘇里河": "密苏里河", "科羅拉多河": "科罗拉多河", "漢江": "汉江"}.get(zh, zh)
    key = tile(int((x+180)//60), int((y+90)//60))
    tiles[key]["labels"].append([kind, round(x, 3), round(y, 3), round(span, 2), en, zh])


def add(layer, geom, tolerance, small=False):
    for g in parts(geom):
        w, s, e, n = g.bounds
        if max(e-w, n-s) < (.012 if layer.startswith("cn") else .065):
            continue
        if small and max(e-w, n-s) > .55:
            overview[layer].append(path(g.simplify(.21, preserve_topology=False)))
        simple = g.simplify(tolerance, preserve_topology=False)
        if simple.is_empty:
            continue
        # Slight overlap of land polygons prevents hairline gaps between tiles.
        pad = .025 if layer in ("land", "lakes") else 0
        for x in range(max(0, int((w+180)//60)), min(6, int((e+180)//60)+1)):
            for y in range(max(0, int((s+90)//60)), min(3, int((n+90)//60)+1)):
                left, bottom = x*60-180, y*60-90
                clip = box(left-pad, bottom-pad, left+60+pad, bottom+60+pad)
                if not clip.intersects(simple):
                    continue
                segment = simple if clip.covers(simple) else simple.intersection(clip)
                tiles[tile(x, y)][layer].append(path(segment))


cn, mainland, offshore, islands = read_china(sys.argv[1])
# Closed land polygons are the only features with a fill. Offshore lines also
# determine framing, so fitting the study does not crop the southern segments.
region("CHN", cn)
areas["CHN"]["bbox"][1] = round(offshore.bounds[1], 4)
areas["cnOffshore"] = {"bbox": [round(v,4) for v in offshore.bounds], "d": path(offshore.simplify(.01), False)}
add("cnBoundary", cn.boundary, .012, True)
add("cnOffshore", offshore, .008, True)
add("cnIslands", islands, .006)

for r, f in features("land", "4.1.0", "50m"):
    add("land", shape(f.__geo_interface__), .025)
for r, f in features("lakes", "5.0.0"):
    add("lakes", shape(f.__geo_interface__), .022, r.scalerank <= 3)
for r, f in features("rivers_lake_centerlines", "5.0.0"):
    g = shape(f.__geo_interface__)
    add("rivers" if r.scalerank <= 5 else "streams", g, .019, r.scalerank <= 5)
    if g.length > 1 and r.scalerank <= 7:
        center = g.interpolate(.5, normalized=True)
        label("water", r, center.x, center.y, g.length)
for r, f in features("admin_0_boundary_lines_land", "5.1.0"):
    if "CHN" in (r.ADM0_A3_L.strip("\0"), r.ADM0_A3_R.strip("\0")):
        continue
    g = shape(f.__geo_interface__)
    if g.intersects(mainland):
        g = g.difference(mainland)
    add("borders", g, .026, True)
for r, f in features("admin_1_states_provinces_lines", "5.1.0"):
    g = shape(f.__geo_interface__)
    if r.ADM0_A3.strip("\0") == "CHN":
        g = g.intersection(cn)
    elif g.intersects(mainland):
        g = g.difference(mainland)
    add("states", g, .036, True)

for r, f in features("geography_regions_polys", "5.0.0"):
    if r.NAME_EN.strip("\0") == "Iberian Peninsula":
        region("iberia", shape(f.__geo_interface__))

# Census West, contiguous states only. Context for distributed station samples.
west = {}
for r, f in features("admin_1_states_provinces", "5.1.1"):
    code = r.iso_3166_2.strip("\0")
    w, s, e, n = f.bbox
    if r.longitude is not None and r.latitude is not None and e-w > 1.3 and n-s > .8:
        label("states", r, r.longitude, r.latitude, e-w)
    if code == "SD-GD":
        region(code, shape(f.__geo_interface__))
    if code in "US-WA US-OR US-CA US-AZ US-CO US-ID US-MT US-NV US-NM US-UT US-WY".split():
        west[code] = shape(f.__geo_interface__)
assert len(west) == 11
region("western", unary_union(list(west.values())))
region("pacific", unary_union([west[k] for k in ("US-WA","US-OR","US-CA")]))

africa = []
for r, f in features("admin_0_countries", "5.1.1"):
    country = r.ADM0_A3.strip("\0")
    if country == "USA":
        g = shape(f.__geo_interface__).intersection(box(-126, 24, -65, 50))
        region("usSplit", g.intersection(LineString([(-100, 25), (-100, 50)])))
        region(country, g)
    if r.CONTINENT.strip("\0") == "Africa" and f.bbox[1] < -19:
        africa.extend(p for p in parts(shape(f.__geo_interface__)) if p.bounds[1] < -19)
# Mainland south of 19 S. Exclude offshore islands.
region("southernAfrica", max(parts(unary_union(africa).intersection(box(0, -50, 55, -19))), key=lambda p:p.area))
save("regions", areas)
save("overview", {k: "".join(v) for k, v in overview.items()})
for key, data in tiles.items():
    save(key, {k: v if k == "labels" else "".join(v) for k, v in data.items()})
