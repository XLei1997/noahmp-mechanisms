import type {Setting} from "./column-data";
import {compareColumn,info} from "./column-data";

const assets=import.meta.glob<string>("./column-runs/*.bin",{query:"?url",import:"default",eager:true});
const cache=new Map<string,ArrayBuffer>();
export async function loadColumn(setting:Setting,signal:AbortSignal){
  const {key,file}=info(setting);
  let buf=cache.get(key);
  if(!buf){
    const path=assets["./column-runs/"+key+".bin"];
    if(!path)throw Error("Unknown run");
    const res=await fetch(path,{signal});
    if(!res.ok)throw Error(String(res.status));
    buf=await res.arrayBuffer();
    if(buf.byteLength!==file.bytes)throw Error("Incomplete solver file");
    if(globalThis.crypto?.subtle){
      const digest=await crypto.subtle.digest("SHA-256",buf);
      const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
      if(hex!==file.sha256)throw Error("Invalid solver file");
    }
    cache.set(key,buf);
  }
  return compareColumn(setting,buf);
}
