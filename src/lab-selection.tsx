import { lessonPreset } from "./lessons";
import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { useComparison } from "./comparison";
import type { DemoId } from "./catalog-types";
import type { RunId } from "./schemes";
import { readExperimentHash } from "./run-experiment";
import { readCrossEventHash } from "./cross-event-link";

function useSelections() {
  const [restored] = useState(()=>readExperimentHash(location.hash).experiment ?? readCrossEventHash(location.hash).comparison ?? lessonPreset());
  const run = useComparison<RunId>(restored?.baseline ?? "RUN3",restored?.comparisons ?? ["RUN1"]);
  const ptp = useComparison<string>("PTP2",["PTP5"]);
  const rad = useComparison<string>("RAD1",["RAD3"]);
  const sfr = useComparison<string>("SFR2",["SFR3"]);
  const albedo = useComparison<0|1>(0,[1]);
  const cover = useComparison<0|1>(0,[1]);
  const compaction = useComparison<0|1>(0,[1]);
  const [origin,setOrigin]=useState<{id:string;codes:string[]}|null>(null);
  return {run,ptp,rad,sfr,albedo,cover,compaction,origin,setOrigin};
}

const LabContext = createContext<ReturnType<typeof useSelections>|null>(null);
export function SelectionProvider({children}:{children:ReactNode}) {
  return <LabContext.Provider value={useSelections()}>{children}</LabContext.Provider>;
}
export function useSelectionsForLab() {
  const selections = useContext(LabContext);
  if(!selections) throw Error("Missing lab selections");
  return selections;
}
export function schemeCode(demo:DemoId,id:string|number) {
  return typeof id==="number" ? demo.toUpperCase()+(id+1) : id;
}
export function sampledOption(demo:DemoId,value:string) {
  if(demo==="albedo" || demo==="cover" || demo==="compaction") return Number(value)-1;
  return demo.toUpperCase()+value;
}
export function useGuideSelection(demo:DemoId|undefined, count:number) {
  const local=useComparison<number>(0,count>1?[1]:[]);
  const selections=useSelectionsForLab();
  // The guide uses switch values, the lab uses typed scheme IDs (0-based for snow).
  // Map only options with a demo. Unavailable options keep their guide text.
  return (demo ? selections[demo] : local) as ReturnType<typeof useComparison<string|number>>;
}
