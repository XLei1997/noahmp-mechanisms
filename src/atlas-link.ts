// Keep the question and target in the fragment so a refresh restores the same
// evaluation without sending the text to GitHub Pages.
export function atlasHash(id:string,question="",target=""){
  const params=new URLSearchParams();
  if(question.trim())params.set("q",question.trim().slice(0,180));
  if(target)params.set("goal",target);
  const tail=params.toString();
  return "#study-map"+(id?"-"+id:"")+(tail?"?"+tail:"");
}
export function readAtlasHash(hash:string){
  const [route,tail]=hash.split("?",2);
  const params=new URLSearchParams(tail);
  const question=(params.get("q")??"").slice(0,180);
  const target=params.get("goal")??"";
  const id=route.startsWith("#study-map-")?route.slice(11):question||target?"":"lei-2025";
  return {id,question,target};
}
