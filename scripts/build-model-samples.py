"""Evaluate selected Noah-MP v5.2.1 snow and precipitation-phase routines."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path


REVISION = "17751dcd7a2442a3c57138f530f523daf08dc1c5"
VERSION = "v5.2.1"
SOURCE_BLOBS = {
    "utility/Machine.F90": "f5d8f2b2666c4b15b50ad8100e1cfa8b1d83fff1",
    "src/ConstantDefineMod.F90": "4fa3e98745e638178650842b01cf51fa8efb2d69",
    "src/ConfigVarType.F90": "b0a41bf8c022030935cad8ffd3a9a05b80a1e5c5",
    "src/ForcingVarType.F90": "9c00e1e5d6f61edd745d2667777a5572254e1fd5",
    "src/BiochemVarType.F90": "9e9cd3e44ce203d58bb82d0cd860462feea2f74c",
    "src/EnergyVarType.F90": "efb261688715603bcdcf8875e1f1dc70e9bf4be3",
    "src/WaterVarType.F90": "1bd80c457eebafca0b4b213bc6cbb756674f9f33",
    "src/NoahmpVarType.F90": "e53501117a37ba2a6e0a578d67ea7f1c8ee44d05",
    "src/SnowCoverGroundNiu07Mod.F90": "78456dee976e9152de1da003f5bc8ff878dcdb1d",
    "src/SnowCoverGroundAR25Mod.F90": "fb3b56c0adb011857fc4188d5c8a2ddd5278a431",
    "src/SnowpackCompactionMod.F90": "05d59b0d7b5e3b8ad5c8d42b7c0fe2fbc1d8685e",
    "src/SnowpackCompactionAR24Mod.F90": "a66de915177a239592ad07d60af19f7e5dace298",
    "src/SnowAgingBatsMod.F90": "c883c1ef6c9e036eb8615026b233513cfb31c50f",
    "src/SnowAlbedoBatsMod.F90": "9ab51bc5b701dd2594c8232a7d83d6e29aeab78d",
    "src/SnowAlbedoClassMod.F90": "06185e9d6d675038393af5d0496a343a205c546d",
    "src/AtmosForcingMod.F90": "3ba87b899821bc30c17ce5facbafe6ae35c4c537",
    "parameters/NoahmpTable.TBL": "faac09a74898186a19cf81d54415e1b200cbea8e",
}


def verify_sources(root):
    for file, expected in SOURCE_BLOBS.items():
        content = (root / file).read_bytes()
        digest = hashlib.sha1(f"blob {len(content)}\0".encode() + content).hexdigest()
        if digest != expected:
            raise ValueError(f"Source mismatch for {file}. Use the pinned NCAR release {VERSION} with core.autocrlf=false.")


def parse_output(stdout):
    cover = {}
    compaction = {}
    albedo = {}
    phase = {}
    cases = {"compaction": compaction, "albedo": albedo}
    for line in stdout.splitlines():
        experiment, *fields = line.split()
        if experiment == "phase":
            option, humidity, pressure, temperature_tenths, fraction = fields
            key = option if option != "5" else f"{humidity}:{pressure}"
            curve = phase.setdefault(key, [])
            if int(temperature_tenths) != len(curve) - 80:
                raise ValueError("Unexpected temperature in the precipitation-phase output")
            curve.append(round(float(fraction), 7))
            continue
        if experiment == "cover":
            density, spacing, depth, classic, scale_aware = fields
            curve = cover.setdefault(f"{density}:{spacing}", [])
            if int(depth) != len(curve):
                raise ValueError("Unexpected snow depth in cover output")
            curve.append([round(float(classic), 7), round(float(scale_aware), 7)])
            continue
        *inputs, option, hour = fields[:5]
        curve = cases[experiment].setdefault(":".join(inputs), [[], []])[int(option) - 1]
        if int(hour) != len(curve):
            raise ValueError(f"Unexpected hour in {experiment} output")
        curve.append([round(float(x), 7) for x in fields[5:]])

    if len(cover) != 9 or len(compaction) != 27 or len(albedo) != 18:
        raise ValueError("A run or input combination is missing")
    for curve in cover.values():
        if len(curve) != 61 or curve[0] != [0.0, 0.0]:
            raise ValueError("Missing snow-cover samples")
        for option in (0, 1):
            values = [sample[option] for sample in curve]
            if not all(0.0 <= v <= 1.0 for v in values) or values != sorted(values):
                raise ValueError("Invalid snow-cover curve")
    for curves in compaction.values():
        for curve in curves:
            total_depth = [sum(layers) for layers in curve]
            if len(curve) != 49 or total_depth != sorted(total_depth, reverse=True):
                raise ValueError("Invalid dry-snow settlement curve")
            if not all(50.0 <= 9000.0 / depth <= 500.0 for depth in total_depth):
                raise ValueError("Snow density is outside the model bounds")
    for curves in albedo.values():
        for curve in curves:
            if len(curve) != 73 or not all(0.0 <= v <= 1.0 for row in curve for v in row):
                raise ValueError("Invalid one-hour snow-albedo output")
    if len(phase) != 163:
        raise ValueError("Missing precipitation-phase input combinations")
    for curve in phase.values():
        if len(curve) != 161 or not all(0.0 <= value <= 1.0 for value in curve):
            raise ValueError("Invalid precipitation-phase values")
    snow = {
        "upstream": {"version": VERSION, "commit": REVISION},
        "cover": cover,
        "compaction": compaction,
        "albedo": albedo,
    }
    return snow, phase


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path, help="Path to the NCAR release source")
    parser.add_argument("--compiler", default="gfortran")
    parser.add_argument("--work", required=True, type=Path, help="Directory for compilation outputs")
    parser.add_argument("--output-dir", default=Path("src"), type=Path)
    args = parser.parse_args()
    upstream = args.upstream.resolve()
    verify_sources(upstream)
    work = args.work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    exe = work / "sample-noahmp.exe"
    driver = Path(__file__).resolve().with_name("model-samples.f90")
    modules = [upstream / name for name in SOURCE_BLOBS if name.endswith(".F90")]
    subprocess.run([
        args.compiler, "-cpp", "-O2", "-fcheck=bounds", "-ffree-line-length-none",
        *(str(module) for module in modules), str(driver), "-o", str(exe),
    ], cwd=work, check=True)
    completed = subprocess.run([str(exe)], cwd=work, check=True, capture_output=True, text=True)
    snow, phase = parse_output(completed.stdout)
    for name, data in (("snow", snow), ("phase", phase)):
        output = args.output_dir / f"{name}-samples.json"
        output.write_bytes((json.dumps(data, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8"))
    print(f"Saved 54 snow experiments and {len(phase)} phase curves to {args.output_dir}")


if __name__ == "__main__":
    main()
