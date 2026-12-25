"""Build matched 180 s soil-water time series from pinned NCAR/noahmp sources."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import runpy
import struct
import subprocess

HERE = Path(__file__).resolve().parent
PIN = "17751dcd7a2442a3c57138f530f523daf08dc1c5"
BLOBS = {**runpy.run_path(str(HERE / "sample-runoff.py"))["BLOBS"], **{
    "src/WaterTableEquilibriumMod.F90": "932b94a1230ae46ce1f8d7c91a7cbd03a90f7507",
    "src/GroundWaterTopModelMod.F90": "36bfdc223e9322ec6771372437a2b433ff36f384",
    "src/ShallowWaterTableMmfMod.F90": "32c1b70aaf997f084add47a5327721746eb12fa8",
    "src/MatrixSolverTriDiagonalMod.F90": "b67a1faf459f8595f7a1df00cf241d3d57d88759",
    "src/TileDrainageEquiDepthMod.F90": "df77856392efb116cc9f7822381eb801f5186a0c",
    "src/WaterTableDepthSearchMod.F90": "5f396bc90cc533886ccd3f5b3f13a4291b5f2a7c",
    "src/RunoffSurfaceWetlandMod.F90": "f66e5dcdd00b4461cc91e74c44687d78987b1566",
    "src/RunoffSubSurfaceEquiWaterTableMod.F90": "fa87cba82f745090e7d82b0cf87272ddbe3ea7ba",
    "src/RunoffSubSurfaceGroundWaterMod.F90": "7659c7e5ef6b548baf0faa1b12be50f725bca494",
    "src/RunoffSubSurfaceDrainageMod.F90": "495756a2a44af6b6af0f99cd6dff38410f7ce6f6",
    "src/RunoffSubSurfaceShallowMmfMod.F90": "302f8c79bc9c6c502ac3af0ae1838cdb7ceb2876",
    "src/SoilWaterDiffusionRichardsMod.F90": "ebeaf64bf6bc8528bc063c67d16f193923dbc490",
    "src/SoilMoistureSolverMod.F90": "b7ac40166db7ac0482ee10b41c04db7ddaff1253",
    "src/TileDrainageSimpleMod.F90": "d482a4dcb5adb7a739b612ec54ba3f14f02ddf77",
    "src/TileDrainageHooghoudtMod.F90": "4642a590e1a15f5601a6599a943a704e013e42d9",
    "src/SoilWaterMainMod.F90": "cae67801e15a494591725cbacaaf638b3e1dea21"
}}
FLAGS = ("-O2 -cpp -DDOUBLE_PREC -fdefault-real-8 -fdefault-double-8 "
         "-ffree-line-length-none -fcheck=bounds -ffpe-trap=invalid,zero,overflow").split()
FIELDS = ["netInfiltration","surface","subsurface","partition","overflow",
          "theta1","theta2","theta3","theta4","depth","aquifer","firstPartition","firstDrain"]
THICK = [100, 300, 600, 1000]  # mm
WET = [30, 58, 75, 85, 96]
SOILS = (3, 6, 12)
RUNS = (3, 4, 6, 7, 2, 1, 8)
STEP = 180

def storms():
    # Same event values as the existing lab. Use a per-step liquid forcing for both solvers.
    text = (HERE.parent/"src/rainfall.ts").read_text(encoding="utf-8")
    sample = text.split("export const zhengzhouEvent:", 1)[1].split("amounts: [", 1)[1].split("]", 1)[0]
    hourly = [float(x.strip()) for x in sample.split(",") if x.strip()]
    if len(hourly) != 24 or max(hourly) != 201.9:
        raise ValueError("Check Zhengzhou forcing metadata")
    return {
        "demo": [30]*60 + [0]*100,
        "heavy": [60]*40 + [0]*100,
        "light": [16]*100 + [0]*100,
        "dry": [42]*30 + [0]*100,
        "pulse": [15]*20 + [0]*20 + [75]*20 + [0]*100,
        "zhengzhou-2021": [x for x in hourly for _ in range(20)]
    }

def compile_driver(source, work, compiler):
    work.mkdir(parents=True, exist_ok=True)
    files = []
    for name, expected in BLOBS.items():
        buf = (source/name).read_bytes().replace(b"\r\n",b"\n")
        if hashlib.sha1(f"blob {len(buf)}\0".encode() + buf).hexdigest() != expected:
            raise ValueError(f"{name} is not the pinned revision {PIN}")
        if name.endswith(".F90"):
            filename = Path(name).name
            (work/filename).write_bytes(buf)
            files.append(filename)
    exe = work/"column.exe"
    (work/"column.f90").write_bytes((HERE/"column.f90").read_bytes())
    subprocess.run([compiler,*FLAGS,*files,"column.f90","-o",exe.name],cwd=work,check=True)
    return exe

def parameters(source):
    table = (source/"parameters/NoahmpTable.TBL").read_text(encoding="utf-8")
    stas = table.split("&noahmp_soil_stas_parameters")[1].split("/\n")[0]
    def val(key, index=1, block=table):
        line = re.search(r"^\s*"+key+r"\s*=\s*([^!\n]+)", block, flags=re.M)[1]
        return float(line.split(",")[index-1])
    keys="MAXSMC WLTSMC REFSMC SATDK SATDW BB AXAJ BXAJ XXAJ BVIC BDVIC BBVIC".split()
    return {k: [val(x,k,stas) for x in keys] + [val(x) for x in ["FSATMX","REFKDT_DATA","REFDK_DATA"]]
            + [val("SATPSI",k,stas),val("SLOPE_DATA",3)] for k in SOILS}

def initial_depth(wet):
    return 3.8-(65+105*wet/100)/82

def run(exe, rid, pars, wet, rates):
    z = initial_depth(wet) if rid==1 else 3
    if rid==1 and z<2:
        return None, "waterTable"
    args = [rid,len(rates),wet/100,z,*pars]
    text = " ".join(map(str,args))+"\n"+" ".join(map(str,rates))+"\n"
    result = subprocess.run([str(exe)],cwd=exe.parent,input=text,text=True,capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr+"\n"+result.stdout[-400:])
    lines = result.stdout.strip().splitlines()
    if lines and lines[-1].strip()=="PENDING" and rid==8:
        return None, "dynamicVic"
    if len(lines)!=len(rates):
        raise ValueError((len(lines),len(rates),lines[-2:]))
    storage = sum(THICK)*pars[0]*wet/100 + ((27-z)*200 if rid==1 else 0)
    rows = []
    worst = 0
    for i, (line,rate) in enumerate(zip(lines,rates)):
        row = list(map(float,line.split()))
        if len(row)!=len(FIELDS) or not all(map(math.isfinite,row)):
            raise ValueError((i,line))
        infil,surf,sub,part,excess,*_ = row
        theta,aq = row[5:9],row[10]
        supply = rate*STEP/3600
        now = sum(x*d for x,d in zip(theta,THICK)) + (aq if rid==1 else 0)
        error = max(abs(supply-infil-surf),abs(part+excess-surf),abs(supply-surf-sub-(now-storage)))
        if (error>1e-6 or min(theta)<-1e-8 or max(theta)>pars[0]+1e-8
                or min(infil,surf,sub,part,excess,row[11]) < -1e-7 or row[11] > supply/3+1e-7):
            raise ValueError((i+1, "invalid step",error,now-storage,supply,row))
        worst = max(error,worst)
        rows.append(struct.pack("<13d",*row))
        storage = now
    return b"".join(rows), worst

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("--work",required=True,type=Path)
    parser.add_argument("--compiler",default="gfortran")
    parser.add_argument("--output",type=Path,default=HERE.parent/"src/column-runs")
    args=parser.parse_args()
    exe=compile_driver(args.source.resolve(),args.work.resolve(),args.compiler)
    params=parameters(args.source)
    water=storms()
    report={"revision":PIN,"stepSeconds":STEP,"fields":FIELDS,"rates":water,"wetness":WET,
            "soils":params,"runs":{}}
    files={}
    valid=steps=pending=0
    worst=0
    for rid in RUNS:
        label="RUN"+str(rid)
        for soil,pars in params.items():
            name=f"{label}-{soil}"
            data=bytearray()
            items={}
            for wet in WET:
                for storm,rates in water.items():
                    try:
                        block,status=run(exe,rid,pars,wet,rates)
                    except Exception as e:
                        raise RuntimeError((name,wet,storm)) from e
                    key=str(wet)+":"+storm
                    if block is None:
                        items[key]=status
                        pending+=1
                    else:
                        items[key]=len(data)
                        data.extend(block)
                        valid+=1
                        steps+=len(rates)
                        worst=max(worst,status)
            print(name,len(data)//104,"steps",flush=True)
            if data:
                files[name+".bin"]=data
            report["runs"][name]={"offsets":items,"bytes":len(data),"sha256":hashlib.sha256(data).hexdigest()}
    print(f"{valid} runs, {steps} steps, {pending} excluded, largest closure error {worst:.3g} mm")
    args.output.mkdir(parents=True,exist_ok=True)
    for name,data in files.items():
        (args.output/name).write_bytes(data)
    (args.output/"index.json").write_text(json.dumps(report,separators=(",",":"))+"\n",encoding="utf-8")

if __name__=="__main__":
    main()
