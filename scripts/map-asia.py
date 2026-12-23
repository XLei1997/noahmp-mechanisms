"""Extract reference catchments and streams for the map, never paper simulation masks.

Use Python 3.9+, pyshp 2.3.1, shapely 1.8.4 and pyproj. Pass the two
*extracted* .shp files (with their .dbf and .shx siblings), in this order:
  python scripts/map-asia.py BasinATLAS_v10_lev08.shp RiverATLAS_v10_as.shp

Source: HydroATLAS v1.0, Linke et al. (2019), doi:10.6084/m9.figshare.9890531
and doi:10.1038/s41597-019-0300-6. Underlying river and drainage topology:
Lehner & Grill (2013), doi:10.1002/hyp.9740. Used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). This script aggregates sub-basins,
filters and clips reaches, simplifies lines and converts them to display coordinates.
"""
from collections import defaultdict
from itertools import groupby
import json
from pathlib import Path
import sys

import shapefile
from pyproj import Geod
from shapely.geometry import Point, Polygon, shape
from shapely.ops import linemerge, unary_union

# BasinATLAS L8 record that contains each gauge, with the published gauge
# coordinates and benchmark area (km²), Table 1, doi:10.5194/hess-29-1033-2025.
# Using all of the outlet unit plus its upstream network shifts the effective
# outlet. The references can differ from gauge boundaries, especially at Lazi.
GAUGES = {
    "lazi": (4080793920, 87.576, 29.121, 52516),
    "nugesha": (4080788280, 89.712, 29.325, 113758),
    "yangcun": (4080790270, 91.822, 29.266, 164518),
    "nuxia": (4080769470, 94.567, 29.467, 206019),
}
# North and South Han immediately above the common downstream unit.
# The study reports about 23,000 km² (doi:10.5194/gmd-7-2517-2014).
HAN = (4080533350, 4080533360)


def watersheds(source):
    upstream, index = defaultdict(list), {}
    with shapefile.Reader(str(source)) as basins:
        for rec in basins.iterRecords(fields=["HYBAS_ID", "NEXT_DOWN"]):
            if 4080000000 <= rec.HYBAS_ID < 4090000000:
                upstream[rec.NEXT_DOWN].append(rec.HYBAS_ID)
                index[rec.HYBAS_ID] = rec.oid

        def unit(key):
            return shape(basins.shape(index[key]).__geo_interface__)

        def delineate(outlets, expected):
            pending, used = list(outlets), set()
            while pending:
                key = pending.pop()
                assert key not in used, "Check topology"
                used.add(key)
                pending.extend(upstream[key])
            basin = unary_union([unit(key) for key in sorted(used)])
            assert basin.is_valid
            area = abs(Geod(ellps="WGS84").geometry_area_perimeter(basin)[0]) / 1e6
            print(outlets, len(used), round(area), basin.bounds)
            assert abs(area / expected - 1) < .10
            return basin, used

        output = {}
        previous = set()
        for name, (key, lon, lat, area) in GAUGES.items():
            assert unit(key).covers(Point(lon, lat))
            output[name], used = delineate([key], area)
            assert previous < used
            previous = used
        assert set(upstream[4080005050]) == set(HAN)
        output["han"], _ = delineate(HAN, 23000)
        return output


def components(geom):
    return list(geom.geoms) if hasattr(geom, "geoms") else [geom]


def path(coords, closed):
    seq = [(round(x, 2), round(-y, 2)) for x, y in coords]
    if closed:
        seq = seq[:-1]
    return "M" + " ".join(f"{x:g},{y:g}" for x, y in seq) + ("Z" if closed else "")


def boundary(basin):
    # Suppress tiny gaps at the display scale. Keep exterior rings.
    rings = []
    for polygon in components(basin):
        if polygon.area < .001:
            continue
        shell = Polygon(polygon.exterior).simplify(.018)
        rings.append(path(shell.exterior.coords, True))
    return {"d": "".join(rings), "bbox": [round(v, 2) for v in basin.bounds]}


def streams(source, basins):
    """Keep only mapped reaches above the chosen upstream area thresholds."""
    thresholds = {"nuxia": 1500, "han": 400}
    boxes = {k: basins[k].bounds for k in thresholds}
    segments = defaultdict(list)
    with shapefile.Reader(str(source)) as rivers:
        for rec in rivers.iterRecords(fields=["UPLAND_SKM"]):
            if rec.UPLAND_SKM < 400:
                continue
            reach = rivers.shape(rec.oid)
            west, south, east, north = reach.bbox
            for key, (x0, y0, x1, y1) in boxes.items():
                if rec.UPLAND_SKM < thresholds[key] or west > x1 or east < x0 or north < y0 or south > y1:
                    continue
                clipped = basins[key].intersection(shape(reach.__geo_interface__))
                for part in components(clipped):
                    if part.geom_type == "LineString" and part.length > 0:
                        segments[key].append(part)
    for key in thresholds:
        assert segments[key]
        joined = linemerge(segments[key])
        runs = []
        for line in components(joined):
            coords = line.simplify(.009, preserve_topology=False).coords
            distinct = [p for p, _ in groupby((round(x, 2), round(y, 2)) for x, y in coords)]
            if len(distinct) > 1:
                runs.append(path(distinct, False))
        print(key, "river segments", len(segments[key]), "joined lines", len(runs))
        yield key + "Rivers", {"d": "".join(runs), "bbox": [round(v, 2) for v in joined.bounds]}


if __name__ == "__main__":
    shapes = watersheds(sys.argv[1])
    output = {key: boundary(poly) for key, poly in shapes.items()}
    output.update(streams(sys.argv[2], shapes))
    dest = Path(__file__).resolve().parents[1] / "public/map/asia.json"
    dest.parent.mkdir(exist_ok=True, parents=True)
    dest.write_text(json.dumps(output, separators=(",", ":")) + "\n", encoding="utf8")
