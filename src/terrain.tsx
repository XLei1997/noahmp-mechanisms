import { useRef } from "react";
import type { PointerEvent } from "react";
import { useCanvasAnimation } from "./canvas-animation";
import type { MotionClock } from "./canvas-animation";
import type { TerrainFrame } from "./valley-water";
import { drawSky } from "./valley-sky";
import { valley } from "./valley";
import type { Camera, Context } from "./valley";
import { cutaway, surface, rain, subsurface } from "./valley-water";
import type { Flow } from "./valley-water";
import "./terrain.css";
export type { Camera, Flow };
export { colors } from "./valley-water";

export const defaultCamera = { yaw: -.43, tilt: .47 };
type TerrainProps = {
  frame: TerrainFrame;
  camera: Camera;
  focus: Flow | null;
  playing: boolean;
  arrows: boolean;
  clock: MotionClock;
  onRotate: (yaw: number, tilt: number) => void;
  label: string;
};

export function drawTerrain(ctx: Context, w: number, h: number, { camera, frame, focus, arrows }: TerrainProps, phase: number) {
  const ratio = ctx.getTransform().a;
  const v = valley(w,h,Math.max(1.5,ratio),camera);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawSky(ctx,Math.ceil(w),Math.ceil(h),frame.rain,phase);

  const shadow = ctx.createRadialGradient(w*.5,h*.78,0,w*.5,h*.78,v.halfWidth*v.scale*1.12);
  shadow.addColorStop(0,"#031716d9");
  shadow.addColorStop(1,"#03171600");
  ctx.fillStyle = shadow;
  ctx.fillRect(0,0,w,h);
  ctx.drawImage(v.earth,0,0,w,h);
  cutaway(ctx,v,frame,focus);
  ctx.drawImage(v.field,0,0,w,h);
  surface(ctx,v,frame,focus,phase,arrows);
  ctx.drawImage(v.forest,0,0,w,h);
  if (frame.rain>0) {
    // Cooler, softer light in heavy rain. Keep the cutaway legible.
    const mist=ctx.createLinearGradient(0,h*.11,0,h*.74);
    mist.addColorStop(0,"#b6d7e13d");
    mist.addColorStop(.6,"#092e4294");
    mist.addColorStop(1,"#16334c00");
    ctx.globalAlpha=Math.min(.73,Math.sqrt(frame.rain/230));
    ctx.fillStyle=mist;
    ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=1;
  }
  rain(ctx,v,frame,focus,phase);
  subsurface(ctx,v,frame,focus,phase,arrows);
  ctx.restore();
}

export default function Terrain(props: TerrainProps) {
  const canvasRef = useCanvasAnimation(
    (context, width, height, phase) => drawTerrain(context, width, height, props, phase),
    props.playing, props.clock,
  );
  const pointer = useRef<{ x:number; y:number; id:number } | null>(null);
  function drag(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.current.x, dy = event.clientY - pointer.current.y;
    pointer.current = {id:event.pointerId,x:event.clientX,y:event.clientY};
    props.onRotate(dx * .007, dy * .0035);
  }
  return <canvas ref={canvasRef} className="ml-terrain" role="img" aria-label={props.label}
    onPointerDown={event => {
      if (event.button !== 0) return;
      pointer.current = {id:event.pointerId,x:event.clientX,y:event.clientY};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={drag} onPointerUp={() => { pointer.current = null; }} onPointerCancel={() => { pointer.current = null; }} />;
}
