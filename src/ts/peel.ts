// The bottom-right corner of a post-it curling up, like paper: the edges
// leave the sheet in a curve, the lift springs, and it leans to the pointer.
import { gsap } from "gsap";

const SVG = "http://www.w3.org/2000/svg";
const ALONG_BOTTOM = 42; // px of the bottom edge that comes up
const ALONG_RIGHT = 30; // px of the right edge that comes up
const LEAN = 5; // px those change with the pointer
const ROLL = 0.72; // how far the tip rolls back (1 = folded flat)

let count = 0;

/** Returns a function that lifts (or lays down) the corner for a given reason. */
export function initPeel(note: HTMLElement) {
  const id = `peel-${count++}`;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "help-note-peel");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `
    <linearGradient id="${id}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#e2e48f"/>
      <stop offset="0.35" stop-color="#fbfdc4"/>
      <stop offset="0.7" stop-color="#eef0a4"/>
      <stop offset="1" stop-color="#dfe18c"/>
    </linearGradient>
    <path fill="url(#${id})"/>`;
  note.append(svg);
  const gradient = svg.querySelector("linearGradient")!;
  const flap = svg.querySelector("path")!;

  const state = { lift: 0, leanX: 0, leanY: 0 };

  const draw = () => {
    const lift = Math.max(0, state.lift);
    if (lift < 0.01) {
      flap.removeAttribute("d");
      note.style.removeProperty("--paper");
      return;
    }
    const w = note.offsetWidth;
    const h = note.offsetHeight;
    const a = (ALONG_BOTTOM + state.leanX) * lift;
    const b = (ALONG_RIGHT + state.leanY) * lift;

    // where the curl starts on each edge, and the corner mirrored over that line
    const p = [w - a, h];
    const q = [w, h - b];
    const k = (2 * a * b * ROLL) / (a * a + b * b);
    const tip = [w - b * k, h - a * k];
    // outside of the roll: bulges from the line p-q towards the old corner
    const roll = `${w - a * 0.3} ${h - b * 0.3}`;

    flap.setAttribute(
      "d",
      `M${p} Q${roll} ${q}` +
        `C${w} ${h - b * 1.12} ${tip[0] + b * 0.3} ${tip[1] - a * 0.06} ${tip}` +
        `C${tip[0] - b * 0.08} ${tip[1] + a * 0.3} ${w - a * 1.12} ${h} ${p}Z`
    );
    note.style.setProperty("--paper", `path("M0 0H${w}V${q[1]}Q${roll} ${p}H0Z")`);

    // shade across the roll, from its outside to the tip
    gradient.setAttribute("x1", String(w - a * 0.35));
    gradient.setAttribute("y1", String(h - b * 0.35));
    gradient.setAttribute("x2", String(tip[0]));
    gradient.setAttribute("y2", String(tip[1]));
  };

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reasons = new Set<string>();
  let up = false;

  const lift = (reason: string, on: boolean) => {
    if (on) reasons.add(reason);
    else reasons.delete(reason);
    if (up === reasons.size > 0) return;
    up = !up;
    gsap.to(state, {
      lift: up ? 1 : 0,
      duration: still.matches ? 0 : up ? 1.1 : 0.55,
      ease: up ? "elastic.out(1, 0.6)" : "power3.out",
      overwrite: "auto",
      onUpdate: draw,
      onComplete: draw,
    });
  };

  note.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch") lift("hover", true);
  });
  note.addEventListener("pointerleave", () => lift("hover", false));
  note.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || still.matches) return;
    const rect = note.getBoundingClientRect();
    gsap.to(state, {
      leanX: ((event.clientX - rect.left) / rect.width - 0.5) * 2 * -LEAN,
      leanY: ((event.clientY - rect.top) / rect.height - 0.5) * 2 * -LEAN,
      duration: 0.6,
      ease: "power2.out",
      overwrite: "auto",
      onUpdate: draw,
    });
  });
  note.addEventListener("focus", () => lift("focus", note.matches(":focus-visible")));
  note.addEventListener("blur", () => lift("focus", false));

  return lift;
}
