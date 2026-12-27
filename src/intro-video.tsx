import {useLayoutEffect,useRef,useState} from "react";
import {ArrowUpRight,ChevronRight,Play,X} from "lucide-react";
import {useTranslation} from "./i18n";
import "./intro-video.css";

const base=import.meta.env.BASE_URL+"intro/";
const movie=base+"noahmp-tour-zh.mp4";

export function IntroVideo({open,setOpen}:{open:boolean;setOpen:(value:boolean)=>void}){
  const {t,language}=useTranslation();
  const trigger=useRef<HTMLButtonElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const video=useRef<HTMLVideoElement>(null);
  const [failed,setFailed]=useState(false);
  const title=t("Noah-MP Process Lab · Mandarin narration","Noah-MP 物理过程实验室 · 中文配音");

  useLayoutEffect(()=>{
    const player=video.current;
    if(!open||!player)return;
    dialog.current?.showModal();
    // Keep native controls available if the browser requires another tap.
    void player.play().catch(()=>{});
    return ()=>{
      player.pause();
      player.removeAttribute("src");
      player.load();
    };
  },[open]);

  return <>
    <button ref={trigger} className="intro-watch" type="button" aria-haspopup="dialog" aria-controls="intro-tour"
      onClick={()=>{setFailed(false);setOpen(true)}}>
      <Play size={16} fill="currentColor" aria-hidden="true"/>
      {t("Watch the tour","观看网站介绍")} <span>0:52</span>
    </button>
    <dialog id="intro-tour" ref={dialog} className="intro-tour" aria-labelledby="intro-tour-title"
      onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close()}}
      onClose={()=>{setOpen(false);trigger.current?.focus({preventScroll:true})}}>
      <div>
        <header>
          <h2 id="intro-tour-title">{title}</h2>
          <button type="button" aria-label={t("Close video","关闭视频")} onClick={()=>dialog.current?.close()}>
            <X size={20} aria-hidden="true"/>
          </button>
        </header>
        {open&&<video ref={video} aria-label={title} controls playsInline poster={base+"poster.jpg"} src={movie}
          onLoadedMetadata={event=>{
            // Apply the site language once, after the browser has picked its own default.
            for(const track of Array.from(event.currentTarget.textTracks)){
              track.mode=track.language===language?"showing":"disabled";
            }
          }}
          onError={event=>{if(event.target===event.currentTarget&&event.currentTarget.error)setFailed(true)}}>
          <track kind="subtitles" src={base+"narrated-zh.vtt"} srcLang="zh" label="简体中文" default={language==="zh"}/>
          <track kind="subtitles" src={base+"narrated-en.vtt"} srcLang="en" label="English" default={language==="en"}/>
        </video>}
        {failed&&<p role="alert">{t("Video playback failed. Try the MP4 link below.","视频未能播放，请尝试下方的「打开原片」链接。")}</p>}
        <footer>
          <nav aria-label={t("Explore the lab","继续探索")} onClick={event=>{
            if((event.target as Element).closest("a"))dialog.current?.close();
          }}>
            <a href="#process-catalog">{t("Processes","过程原理")}<ChevronRight size={14}/></a>
            <a href="#run-source">{t("Source comparison","源码对照")}<ChevronRight size={14}/></a>
            <a href="#study-map">{t("Map & questions","地图与问答")}<ChevronRight size={14}/></a>
          </nav>
          <a href={movie} target="_blank" rel="noreferrer" onClick={()=>video.current?.pause()}>
            {t("Open MP4","打开原片")} <ArrowUpRight size={15}/>
          </a>
        </footer>
      </div>
    </dialog>
  </>;
}
