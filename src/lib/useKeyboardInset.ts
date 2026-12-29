"use client";

import { useEffect, type RefObject } from "react";

const KEYBOARD_MIN = 120; // less than this is a browser bar moving, not a keyboard

/**
 * The on-screen keyboard shrinks the visual viewport only: `dvh` and `position: fixed` ignore it,
 * so whatever sits at the bottom of the screen ends up behind it (iOS, and Chrome on Android).
 * While the keyboard is up, sets data-keyboard on the element, with the visible area in
 * --visible-top and --visible-height; the CSS does the rest.
 */
export function useKeyboardInset(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!enabled || !el || !vv) return;
    const fit = () => {
      // × scale: a pinch zoom also shrinks the visual viewport, without any keyboard
      const covered = document.documentElement.clientHeight - vv.height * vv.scale;
      const up = covered > KEYBOARD_MIN;
      el.toggleAttribute("data-keyboard", up);
      if (up) {
        el.style.setProperty("--visible-top", `${vv.offsetTop}px`);
        el.style.setProperty("--visible-height", `${vv.height}px`);
      }
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, [ref, enabled]);
}
