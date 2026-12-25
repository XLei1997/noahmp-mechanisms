// Only authored, static math goes into the renderer. Reference fragments point
// to the same upstream commit as the rest of the guide.
export const m = String.raw;
export type Formula = {
  kind:"model"|"principle"|"switch";
  tex:string;
  explanation:[string,string];
  symbols:[string,string];
  source:string;
  variants?:Record<string,Formula>;
};
export function eq(kind:Formula["kind"],tex:string,en:string,zh:string,enSymbols:string,zhSymbols:string,
  source:string,variants?:Formula["variants"]):Formula {
  return {kind,tex,explanation:[en,zh],symbols:[enSymbols,zhSymbols],source,variants};
}
