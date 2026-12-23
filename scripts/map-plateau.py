"""Build the atlas's geographic reference, separate from any model domain.

Jie Liu and Guang-Fu Zhu (2022), Geographical and geological GIS boundaries
of the Tibetan Plateau and adjacent mountain regions, v2022.1.
https://doi.org/10.5281/zenodo.6432940 (CC BY 4.0)
https://creativecommons.org/licenses/by/4.0/
Definition: Liu et al. (2022), https://doi.org/10.1016/j.gloplacha.2022.103893
Changes: select Tibetan Plateau, simplify at 0.02 degrees and convert to SVG.

Requires Shapely. Pass the archived ZIP as the first argument for offline use.
"""
import hashlib
import io
import json
from pathlib import Path
import sys
from urllib.request import urlopen
from zipfile import ZipFile

from shapely.geometry import Polygon, shape


URL = "https://zenodo.org/api/records/6432940/files/Pan-Tibetan%20Highlands.zip/content"
DIGEST = "eb3bed52c4646d834993fe9726a772fecea0db220169f8bce3e0134c11649dd2"
SUBSET = "Pan-Tibetan Highlands (Liu et al._2022)"
TARGET = Path(__file__).resolve().parents[1] / "public" / "map" / "plateau.json"


def plateau(data):
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError("Unexpected source archive")
    with ZipFile(io.BytesIO(data)) as archive:
        features = json.loads(archive.read(f"{SUBSET}/GeoJson/{SUBSET}.geojson"))["features"]
    # Use the authors' narrow geomorphological definition. The Himalaya and
    # Hengduan Mountains are separate units in this particular dataset.
    source, = [shape(f["geometry"]) for f in features if f["properties"]["Name"] == "Tibetan Plateau"]
    if source.geom_type != "Polygon" or source.interiors or not source.is_valid:
        raise ValueError("Expected a single, valid exterior ring")
    ring = source.simplify(0.02, preserve_topology=True).exterior
    simplified = Polygon([(round(x, 3), round(y, 3)) for x, y in ring.coords])
    if not simplified.is_valid or simplified.symmetric_difference(source).area > 0.005 * source.area:
        raise ValueError("Simplification changed too much of the reference geometry")
    path = "M" + "L".join(f"{x} {-y}" for x, y in simplified.exterior.coords[:-1]) + "Z"
    return {"d": path, "bbox": simplified.bounds}


if __name__ == "__main__":
    if len(sys.argv) > 1:
        raw = Path(sys.argv[1]).read_bytes()
    else:
        with urlopen(URL, timeout=90) as response:
            raw = response.read()
    result = json.dumps({"plateau": plateau(raw)}, separators=(",", ":"))
    TARGET.parent.mkdir(exist_ok=True)
    TARGET.write_bytes((result + "\n").encode("ascii"))
