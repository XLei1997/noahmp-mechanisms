import {useTranslation} from "./i18n";
import {num,signed} from "./column-tools";
import type {Metric} from "./column-tools";
import type {Phase} from "./column-data";
import type {Budget} from "./column-budget";
import {componentNames,accents,phaseKeys,contributing} from "./column-layers";
import "./column-contributions.css";

export const percentage=(v:number|null)=>v===null?"—":(v>0&&v<.0005?"<0.05":v<1&&v>.9995?">99.95":String(+(v*100).toFixed(1)))+"%";
export function useBudgetDescription(){
  const {t}=useTranslation();
  return (b:Budget)=>{
    const names=b.leaders.map(k=>t(...componentNames[k]));
    const terms=phaseKeys.filter(k=>b.parts[k]!==null).map(k=>t(...componentNames[k])+" "+signed(b.parts[k]!)+" mm");
    if(names.length)terms.push(t("Largest contribution","主导过程")+" "+names.join(" / "));
    if(b.ratio!==null)terms.push(t("Offset","相互抵消")+" "+num(b.cancelled)+" mm · "+percentage(b.ratio));
    return terms.join(" · ");
  };
}

type BarProps={b:Budget;phase?:Phase;select:(key:Phase)=>void;metric:Metric;net:number};
export function Contributions({b,phase,select,metric,net}:BarProps){
  const {t}=useTranslation();
  const keys=contributing(metric);
  const max=Math.max(...keys.map(k=>Math.abs(b.parts[k]!)));
  return <div className="ct-breakdown" data-terms={keys.length}>
    {keys.map(k=>{
      const part=b.parts[k]!;
      const largest=b.leaders.includes(k);
      const extent=max>1e-10?Math.abs(part)*50/max:0;
      const name=t(...componentNames[k]);
      return <button key={k} type="button" data-process={k} data-leading={largest}
        aria-pressed={phase===undefined?undefined:phase===k} onClick={()=>select(k)}
        title={t("Open this process in the paired columns and equations","在动画和公式中查看此过程")}>
        <span><i style={{background:accents[k]}}/>{name}
          {largest&&<em>{b.leaders.length>1?t("Tie","并列"):t("Largest","主导")}</em>}</span>
        <b>{signed(part)} mm</b>
        <span className="ct-track" aria-hidden="true">
          <i style={{width:extent+"%",left:(part<0?50-extent:50)+"%",background:part<0?"#195b94":"#b14314"}}/>
        </span>
      </button>;
    })}
    <div className="ct-result">
      <span>{t("Net gap","净差值")} <b>{signed(net)} mm</b></span>
      {keys.length>1&&<span>{t("Offset","抵消量")} <strong>{num(b.cancelled)} mm · {percentage(b.ratio)}</strong></span>}
    </div>
  </div>;
}

export function BudgetHelp({metric}:{metric:Metric}){
  const {t}=useTranslation();
  const identities={
    total:t("Δtotal = Δinitial runoff + Δoverflow + Δsubsurface","Δ总径流 = Δ初次产流 + Δ溢流 + Δ地下排水"),
    surface:t("Δsurface = Δinitial runoff + Δoverflow","Δ地表径流 = Δ初次产流 + Δ溢流"),
    infiltration:t("Δnet infiltration = −Δinitial runoff − Δoverflow","Δ净入渗 = −Δ初次产流 − Δ溢流"),
    subsurface:t("Δsubsurface = source discharge − teaching discharge","Δ地下径流 = 源码地下排水 − 教学地下排水")
  };
  return <details className="ct-help">
    <summary>{identities[metric]}　<span>{t("How to read the map","计算方法")}</span></summary>
    <p>{t("Δ is source minus teaching. Compare contributions at the same time within each cell. Cumulative modes sum each signed term first. The largest absolute term determines the dominant process. Colors identify terms in a water balance. They do not establish an independent cause.",
      "Δ 表示源码减教学。每个格子的分项取自同一时段。累计模式先分别累计各项的有符号差值。绝对贡献最大的项为主导过程。这是水量收支分解，各过程之间的相互影响仍然存在。")}</p>
    {metric==="infiltration"&&<p>{t("With identical rainfall, additional surface runoff reduces net infiltration by the same amount. The signs of both surface terms are reversed.",
      "两侧来水相同，地表径流增加多少，净入渗就减少多少。因此两项贡献都取反号。")}</p>}
    {metric!=="subsurface"?<>
      <p>{t("The soil term is saturation overflow after redistribution. Water exchanged between layers stays inside the column. Its effects on later discharge and runoff can appear in the other terms.",
        "传水与溢流项只计土壤重新分配水分后溢出地表的水量。层间传水仍在土柱内部，它对后续产流和地下排水的影响也会体现在其他项中。")}</p>
      <p>{t("Let P sum the positive terms and N sum the magnitudes of negative terms. The amount offset is min(P, N). The cancellation percentage is 2 × min(P, N) / (P + N) × 100%. For +3 and −2 mm the net is +1 mm, with 2 mm offset and 80% cancellation. A dash denotes a negligible denominator. Check the amount as well as the percentage.",
        "记正贡献之和为 P，负贡献绝对值之和为 N。抵消量 = min(P, N)，抵消率 = 2 × min(P, N) / (P + N) × 100%。例如 +3 和 −2 mm 的净差为 +1 mm，抵消量为 2 mm，抵消率为 80%。分母接近零时显示「—」。高抵消率也可能对应很小的水量，建议结合抵消量判断。")}</p>
    </>:<p>{t("This flux has a single term. Select total runoff to compare opposing contributions.","地下径流只有一个直接收支项。选择总径流可查看不同过程的抵消。")}</p>}
  </details>;
}
