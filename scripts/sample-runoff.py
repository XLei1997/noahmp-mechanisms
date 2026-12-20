"""Compile pinned NCAR surface routines, run controlled snapshots and validate flux closure."""
import argparse
import hashlib
import itertools
import json
import math
import re
import subprocess
from pathlib import Path

BLOBS = {
    "utility/Machine.F90": "f5d8f2b2666c4b15b50ad8100e1cfa8b1d83fff1",
    "src/ConstantDefineMod.F90": "4fa3e98745e638178650842b01cf51fa8efb2d69",
    "src/ConfigVarType.F90": "b0a41bf8c022030935cad8ffd3a9a05b80a1e5c5",
    "src/ForcingVarType.F90": "9c00e1e5d6f61edd745d2667777a5572254e1fd5",
    "src/BiochemVarType.F90": "9e9cd3e44ce203d58bb82d0cd860462feea2f74c",
    "src/EnergyVarType.F90": "efb261688715603bcdcf8875e1f1dc70e9bf4be3",
    "src/WaterVarType.F90": "1bd80c457eebafca0b4b213bc6cbb756674f9f33",
    "src/NoahmpVarType.F90": "e53501117a37ba2a6e0a578d67ea7f1c8ee44d05",
    "src/SoilHydraulicPropertyMod.F90": "438624f5c005496f5658ed7766c09e09aa457881",
    "src/SoilWaterInfilPhilipMod.F90": "09940b8385ed2408ce88377e529309ea31f6808c",
    "src/SoilWaterInfilGreenAmptMod.F90": "d4c706feb04b20bc6cc7d49163757b65b41578fe",
    "src/SoilWaterInfilSmithParlangeMod.F90": "df083dbd51a612cea0bf15654a0b2160e2b77896",
    "src/RunoffSurfaceExcessDynamicVicMod.F90": "910a86f27781e2d7b06b8329d627fb58349b5ed7",
    "src/RunoffSurfaceTopModelGrdMod.F90": "b7d65aa0d60cf9a9bf24c1f17425dce1eafccceb",
    "src/RunoffSurfaceTopModelEquiMod.F90": "3e314225d97db03fe694ad02028ed40922f94a9a",
    "src/RunoffSurfaceFreeDrainMod.F90": "e2e28450e7d60592c2a83528d679b2f1b0926060",
    "src/RunoffSurfaceBatsMod.F90": "1b9204b7e0788fc8ba5befa61f98d245bac19d39",
    "src/RunoffSurfaceTopModelMmfMod.F90": "7bdb97b8d546d520b0255f1b42b8eac79b17c86e",
    "src/RunoffSurfaceVicMod.F90": "3e29ca16440c4f579634708cab6fe4854f16fb9f",
    "src/RunoffSurfaceXinAnJiangMod.F90": "b067be4fe447e30152742e6445c0eff167147cef",
    "src/RunoffSurfaceDynamicVicMod.F90": "d9f75e40bab1a10896ba23dcef35c92831ab12a4",
    "parameters/NoahmpTable.TBL": "faac09a74898186a19cf81d54415e1b200cbea8e"
}

def pending_run8(params, rate, wetness):
    """Identify the v5.2.1 line 157 branch for this unfrozen, uniform test grid.

    RunoffSurfaceDynamicVicMod.F90 may pass DepthYTmp before its first
    assignment. This is a precaution, not evidence of an incorrect flux.
    Reconstruct just the branch tests, never a replacement runoff estimate.
    """
    sat, _, _, ks, diff, b, _, _, _, _, bd, bbv = params
    wet, dt = wetness / 100, 1800
    inflow = rate / 3600000  # mm/h to m/s
    # SoilWaterInfilPhilip and SoilDiffusivityConductivityOpt2, no soil ice.
    sorptivity = math.sqrt(2 * sat * (1-wet) * diff * (1-wet**(b+2)))
    conductivity = min(2*ks/3, max(ks/3, ks * wet**(2*b+3)))
    philip = 0.5 * sorptivity / math.sqrt(dt) + conductivity
    infil_max = (1+bbv) * (min(inflow, philip) if ks < inflow else inflow)
    # RUN8 uses the first two layer-bottom depths (m), lines 90–98.
    depth_max = sat * (0.1+0.4) * (1+bd)
    depth_init = depth_max * wet**(1/(1+bd))
    if infil_max < inflow:
        if inflow*dt + depth_init <= depth_max:
            raise ValueError("Unreviewed RUN8 branch at line 234. Recheck sample grid.")
        return True
    return False

