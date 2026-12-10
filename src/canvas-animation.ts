import { useEffect, useRef } from "react";

type Draw = (context: CanvasRenderingContext2D, width: number, height: number, phase: number) => void;

export function useCanvasAnimation(draw: Draw, playing: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef({ draw, playing });
  const repaint = useRef<() => void>(() => {});

  useEffect(() => {
    current.current = { draw, playing };
    repaint.current();
  }, [draw, playing]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let visible = true;
    let dirty = true;
    let request = 0;
    let lastPaint = 0;
    let lastAdvance = 0;
    let phase = 0;

    const schedule = () => {
      if (!request && visible && width && height) request = requestAnimationFrame(paint);
    };

    function paint(now: number) {
      request = 0;
      const active = current.current.playing && !motion.matches;
      if (active && lastAdvance) phase += Math.min((now - lastAdvance) / 1000, .1);
      lastAdvance = active ? now : 0;
      if (dirty || (active && now - lastPaint >= 32)) {
        current.current.draw(context!, width, height, phase);
        dirty = false;
        lastPaint = now;
      }
      if (active) schedule();
    }

    function invalidate() {
      dirty = true;
      schedule();
    }

    const resize = () => {
      const bounds = element.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      if (!width || !height) return;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(width * pixelRatio);
      element.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      invalidate();
    };
    const resizeObserver = new ResizeObserver(resize);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      lastAdvance = 0;
      if (!visible) {
        cancelAnimationFrame(request);
        request = 0;
      }
      invalidate();
    });
    repaint.current = invalidate;
    motion.addEventListener("change", invalidate);
    resizeObserver.observe(element);
    intersection.observe(element);
    resize();

    return () => {
      cancelAnimationFrame(request);
      motion.removeEventListener("change", invalidate);
      resizeObserver.disconnect();
      intersection.disconnect();
      repaint.current = () => {};
    };
  }, []);

  return canvas;
}
