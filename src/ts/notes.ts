// Post-its on the cutting mat: pick them up and put them anywhere on it.
// Mouse/pen drag straight away; touch needs a short hold so that swiping
// over a note still scrolls the page; arrow keys move the focused note.

import { initPeel } from "./peel";

// px kept free between a note and the rim of the mat
const EDGE = 14;
const EDGE_PHONE = 2; // below 480px, where the notes start at the rim
const HOLD_MS = 220;
const SWIPE_PX = 8;
const KEY_STEP = 20;

export function initNotes() {
  const mat = document.querySelector<HTMLElement>(".help-board");
  if (!mat) return;

  const notes = Array.from(mat.querySelectorAll<HTMLElement>(".help-note"));
  const resets: (() => void)[] = [];
  let top = 1;

  notes.forEach((note) => {
    // offset from the note's own place in the grid
    let x = 0;
    let y = 0;
    let grabX = 0;
    let grabY = 0;
    let dragging = false;
    const peel = initPeel(note);

    const moveTo = (nextX: number, nextY: number) => {
      const edge = window.innerWidth < 480 ? EDGE_PHONE : EDGE;
      const clamp = (v: number, start: number, size: number, room: number) =>
        Math.max(edge - start, Math.min(room - size - start - edge, v));
      x = clamp(nextX, note.offsetLeft, note.offsetWidth, mat.clientWidth);
      y = clamp(nextY, note.offsetTop, note.offsetHeight, mat.clientHeight);
      note.style.setProperty("--x", `${x}px`);
      note.style.setProperty("--y", `${y}px`);
    };

    // measured against the mat, so scrolling mid-drag keeps the note in hand
    const grab = (clientX: number, clientY: number) => {
      const rect = mat.getBoundingClientRect();
      grabX = clientX - rect.left - x;
      grabY = clientY - rect.top - y;
      dragging = true;
      note.style.zIndex = String(++top);
      note.classList.add("is-dragging");
      peel("drag", true);
    };
    const drag = (clientX: number, clientY: number) => {
      const rect = mat.getBoundingClientRect();
      moveTo(clientX - rect.left - grabX, clientY - rect.top - grabY);
    };
    const drop = () => {
      dragging = false;
      note.classList.remove("is-dragging");
      peel("drag", false);
    };

    // Mouse and pen
    note.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || event.button !== 0) return;
      note.setPointerCapture(event.pointerId);
      grab(event.clientX, event.clientY);
    });
    note.addEventListener("pointermove", (event) => {
      if (dragging && event.pointerType !== "touch") drag(event.clientX, event.clientY);
    });
    note.addEventListener("lostpointercapture", (event) => {
      if (event.pointerType !== "touch") drop();
    });

    // Touch
    let hold = 0;
    let startX = 0;
    let startY = 0;
    const release = () => {
      window.clearTimeout(hold);
      drop();
    };
    note.addEventListener(
      "touchstart",
      (event) => {
        release();
        if (event.touches.length !== 1) return;
        ({ clientX: startX, clientY: startY } = event.touches[0]);
        hold = window.setTimeout(() => grab(startX, startY), HOLD_MS);
      },
      { passive: true }
    );
    note.addEventListener(
      "touchmove",
      (event) => {
        const { clientX, clientY } = event.touches[0];
        if (dragging) {
          event.preventDefault();
          drag(clientX, clientY);
        } else if (Math.hypot(clientX - startX, clientY - startY) > SWIPE_PX) {
          window.clearTimeout(hold);
        }
      },
      { passive: false }
    );
    note.addEventListener("touchend", release);
    note.addEventListener("touchcancel", release);

    // a tap brings an overlapped note to the front
    note.addEventListener("click", () => {
      note.style.zIndex = String(++top);
    });

    // Keyboard
    note.addEventListener("keydown", (event) => {
      const step = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[event.key];
      if (!step) return;
      event.preventDefault();
      note.style.zIndex = String(++top);
      moveTo(x + step[0] * KEY_STEP, y + step[1] * KEY_STEP);
    });

    resets.push(() => {
      x = y = 0;
      note.style.removeProperty("--x");
      note.style.removeProperty("--y");
    });
  });

  // a new width reflows the grid: put every note back in its place
  let width = mat.clientWidth;
  new ResizeObserver(() => {
    if (mat.clientWidth === width) return;
    width = mat.clientWidth;
    resets.forEach((reset) => reset());
  }).observe(mat);
}
