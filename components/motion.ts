import type { PointerEvent } from 'react';

/** Spread onto a card to make it lean towards the pointer and catch the light. The CSS springs it back. */
export const tilt = {
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget, r = el.getBoundingClientRect(), x = (e.clientX - r.x) / r.width, y = (e.clientY - r.y) / r.height;
    el.style.setProperty('--ry', `${(x - 0.5) * 12}deg`); el.style.setProperty('--rx', `${(0.5 - y) * 12}deg`);
    el.style.setProperty('--gx', `${x * 100}%`); el.style.setProperty('--gy', `${y * 100}%`);
  },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty('--ry', '0deg'); e.currentTarget.style.setProperty('--rx', '0deg'); },
};
