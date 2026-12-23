"""Rebuild regional U.S. reference outlines. Requires requests, Shapely and pyproj.

Run from the project root. Pass --cache DIRECTORY to reuse local GeoJSON.
Map services and data available from U.S. Geological Survey, National Geospatial Program.
The National Map public-domain data: https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map
WBD: https://www.usgs.gov/national-hydrography/watershed-boundary-dataset
HUC directory: https://water.usgs.gov/GIS/huc_name.html
Cho et al. (10.5194/hess-30-6359-2026) specify HUC2 10. Their 50 individual
evaluation catchments are not represented by this whole-region outline.
Gupta et al. (10.5194/tc-20-5973-2026) identify Sacramento and San Joaquin by HUC4.
NLDI delineations: https://api.water.usgs.gov/docs/nldi/basin/
Map services for the MOPEX12 reference basins use USGS NLDI, NHDPlusV2.
Each polygon includes the entire catchment containing the gauge. It can exceed
the station drainage area (about 6.5% for Amite) and is not a paper's GIS mask.
Simplified, generalized for display only. SVG coordinates are longitude, -latitude.
"""
import argparse
import json
from math import dist
from pathlib import Path

import requests
from pyproj import Geod
from shapely.geometry import LineString, Polygon, shape

DEST = Path(__file__).resolve().parents[1] / "public" / "map" / "us-basins.json"
API = "https://hydro.nationalmap.gov/arcgis/rest/services/wbd/MapServer"
GEOD = Geod(ellps="WGS84")
NLDI = "https://api.water.usgs.gov/nldi/linked-data/nwissite"
# Ordered as in Cuntz et al. (10.1002/2016JD025097), section 2.3, Table 2.
# Names matched to MOPEX12 USGS station IDs and approximate drainage areas
# in 10.1029/2020WR029229 Table 1. Both cite Duan et al. (2006).
MOPEX12 = [
    ("01668000", 4129, "Rappahannock"),
    ("03451500", 2446, "French Broad"),
    ("01643000", 2115, "Monocacy"),
    ("01608500", 3782, "South Branch Potomac"),
    ("03054500", 2366, "Tygart Valley"),
    ("03179000", 1023, "Bluestone"),
    ("07186000", 3013, "Spring"),
    ("07378500", 3314, "Amite"),
    ("05455500", 1486, "English"),
    ("03364000", 4419, "East Fork White"),
    ("08172000", 2169, "San Marcos"),
    ("08167500", 3404, "Guadalupe"),
]


def geodata(cache, code, url, params):
    path = cache / (code + ".json") if cache else None
    if path and path.is_file():
        return json.loads(path.read_bytes())
    response = requests.get(url, params=params, timeout=90)
    response.raise_for_status()
    data = response.json()
    if "features" not in data or not data["features"]:
        raise ValueError(f"Empty result for {code}: {str(data)[:180]}")
    if path:
        cache.mkdir(parents=True, exist_ok=True)
        path.write_bytes(response.content)
    return data


def wbd(cache, code, name):
    field = f"huc{len(code)}"
    data = geodata(cache, code, f"{API}/{len(code)//2}/query", {
        "f": "geojson", "where": f"{field}='{code}'", "outSR": 4326,
        "outFields": f"{field},name,areasqkm,loaddate", "maxAllowableOffset": 0.005,
        "geometryPrecision": 5, "returnGeometry": "true",
    })
    feature, = data["features"]
    prop = feature["properties"]
    p = shape(feature["geometry"])
    if (prop[field] != code or prop["name"] != name or
            p.geom_type != "Polygon" or p.interiors or not p.is_valid):
        raise ValueError(f"Review WBD unit {code}")
    expected = prop["areasqkm"]
    actual = abs(GEOD.geometry_area_perimeter(p)[0]) / 1e6
    if abs(actual / expected - 1) > 0.005:
        raise ValueError(f"Area check failed for {code}")
    print(f"HUC {code} {name}: {expected:g} km^2")
    return p


def neighbors(a, b, tolerance):
    # The service generalizes each polygon separately. Simplify the divider once,
    # reusing the first polygon's vertices for both adjacent hydrologic units.
    x, y = [list(p.exterior.coords)[:-1] for p in (a, b)]
    def snap(pt):
        nearest = min(x, key=lambda v: dist(v, pt))
        return nearest if dist(nearest, pt) < 0.002 else pt
    y = [snap(pt) for pt in y]
    common = set(x) & set(y)
    first = next(i for i, pt in enumerate(x) if pt in common)
    last = max(i for i, pt in enumerate(x) if pt in common)
    start, end = y.index(x[first]), y.index(x[last])
    if len(common) < 20 or last - first > len(x) / 2:
        raise ValueError("Review shared boundary orientation")
    def simplify(points):
        return list(LineString(points).simplify(tolerance).coords)
    divider = simplify(x[first:last+1])
    exterior = y[start:end+1] if start < end else y[start:] + y[:end+1]
    return (Polygon(divider + simplify(x[last:] + x[:first+1])[1:]),
            Polygon(divider[::-1] + simplify(exterior)[1:]))


def rounded(p, reference, tolerance=0.005):
    out = Polygon([(round(x, 3), round(y, 3)) for x, y in p.exterior.coords])
    if not out.is_valid or reference.symmetric_difference(out).area > tolerance * reference.area:
        raise ValueError("Review simplified polygon or area loss")
    return out


def svg(polygons):
    def ring(p):
        return "M" + " ".join(f"{x:g} {-y:g}" for x, y in list(p.exterior.coords)[:-1]) + "Z"
    bounds = [p.bounds for p in polygons]
    return {"d": "".join(map(ring, polygons)),
            "bbox": [fn(row[i] for row in bounds) for i, fn in enumerate((min, min, max, max))]}


def mopex(cache):
    refs = []
    for code, area, name in MOPEX12:
        data = geodata(cache, code, f"{NLDI}/USGS-{code}/basin", {"f": "json"})
        feature, = data["features"]
        p = shape(feature["geometry"])
        if p.geom_type != "Polygon" or not p.is_valid:
            raise ValueError(f"Check NLDI geometry for {name}")
        actual = abs(GEOD.geometry_area_perimeter(p)[0]) / 1e6
        print(f"USGS {code} {name}, NLDI: {actual:.1f} km^2")
        if abs(actual / area - 1) > (0.07 if name == "Amite" else 0.02):
            raise ValueError(f"Check station drainage area for {code}")
        refs.append(p)
    simplified = [p.simplify(0.01) for p in refs]
    simplified[-1], simplified[-2] = neighbors(refs[-1], refs[-2], 0.01)
    outlines = [rounded(g, ref, 0.05) for g, ref in zip(simplified, refs)]
    if not outlines[-1].touches(outlines[-2]):
        raise ValueError("Shared Texas boundary check failed")
    return svg(outlines)


def main(cache):
    mo = wbd(cache, "10", "Missouri Region")
    sac = wbd(cache, "1802", "Sacramento")
    sj = wbd(cache, "1804", "San Joaquin")
    a, b = neighbors(sac, sj, 0.0075)
    a, b = rounded(a, sac), rounded(b, sj)
    if not a.touches(b):
        raise ValueError("Shared HUC4 boundary check failed")
    layers = {
        "missouri": svg([rounded(mo.simplify(0.01), mo)]),
        "sacramento": svg([a]),
        "sanJoaquin": svg([b]),
        "mopex": mopex(cache),
    }
    DEST.parent.mkdir(parents=True, exist_ok=True)
    DEST.write_bytes((json.dumps(layers, separators=(",", ":")) + "\n").encode("ascii"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    main(parser.parse_args().cache)
