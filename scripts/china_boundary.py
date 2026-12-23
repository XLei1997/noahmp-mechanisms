"""Derive display geometry from the supplied 1:4,000,000 BOU1_4M polyline layer.

Requires pyshp, pyproj and Shapely. Read-only input: .shp, .shx, .dbf, .prj.
No source attributes or local paths are included in the display assets.
"""
from collections import defaultdict
from pathlib import Path

import shapefile
from pyproj import CRS, Transformer
from shapely.geometry import MultiPolygon, Point, shape
from shapely.ops import polygonize_full, transform, unary_union


def read_china(filename):
    path = Path(filename)
    crs = CRS.from_wkt(path.with_suffix(".prj").read_text(encoding="utf-8-sig"))
    if not crs.is_projected or "Beijing 1954" not in crs.geodetic_crs.name:
        raise ValueError("Expected the Beijing 1954 Lambert source")
    # Invert the supplied projection. No local datum-shift parameters were supplied.
    invert = Transformer.from_crs(crs, crs.geodetic_crs, always_xy=True).transform
    groups = defaultdict(list)
    with shapefile.Reader(str(path), encoding="gb18030") as reader:
        if reader.shapeType != shapefile.POLYLINE:
            raise ValueError("Expected a polyline layer")
        for feature in reader.iterShapeRecords():
            groups[feature.record.GBCODE].append(transform(invert, shape(feature.shape.__geo_interface__)))

    # Retain 99001 at the river mouth to close the mainland. Exclude the two
    # internal 62010 lines from the country outline. Never close offshore strokes.
    network = unary_union([line for code in (26010, 61010, 61020, 99001) for line in groups[code]])
    rings, cuts, offshore, invalid = polygonize_full(network)
    if not cuts.is_empty or not invalid.is_empty or len(offshore.geoms) != 10:
        raise ValueError("Unexpected outline topology")
    land = MultiPolygon([p for p in rings.geoms if p.area > .00012])
    mainland = max(land.geoms, key=lambda p:p.area)
    if not (950 < mainland.area < 960 and offshore.bounds[3] < 25 and
            all(land.covers(Point(p)) for p in [(116.4,39.9),(91.13,29.65),(110.3,19.9),(120.9,23.7)])):
        raise ValueError("Inconsistent location or unclosed mainland")
    # Preserve the source's separate symbol strokes as open linework.
    islands = unary_union(groups[26080]+groups[26100])
    print("Country geometry:", sum(map(len, groups.values())), "records,",
          len(rings.geoms), "closed faces,", len(offshore.geoms), "offshore strokes")
    return land, mainland, offshore, islands
