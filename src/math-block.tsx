import {memo,useLayoutEffect,useMemo,useRef} from "react";
import katex from "katex";
import "katex/dist/katex-swap.min.css";
import {useTranslation} from "./i18n";
import "./math-block.css";

export default memo(function MathBlock({tex}:{tex:string}){
  // Locally authored TeX and numeric substitutions. KaTeX emits HTML and accessible MathML.
  const markup=useMemo(()=>katex.renderToString(tex,{displayMode:true,throwOnError:true,trust:false,strict:"error",output:"htmlAndMathml"}),[tex]);
  const {t}=useTranslation();
  const refit=useRef<(()=>void)|null>(null);
  const box=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=box.current!;
    // Measure the typeset width after fonts load. Keep text legible if a
    // small screen still needs horizontal panning inside the equation.
    function fit(){
      el.style.removeProperty("font-size");
      const style=getComputedStyle(el);
      const available=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
      const math=el.querySelector<HTMLElement>(".katex-display");
      if(!math||available<=0)return;
      const width=math.getBoundingClientRect().width;
      if(width>available+0.5)el.style.fontSize=Math.max(13,parseFloat(style.fontSize)*(available-2)/width)+"px";
      el.tabIndex=el.scrollWidth>el.clientWidth+1?0:-1;
    }
    refit.current=fit;
    const observer=new ResizeObserver(fit);
    observer.observe(el.parentElement!);
    return ()=>{observer.disconnect();refit.current=null};
  },[]);
  // Keep the resize observer across step changes, and preserve the reader's
  // horizontal position on a long equation during playback.
  useLayoutEffect(()=>{
    refit.current?.();
    if(document.fonts.status==="loading")void document.fonts.ready.then(()=>refit.current?.());
  },[tex]);
  return <div ref={box} className="fm-display" tabIndex={0} role="group" aria-label={t("Equation","计算公式")} dangerouslySetInnerHTML={{__html:markup}}/>;
});
