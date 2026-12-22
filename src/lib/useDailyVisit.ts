"use client";

import { useEffect } from "react";
import { sendVisit } from "./householdApi";
import { todayIso } from "./weeks";

const KEY = "kaddy.visite";

/**
 * Tells the server the account opened Kaddy today, for the daily total of the admin dashboard.
 * Once a day per device (the server counts an account once whatever its devices). An installed app
 * stays open for days: checked again each time it comes back to the screen or online.
 */
export function useDailyVisit(uid: string | null) {
  useEffect(() => {
    if (!uid) return;
    let sending = false;
    const visit = async () => {
      const mark = `${uid} ${todayIso()}`;
      if (sending || document.visibilityState !== "visible" || !navigator.onLine || read() === mark) return;
      sending = true;
      const { ok } = await sendVisit();
      if (ok) write(mark);
      sending = false;
    };
    visit();
    document.addEventListener("visibilitychange", visit);
    window.addEventListener("online", visit);
    return () => {
      document.removeEventListener("visibilitychange", visit);
      window.removeEventListener("online", visit);
    };
  }, [uid]);
}

// Storage may be unavailable: the server still counts the account once.
function read() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function write(mark: string) {
  try {
    localStorage.setItem(KEY, mark);
  } catch {}
}
