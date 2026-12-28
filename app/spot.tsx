'use client';
import { useEffect, useRef } from 'react';
const AIM = 'button, a, select, input, summary, label.btn, label.pick, .itembtn';
/**
 * The brass ring that marks a spot in a photo also follows the mouse, and closes around whatever a click would use.
 * The normal pointer stays. Phones, and people who asked for less movement, never get this.
 */
export function Spot() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ring = el.current!, fine = matchMedia('(hover: hover) and (pointer: fine)'), calm = matchMedia('(prefers-reduced-motion: reduce)'); if (!fine.matches || calm.matches) return;
    let id = 0, x = 0, y = 0, over: Element | null = null, press = 0, last = 0; const now = { x: 0, y: 0, w: 30, h: 30, r: 15, on: 0 }; let first = true, sheets = 0;
    const step = (time: number) => {
      id = 0; const k = 1 - Math.exp(-Math.min(0.05, (time - last) / 1000 || 0.016) * 17); last = time;
      if (over && !over.isConnected) over = null;
      const box = over?.getBoundingClientRect(), to = { x, y, w: 30, h: 30, r: 15, on: 1 };
      if (box && box.width) { const css = getComputedStyle(over!), round = parseFloat(css.borderRadius) || 0, half = Math.min(box.width, box.height) / 2; Object.assign(to, { x: box.left + box.width / 2, y: box.top + box.height / 2, w: box.width + 12, h: box.height + 12, r: css.borderRadius.endsWith('%') ? half + 6 : Math.min(round, half) + 6 }); }
      if (first) { Object.assign(now, to, { on: 0 }); first = false; }
      let far = 0; for (const n of Object.keys(to) as (keyof typeof to)[]) { const d = to[n] - now[n]; now[n] += d * k; far = Math.max(far, Math.abs(n === 'on' ? d * 40 : d)); } press *= 1 - k;
      ring.style.cssText = `width:${now.w}px;height:${now.h}px;border-radius:${now.r}px;opacity:${now.on};transform:translate3d(${now.x - now.w / 2}px,${now.y - now.h / 2}px,0) scale(${1 - press * 0.12})`;
      if (far > 0.1 || press > 0.02) id = requestAnimationFrame(step);
    };
    const go = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(step); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return; x = e.clientX; y = e.clientY; const hit = (e.target as Element).closest?.(AIM) ?? null; over = hit && !(hit as HTMLButtonElement).disabled ? hit : null;
      // An open sheet sits above everything, so the ring steps up with it.
      const n = document.querySelectorAll('dialog[open]').length; if (n !== sheets || !ring.matches(':popover-open')) { sheets = n; try { ring.hidePopover(); ring.showPopover(); } catch { /* Older browsers show it under the sheet. */ } } go();
    };
    const down = () => { press = 1; go(); }, off = () => { ring.style.opacity = '0'; first = true; };
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down, { passive: true }); addEventListener('scroll', go, { passive: true, capture: true }); document.documentElement.addEventListener('pointerleave', off);
    return () => { cancelAnimationFrame(id); removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('scroll', go, { capture: true }); document.documentElement.removeEventListener('pointerleave', off); };
  }, []);
  return <div ref={el} className="spot" popover="manual" aria-hidden />;
}
