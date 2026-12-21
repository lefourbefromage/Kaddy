"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";

const GAP = 6; // between the field and its list (top/bottom: calc(100% + 6px) in the CSS)
const MARGIN = 8; // kept free at the edge of the visible area
const ENOUGH = 180; // room for about four options: below that, the list may open upwards
const FLOOR = 96;

/**
 * Fits an absolutely positioned dropdown (list) under its anchor in the room actually visible:
 * above the mobile bottom bar and the on-screen keyboard (visual viewport). Writes max-height
 * on the list and sets data-up when it should open above the anchor instead. `cap`: the list is
 * never taller than this, even with room to spare.
 */
export function useDropdownSpace(
  anchor: RefObject<HTMLElement | null>,
  list: RefObject<HTMLElement | null>,
  open: boolean,
  cap = Infinity,
) {
  // Every render: the options change as the user types.
  useLayoutEffect(() => {
    if (open) fit(anchor.current, list.current, cap);
  });

  useEffect(() => {
    if (!open) return;
    const refit = () => fit(anchor.current, list.current, cap);
    const vv = window.visualViewport;
    window.addEventListener("scroll", refit, true);
    window.addEventListener("resize", refit);
    vv?.addEventListener("resize", refit);
    vv?.addEventListener("scroll", refit);
    return () => {
      window.removeEventListener("scroll", refit, true);
      window.removeEventListener("resize", refit);
      vv?.removeEventListener("resize", refit);
      vv?.removeEventListener("scroll", refit);
    };
  }, [open, anchor, list, cap]);
}

function fit(anchor: HTMLElement | null, list: HTMLElement | null, cap: number) {
  if (!anchor || !list) return;
  const vv = window.visualViewport;
  let top = (vv?.offsetTop ?? 0) + MARGIN;
  let bottom = (vv ? vv.offsetTop + vv.height : window.innerHeight) - MARGIN;
  const dialog = anchor.closest("dialog");
  // The floating bottom bar (mobile) covers the page, but not a modal dialog.
  const bar = document.querySelector<HTMLElement>("[data-bottom-bar]");
  if (bar?.getClientRects().length && !dialog) {
    bottom = Math.min(bottom, bar.getBoundingClientRect().top - MARGIN);
  }
  // In a dialog, the panel clips what overflows it (desktop card): stay inside it.
  const panel = dialog?.firstElementChild?.getBoundingClientRect();
  if (panel) {
    top = Math.max(top, panel.top + MARGIN);
    bottom = Math.min(bottom, panel.bottom - MARGIN);
  }

  const r = anchor.getBoundingClientRect();
  const below = bottom - r.bottom - GAP;
  const above = r.top - GAP - top;
  const needed = list.scrollHeight;
  const up = below < Math.min(needed, ENOUGH) && above > below;

  list.style.maxHeight = `${Math.min(Math.max(up ? above : below, FLOOR), cap)}px`;
  list.toggleAttribute("data-up", up);
}
