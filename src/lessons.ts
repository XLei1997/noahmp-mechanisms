import { scenarios } from "./runoff";
import type { RunId } from "./schemes";

export const lessons = {
  runoff: {
    heading:["Where does the rain go?","同一场雨，水去了哪里？"],
    intro:["Watch water soak in or flow away under the same rain.","看看两种方案怎样把同一场雨分成入渗和径流。"],
    pair:["RUN1","RUN6"], preset:0, hash:"process-lab",
    hints:[
      ["Press Play. Watch how much water soaks into each soil column. After hour 3, what still flows?","点「播放」，比较两边渗进土壤的水量。把时间拖到第 3 小时以后，雨停了，还有水在流吗？"],
      ["#run-results","Compare the curves and the water balance","看曲线与水量平衡"],
      ["#run-principles","Trace the runoff components","追踪产流分量"],
      ["#papers","Check performance by climate","查分气候区评估"]
    ]
  },
  code: {
    heading:["Does the water table affect runoff?","地下水位会影响产流吗？"],
    intro:["Use precomputed Fortran results to vary soil texture or water-table depth.","选一种土壤，改变地下水位，比较源码例程的入渗和产流。"],
    pair:["RUN1","RUN6"],preset:0,hash:"run-routines",
    hints:[
      ["Change the prescribed water-table depth while holding the other inputs fixed. Which partition responds?","固定其他输入，切换地下水埋深。哪种方案的产流发生了变化？"],
      ["#selected-process","Read how the schemes use water table depth","查方案如何使用地下水位"],
      ["#papers","Check the published evaluation","查已发表的评价结果"]
    ]
  },
  params: {
    heading:["Which matters more, parameters or schemes?","参数和方案，哪个影响更大？"],
    intro:["Test three runoff schemes against four soil settings under the same rainfall.","用同一场雨测试 3 个径流方案和 4 组土壤参数，看看两种影响能否简单相加。"],
    pair:["RUN3","RUN1","RUN6"],preset:0,hash:"run-factors",
    hints:[
      ["Play the parameter sets. Follow one color across groups, then compare different colors in one group. Try changing the metric to peak runoff.","点「逐组播放」，跟着同一种颜色看参数影响，再看同组不同颜色的方案差异。换成「产流峰值」，结论还一样吗？"],
      ["#run-routines","Look up soil-specific parameters","查不同土壤的查表值"],
      ["#study-wang-zha-2023","Read related studies","看相关研究"]
    ]
  },
  bridge: {
    heading:["Can changes offset each other?","径流怎样影响植物蒸腾？"],
    intro:["Follow soil water through β and stomatal conductance to transpiration.","跟踪土壤水分、β 因子和气孔导度，检查两项变化能否相互抵消。"],
    pair:["RUN3","RUN1"],preset:1,hash:"run-bridge",
    hints:[
      ["Keep the dry-soil example and compare Noah and CLM stress functions. Inspect the signs of the two changes.","保持干土情景，对比 Noah 与 CLM 水分胁迫函数。看两项改变对相对蒸腾的影响是否同向。"],
      ["#process-lab","Change the soil wetness","改变初始湿度"],
      ["#run-bridge-check","Recheck the interaction","再看交互效应"],
      ["#study-sensitivity","Find evidence from evaluations","看文献如何评估"]
    ]
  }
} as const;
export type LessonKey=keyof typeof lessons;
export function activeLesson(){
  const id=new URLSearchParams(location.search).get("lesson");
  return id && Object.hasOwn(lessons,id) ? id as LessonKey : null;
}
export function lessonPreset(){
  const id=activeLesson();
  if(!id)return null;
  const lesson=lessons[id];
  return {baseline:lesson.pair[0] as RunId,comparisons:lesson.pair.slice(1) as RunId[],conditions:{...scenarios[lesson.preset],boundary:"closed" as const}};
}
export function runSection(hash:string) {
  if(hash==="#run-source"||hash.startsWith("#run-source?"))return "run-source";
  if(hash==="#run-factors"||hash.startsWith("#run-factors="))return "run-factors";
  if(hash==="#run-bridge-check")return "run-bridge";
  if(hash.startsWith("#cross-events") || hash.startsWith("#run-cross-event"))return "run-cross-events";
  return ["#run-results","#run-principles","#run-bridge","#run-parameters","#run-routines"].includes(hash) ? hash.slice(1) : "process-lab";
}
