import type { ReactNode } from "react";

export function Range({label,value,min,max,step,unit,onChange}:{
  label:string;value:number;min:number;max:number;step:number;unit:string;onChange:(value:number)=>void;
}) {
  return <label className="ml-range">
    <span className="ml-range-label"><span>{label}</span><output aria-live="off">{value.toLocaleString("en-US",{maximumFractionDigits:2})}<small> {unit}</small></output></span>
    <input type="range" aria-label={label} aria-valuetext={value+" "+unit} value={value} min={min} max={max} step={step} onChange={event=>onChange(Number(event.target.value))}/>
    <span className="ml-range-ends"><span>{min} {unit}</span><span>{max} {unit}</span></span>
  </label>;
}
export function Select({label,children}:{label:string;children:ReactNode}) {
  return <label className="ml-select-label"><span>{label}</span>{children}</label>;
}
export const fixed = (value: number, digits=1) => (Math.abs(value) < .5 * 10 ** -digits ? 0 : value).toFixed(digits);
export function SchemeMark({side}:{side:"A"|"B"}) {
  return <span className={"ml-mark ml-mark-"+side.toLowerCase()}>{side}</span>;
}
