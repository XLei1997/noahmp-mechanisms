import { useCanvasAnimation } from "./canvas-animation";
import { blit, haze, landscape, line, noise, oval, surface } from "./process-landscape";
import type { Context, Point } from "./process-landscape";
import type { Process } from "./process-math";

type VisualProps = {
  kind: Process;
  value: number | null;
  secondary: number;
  parameter: number;
  resistance?: number | null;
  label: string;
  playing: boolean;
};

function precipitation(ctx: Context, p: VisualProps, time: number) {
  for (let i = 0; i < 5; i++) {
    haze(ctx, 73 + 70*i + 14*Math.sin(time*.3 + i), 32 + 3*Math.cos(time*.5 + i),
      72, 21, "#e3edf133");
  }
  if (p.value == null) return;

  // The count indicates the water equivalent of the event. The model supplies
  // phase fractions, not particle mass, settling speeds or snow accumulation.
  const count = Math.round(18 + 115 * Math.sqrt(p.parameter / 60));
  for (let i = 0; i < count; i++) {
    const v = (i + .5) / count;
    const [x,y] = surface(.02 + .96 * noise(i+24), v);
    const frozen = ((i * .61803399 + .5) % 1) < p.value;
    const travel = y - 27 - 14*noise(i+848);
    const duration = travel / (frozen ? 27 + 21*noise(i) : 168 + 81*noise(i));
    const landing = frozen ? .21 : .14;
    const t = ((noise(i+201) + time / (duration + landing)) % 1) * (duration + landing);
    const fade = Math.min(1, t / duration * 5) * (.52 + v*.48);
    const r = .54 + noise(i+56)*.96 + v*.45;
    if (t < duration) {
      const a = 1 - t / duration;
      const py = y - a*travel;
      ctx.globalAlpha = fade;
      if (frozen) {
        const px = x - 11*a + Math.sin(time*2.1 + i) * Math.min(a*4,1)*6;
        oval(ctx,px,py,r*1.8,r*1.8,"#dcfaff31");
        oval(ctx,px,py,r,r*(.72+.28*Math.sin(i+time*3)),"#f1fcff");
      } else {
        const dx = a*travel*.135, length = 4 + r*4;
        line(ctx,[x-dx-length*.135,py-length],[x-dx,py],"#7dcffebd",.6 + r*.4);
        line(ctx,[x-dx-.38,py-2.8],[x-dx,py],"#d4f4ff",.8 + r*.44);
      }
    } else {
      const u = (t-duration) / landing;
      ctx.globalAlpha = fade * (1-u);
      if (frozen) oval(ctx,x,y,r*1.36,r*.58,"#e2f4ff");
      else {
        oval(ctx,x,y,1+6*u,.4+1.45*u,"#c2efffc0");
        for (const sign of [-1,1]) {
          const lift = 4*u*(1-u)*(2+noise(i+sign)*3.5);
          oval(ctx,x+sign*(1+u*6),y-lift,.78,.96,"#dbf4ff");
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

function sunlight(ctx: Context, p: VisualProps, canopy: ReturnType<typeof landscape>, time: number) {
  const angle = p.parameter * Math.PI/180, dx = Math.sin(angle), dy = Math.cos(angle);
  const beams = 22;
  // Apportion a partial beam at the threshold to retain small gap differences.
  const through = (i: number) => Math.min(1, Math.max(0,(p.value ?? 0)*beams - ((i*13)%beams)));
  function beam(i: number, end: Point, intensity: number, transmitted: boolean) {
    const [x,y] = end;
    const length = Math.min((420-x)/Math.max(.01,dx), (y-4)/dy);
    if (length <= 0 || intensity <= 0) return;
    const at = (d: number): Point => [x+d*dx,y-d*dy];
    const start = at(length);
    const ray = ctx.createLinearGradient(...start,x,y);
    ray.addColorStop(0,"#fff8bf00");
    ray.addColorStop(.36,transmitted ? "#ffdf79c2" : "#ffde7f77");
    ray.addColorStop(1,transmitted ? "#fff4b7" : "#ffd886ad");
    ctx.globalAlpha = intensity;
    line(ctx,start,end,ray,transmitted ? 1.7 : 1.1);
    const u = (time*.83 + i*.264) % 1;
    ctx.globalAlpha = intensity * Math.min(1,u*7);
    line(ctx,at(length*(1-u)),at(Math.max(0,length*(1-u)-8)),"#fffbda",1.8);
    if (transmitted) {
      haze(ctx,x,y,15,5,"#f9d956cc");
      oval(ctx,x,y,5,1.6,"#fff29aca");
    } else {
      haze(ctx,x,y,9,9,"#ffca5ab5");
    }
    ctx.globalAlpha = 1;
  }

  // Cast direct light behind the crowns. Only rays passing through gaps mark
  // the ground. The other rays enter the two-stream solver at the canopy.
  for (let i = 0; i < beams; i++) {
    const ground = surface((i+.5)/beams, .78+.17*noise(i+96));
    beam(i,ground,through(i),true);
  }
  if (!canopy) return;
  blit(ctx,canopy.image);
  for (let i = 0; i < beams; i++) {
    const crown = canopy.crowns[i % canopy.crowns.length];
    const a = angle + 1.56*(noise(i+940)-.5);
    const hit: Point = [crown.x+crown.radius*.91*Math.sin(a),crown.y-crown.radius*.73*Math.cos(a)];
    beam(i,hit,1-through(i),false);
  }
}

function vapor(ctx: Context, p: VisualProps, time: number) {
  // Visual cue for ease of transfer at equal driving conditions, not an ET flux.
  const ease = 1 / (1 + Math.sqrt(Math.max(0, p.resistance ?? 0)/300));
  const density = .28 + ease*.72;
  for (let i=0; i<17; i++) {
    const u = (i+.5)/17, snowy = u < (p.value ?? 0);
    const [x,base] = surface(u,.15+.7*noise(i+9),true);
    const y = base - (snowy ? 7 : 0);
    const height = (49 + 36*noise(i+17)) * (.66+.34*ease);
    const point = (t: number): Point => [
      x + t*(6 + 9*Math.sin(i + time*1.16 - t*5)) + 3*Math.sin(t*8 + i)*Math.sin(Math.PI*t),
      y - height*t,
    ];
    const wisp = ctx.createLinearGradient(x,y,x,y-height);
    wisp.addColorStop(0,"#88e4de00");
    wisp.addColorStop(.21,"#bbfff5be");
    wisp.addColorStop(.63,"#c6fbf6a4");
    wisp.addColorStop(1,"#c6fbf600");
    ctx.beginPath();
    for (let step=0; step<=16; step++) ctx.lineTo(...point(step/16));
    ctx.strokeStyle = wisp;
    ctx.globalAlpha = density*.13;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.globalAlpha = density*.83;
    ctx.lineWidth = 1.35;
    ctx.stroke();
    for (let j=0; j<2; j++) {
      const t = (noise(i+8) + j*.5 + time*(.23+.48*ease)*(.8+.3*noise(i)))%1;
      const [px,py] = point(t);
      ctx.globalAlpha = Math.sin(Math.PI*t) * density;
      oval(ctx,px,py,1.6,2.1,"#d0fff8");
    }
  }
  ctx.globalAlpha = 1;
}

export default function ProcessVisual(props: VisualProps) {
  const canvas = useCanvasAnimation((ctx,width,height,phase) => {
    ctx.clearRect(0,0,width,height);
    const scale = Math.min(width/428,height/228);
    ctx.save();
    ctx.translate((width-428*scale)/2,(height-228*scale)/2);
    ctx.scale(scale,scale);
    ctx.lineCap = "round";
    const canopy = landscape(ctx,props,width,height);
    if (props.kind === "PTP") precipitation(ctx,props,phase);
    else if (props.kind === "RAD") sunlight(ctx,props,canopy,phase);
    else vapor(ctx,props,phase);
    ctx.restore();
  }, props.playing && !(props.kind === "PTP" && props.value == null));
  return <canvas className="ml-process-art" ref={canvas} role="img" aria-label={props.label}/>;
}
