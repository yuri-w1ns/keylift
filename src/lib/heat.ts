/** Heat of the logo, 0 (cold) to 1 (glowing). Clicks add heat, time takes it away. */
const HEAT_PER_CLICK = 0.09;
const COOLING_PER_SECOND = 0.2;
/** The first clicks change nothing, so a normal click on the logo looks normal */
const VISIBLE_FROM = 0.2;

export const heatUp = (heat: number) => Math.min(1, heat + HEAT_PER_CLICK);

export const coolDown = (heat: number, ms: number) =>
  Math.max(0, heat - (COOLING_PER_SECOND * ms) / 1000);

/** How strong the effect looks: 0 below the threshold, then a smooth rise to 1. */
export function glow(heat: number): number {
  const t = Math.max(0, (heat - VISIBLE_FROM) / (1 - VISIBLE_FROM));
  return t * t * (3 - 2 * t);
}
