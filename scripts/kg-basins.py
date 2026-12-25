"""Build local reference catchments for climate zonal statistics.

pip install "pyshp>=2.3,<3" shapely
python scripts/kg-basins.py --cache <workdir> --out <workdir>/basins.geojson

These are inferred geographic contexts, never the papers' actual model masks.
Outlets were matched to named reaches, downstream confluences and drainage
scale. L9 boundaries truncate deltas and resolve an outlet to an entire subunit.
An outlet near a gauge does not imply exact snapping to its location.
Overlapping catchments across different studies are deliberately retained.

HydroBASINS v1c (standard), HydroSHEDS, Lehner & Grill (2013),
https://doi.org/10.1002/hyp.9740. See product documentation and license at
https://www.hydrosheds.org/products/hydrobasins. Publish aggregate climate
statistics with attribution, keep all downloaded and derived geometries local.
HydroSHEDS v1, © World Wildlife Fund, Inc. (2006–2022), used under license.
For the full required acknowledgments including third-party source credits:
https://data.hydrosheds.org/file/technical-documentation/HydroSHEDS_TechDoc_v1_4.pdf#page=29
"""
import argparse
import hashlib
import json
from collections import defaultdict
from pathlib import Path
from urllib.request import urlretrieve

import shapefile
from shapely.geometry import mapping, shape
from shapely.ops import unary_union

SOURCE = "HydroBASINS v1c L9 · HydroSHEDS · Lehner & Grill (2013)"
URL = "https://www.hydrosheds.org/products/hydrobasins"
BASE = "https://data.hydrosheds.org/file/hydrobasins/standard/hybas_"
SHA256 = {
    "af": "d5d28de9f25e65fa7825964e74d3b0496d4b4ab8274be5d7f10558dc357d6fd5",
    "as": "ab403c405efacd91b3a61f2e92a6952fd1dd5e4d2b26b83d92135bbe74e3f8fa",
    "eu": "8a8927828bb623389e21c7486e990a5900cf744d203c1d1e6727b515f30997c0",
    "na": "8a15614c4b6ec9141dcec3f42ab2b85ba2aa6c00150ccdec15b49bc008eb0125",
}

# Each tuple identifies independent HYBAS_ID outlets. Disjoint outlets for
# one study are dissolved together, avoiding any double counting downstream.
OUTLETS = {
    "na": [
        ((7090047060,), ["cai-mississippi-2014", "audit-136", "audit-200", "audit-268"],
         "Mississippi drainage", "密西西比河汇水区"),
        ((7090619680,), ["audit-89"], "Upper Colorado near Lees Ferry", "科罗拉多河上游（利斯渡口附近）"),
        ((7090690850, 7090690970), ["audit-43"], "Salt and Verde to their confluence", "盐河与韦尔德河汇合处以上"),
    ],
    "as": [
        # West + North drain together. The East River has a separate outlet.
        ((4090012990, 4090012770), ["qiu-pearl-2026"], "Pearl River · West, North and East drainages", "珠江（西江、北江和东江汇水区）"),
        ((4090978600,), ["liu-xijiang-2023"], "Xijiang above the Beijiang confluence", "西江（北江汇入前）"),
        ((4090012770,), ["audit-91"], "Dongjiang drainage", "东江汇水区"),
        ((4090778360,), ["wang-cuntan-2025"], "Upper Yangtze near Cuntan", "长江上游（寸滩附近）"),
        ((4090746690,), ["audit-321"], "Upper Yangtze near Yichang", "长江上游（宜昌附近）"),
        ((4090780100,), ["audit-305"], "Dadu above Qingyi confluence", "大渡河（青衣江汇入前）"),
        ((4090007850,), ["audit-123"], "Yellow River drainage", "黄河汇水区"),
        ((4090580700,), ["nmh-yellow-2025"], "Yellow River near Lanzhou", "黄河（兰州附近）"),
        ((4090614550,), ["tian-beiluo-2026"], "Beiluo near Zhuangtou", "北洛河（状头附近）"),
        ((4090378910,), ["yu-kaidu-2023"], "Kaidu near Dashankou", "开都河（大山口附近）"),
        ((4090033640, 4090960480, 4090960200), ["ahmad-south-asia-2024"],
         "Indus, Ganges and Brahmaputra · combined drainages above delta", "印度河、恒河和布拉马普特拉河（三角洲上游合计）"),
    ],
    "eu": [
        ((2090466280,), ["rummler-danube-2022"], "Upper Danube near the German–Austrian border", "多瑙河上游（德奥边界附近）"),
        ((2090023010,), ["campoverde-rhine-2025"], "Rhine main drainage excluding delta branches", "莱茵河主汇水区（不含三角洲分汊）"),
        ((2090013010,), ["audit-114"], "Po drainage", "波河汇水区"),
        ((2090014120,), ["verri-ofanto-2017"], "Ofanto drainage", "奥凡托河汇水区"),
    ],
    "af": [
        ((1090040320,), ["audit-9", "audit-78"], "Awash drainage", "阿瓦什河汇水区"),
        ((1091039280,), ["audit-282"], "Omo–Gibe above Lake Turkana", "奥莫–吉贝河（图尔卡纳湖以上）"),
    ],
}


def catchments(reader, entries):
    parents = defaultdict(list)
    rows = {}
    for rec in reader.iterRecords(fields=["HYBAS_ID", "NEXT_DOWN", "UP_AREA", "SUB_AREA", "ENDO"]):
        # HydroBASINS sometimes connects closed sinks to a neighbouring
        # drainage via a virtual downstream link. Stop at all such sinks.
        if rec.ENDO != 2:
            parents[rec.NEXT_DOWN].append(rec.HYBAS_ID)
        rows[rec.HYBAS_ID] = rec
    for outlets, ids, en, zh in entries:
        pending, selected = list(outlets), set()
        while pending:
            sub = pending.pop()
            if sub in selected:
                raise ValueError(f"Loop or nested outlet: {sub}")
            selected.add(sub)
            pending.extend(parents[sub])
        area = sum(rows[sub].SUB_AREA for sub in selected)
        expected = sum(rows[sub].UP_AREA for sub in outlets)
        if abs(area / expected - 1) > 0.01:
            raise ValueError(f"Check upstream coverage for {en}: {area} vs {expected}")
        parts = []
        for sub in sorted(selected):
            g = shape(reader.shape(rows[sub].oid).__geo_interface__)
            parts.append(g if g.is_valid else g.buffer(0))
        basin = unary_union(parts)
        if not basin.is_valid or basin.is_empty or basin.geom_type not in ("Polygon", "MultiPolygon"):
            raise ValueError(f"Invalid geometry for {en}")
        print(en, len(parts), round(area), "km2", flush=True)
        props = dict(ids=ids, en=en, zh=zh, source=SOURCE, url=URL)
        yield {"type": "Feature", "properties": props, "geometry": mapping(basin)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    features = []
    for continent, entries in OUTLETS.items():
        path = args.cache / f"{continent}_lev09_v1c.zip"
        download = not path.exists()
        if download:
            tmp = path.with_suffix(".part")
            urlretrieve(BASE + path.name, tmp)
        archive = tmp if download else path
        if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256[continent]:
            raise ValueError(f"Unexpected HydroBASINS archive: {archive}. Verify the source and version.")
        if download:
            tmp.replace(path)
        with shapefile.Reader(str(path)) as reader:
            features.extend(catchments(reader, entries))
    payload = {"type": "FeatureCollection", "features": features}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
