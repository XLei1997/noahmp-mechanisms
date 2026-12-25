import { useEffect, useRef, useState } from "react";
import { ChevronDown, Calculator, CloudRain, ChartSpline, Waypoints, SlidersHorizontal, CloudSunRain, Code2, Leaf, Grid2X2 } from "lucide-react";
import { useTranslation } from "./i18n";
import "./run-navigation.css";

export default function RunNavigation({section,active}:{section:string;active:boolean}) {
  const {t}=useTranslation();
  const [expanded,setExpanded]=useState(false);
  const toggle=useRef<HTMLButtonElement>(null);
  const main=[
    {id:"process-lab",icon:CloudRain,name:t("Animation","降雨动画")},
    {id:"run-calculation",icon:Calculator,name:t("Live math","公式联动")},
    {id:"run-source",icon:Code2,name:t("Source comparison","源码对照")},
    {id:"run-results",icon:ChartSpline,name:t("Results","曲线与水量")},
    {id:"run-principles",icon:Waypoints,name:t("Flow paths","产流分解")},
  ];
  const tools=[
    {id:"run-cross-events",icon:CloudSunRain,name:t("Compare events","跨事件对比"),hint:t("Compare storms and dry periods. Export a report.","比较暴雨和干旱时段，导出报告。")},
    {id:"run-parameters",icon:SlidersHorizontal,name:t("Single parameter","单参数调节"),hint:t("Change one value and track runoff.","只改一个参数，看径流变化。")},
    {id:"run-factors",icon:Grid2X2,name:t("Schemes × parameters","方案 × 参数"),hint:t("See how schemes respond to the same change.","比较各方案对参数变化的响应。")},
    {id:"run-bridge",icon:Leaf,name:t("Runoff and transpiration","径流与蒸腾"),hint:t("Follow soil moisture to transpiration.","看土壤湿度如何影响蒸腾。")},
    {id:"run-routines",icon:Code2,name:t("Fortran samples","源码算例"),hint:t("Check one step from the model code.","查看模型源码的单步计算结果。")},
  ];
  const current=tools.find(tool=>tool.id===section);
  useEffect(()=>{setExpanded(false);},[active,section]);
  return <nav className="run-tabs rn-tabs" aria-label={t("Runoff tools","径流实验功能")}
    onKeyDown={event=>{if(event.key==="Escape"&&expanded){setExpanded(false);toggle.current?.focus();}}}>
    <div className="rn-primary">
      {main.map(({id,icon:Icon,name})=><a key={id} href={"#"+id} aria-current={section===id?"page":undefined} onClick={()=>setExpanded(false)}>
        <Icon size={16} aria-hidden="true"/>{name}
      </a>)}
      <button ref={toggle} type="button" aria-expanded={expanded} aria-controls="rn-tools" data-current={!!current}
        onClick={()=>setExpanded(v=>!v)}>
        {t("More tools","更多实验")}{current&&<span> · {current.name}</span>}<ChevronDown size={15} aria-hidden="true"/>
      </button>
    </div>
    <div hidden={!expanded} id="rn-tools">
      {tools.map(({id,icon:Icon,name,hint})=><a key={id} href={"#"+id} aria-current={section===id?"page":undefined}
        onClick={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey){setExpanded(false);toggle.current?.focus();}}}>
        <Icon size={18} aria-hidden="true"/><span>{name}</span><small>{hint}</small>
      </a>)}
    </div>
    {current&&!expanded&&<div className="rn-current">{current.name}</div>}
  </nav>;
}