def main():
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument("source", type=Path)
    arg.add_argument("--work", type=Path, required=True)
    arg.add_argument("--compiler", default="gfortran")
    settings = arg.parse_args()
    root = settings.source.resolve()
    for name, expected in BLOBS.items():
        data = (root/name).read_bytes().replace(b"\r\n",b"\n")
        if hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() != expected:
            raise ValueError(f"{name} differs from NCAR/noahmp 17751dcd7a2442a3c57138f530f523daf08dc1c5")
    work = settings.work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    driver = Path(__file__).resolve().with_suffix(".f90")
    (work/"driver.f90").write_bytes(driver.read_bytes())
    exe = work/"run-surface.exe"
    subprocess.run([settings.compiler,"-O2","-cpp","-ffree-line-length-none","-fcheck=bounds",
                    *(str(root/key) for key in BLOBS if key.endswith(".F90")),"driver.f90","-o",str(exe)],cwd=work,check=True)
    table = (root/"parameters/NoahmpTable.TBL").read_text(encoding="utf-8")
    def lookup(key, index=1):
        area = table if index==1 else table.split("&noahmp_soil_stas_parameters")[1].split("/\n")[0]
        line = re.search(r"^\s*"+key+r"\s*=\s*([^!\n]+)",area,flags=re.M)[1]
        return float(line.split(",")[index-1])
    params = {n:[lookup(k,n) for k in "MAXSMC WLTSMC REFSMC SATDK SATDW BB AXAJ BXAJ XXAJ BVIC BDVIC BBVIC".split()] for n in [3,6,12]}
    base = [lookup(k) for k in ["FSATMX","REFKDT_DATA","REFDK_DATA"]]
    cases = list(itertools.product(params, [5,15,30,60,100], [30,45,60,75,90,98], [1,2,3],range(1,9)))
    inputs = "".join(" ".join(map(str,[run,r,w/100,z,*params[s],*base]))+"\n" for s,r,w,z,run in cases)
    result = subprocess.run([str(exe)],input=inputs,capture_output=True,text=True,check=True,cwd=work)
    lines = result.stdout.splitlines()
    if len(lines)!=len(cases):
        raise ValueError(result.stderr or result.stdout[:500])
    output = {}
    pending = 0
    for case,line in zip(cases,lines):
        soil,rate,wetness,_,run = case
        row = output.setdefault("-".join(map(str,case[:4])),[])
        if run == 8 and pending_run8(params[soil],rate,wetness):
            row.append(None)
            pending += 1
            continue
        runoff,infil = map(float,line.split())
        if not (math.isfinite(runoff+infil) and min(runoff,infil)>=-1e-5 and abs(runoff+infil-case[1])<0.0001):
            raise ValueError((case,line))
        row.append(round(runoff,5))
    if pending != 30:
        raise ValueError(f"Expected 30 pending RUN8 cases, found {pending}. Recheck sample grid.")
    data = {"soil":params,"reference":base,"cases":output}
    (driver.parents[1]/"src/run-samples.json").write_text(json.dumps(data,separators=(",",":"))+"\n",encoding="utf-8")
    print(f"Checked {len(cases)-pending} surface partitions within 0.0001 mm/h. {pending} RUN8 cases pending.")

if __name__=="__main__":
    main()
