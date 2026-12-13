// ==========================================
// Operator check-in ("online now" for the owner dashboard)
// ==========================================
// Every 30 seconds while an operator is signed in, on every page, tell
// the API this operator is here. Keeps going for 10 minutes after the
// tab goes to the background, then waits until it is visible again.
// Errors are ignored and never sign the operator out.

import { useEffect } from "react";
import { API_BASE, getOperatorToken } from "./api";

const INTERVAL_MS = 30 * 1000;
const HIDDEN_GRACE_MS = 10 * 60 * 1000;

let lastVisibleAt = Date.now();

async function ping() {
  if (document.visibilityState === "visible") {
    lastVisibleAt = Date.now();
  } else if (Date.now() - lastVisibleAt > HIDDEN_GRACE_MS) {
    return;
  }
  const token = getOperatorToken();
  if (!token || !localStorage.getItem("operator")) return;
  try {
    await fetch(`${API_BASE}/operator/heartbeat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: "{}",
    });
  } catch {
    // Offline or API down: try again shortly
  }
}

export function useOperatorHeartbeat() {
  useEffect(() => {
    ping();
    const timer = setInterval(ping, INTERVAL_MS);
    const onVisible = () => document.visibilityState === "visible" && ping();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}
