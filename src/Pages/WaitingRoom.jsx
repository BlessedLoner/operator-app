// src/pages/WaitingRoom.jsx
import { useEffect, useState, useRef } from "react";
import { apiFetch } from "../lib/api";
import { useNavigate } from "react-router-dom";
import { useInactivityLogout } from "../hooks/useInactivityLogout";
import {
  AppHeader,
  Icon,
  QueuePausedBanner,
} from "../components/OperatorUI";

export default function WaitingRoom() {
  const [waitingTime, setWaitingTime] = useState(0);
  const [lastChecked, setLastChecked] = useState("Waiting...");
  const [isConnecting, setIsConnecting] = useState(false);
  // Set when a supervisor has paused new work: { message }
  const [paused, setPaused] = useState(null);
  const navigate = useNavigate();

  // ✅ Auto-logout after 30 minutes of inactivity
  useInactivityLogout(30);

  const intervalRef = useRef(null);
  const startTimeRef = useRef(Date.now());
  const isNavigatingRef = useRef(false);

  const operatorRef = useRef(
    JSON.parse(localStorage.getItem("operator") || "{}"),
  );

  const operator = operatorRef.current;
  const isStopped = operator?.operator_type === "stopped";

  useEffect(() => {
    startTimeRef.current = Date.now();

    // Initial check
    checkForNextItem();

    // Check queue every 5 seconds
    intervalRef.current = setInterval(() => {
      checkForNextItem();
    }, 5000);

    // Update timer every second
    const timerInterval = setInterval(() => {
      setWaitingTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);

    // Heartbeat every 30 seconds
    const heartbeatInterval = setInterval(() => {
      const endpoint = isStopped ? "stopped/heartbeat" : "operator/heartbeat";

      apiFetch(`https://operator-api-production-de23.up.railway.app/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operator_id: operator.id,
          device_id: localStorage.getItem("operator_device_id"),
        }),
      }).catch((err) => {
        console.error("Heartbeat failed:", err);
      });
    }, 30000);

    return () => {
      clearInterval(intervalRef.current);
      clearInterval(timerInterval);
      clearInterval(heartbeatInterval);
    };
  }, []);

  const checkForNextItem = async () => {
    if (!operator) return;
    if (isNavigatingRef.current) return;
    if (isConnecting) return;

    setLastChecked(new Date().toLocaleTimeString());

    try {
      setIsConnecting(true);

      const endpoint = isStopped
        ? `/stopped/next-conversation?operator_id=${operator.id}`
        : `/operator/current-message?operator_id=${operator.id}&device_id=${localStorage.getItem("operator_device_id")}`;

      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app${endpoint}`,
      );

      if (!res.ok) {
        // ✅ Don't navigate on 404 or 500 errors, just log and wait
        if (res.status === 404 || res.status === 500) {
          console.log(`⚠️ Server error (${res.status}), waiting...`);
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();

      // Stopped operators: supervisor paused new work. Keep polling.
      if (data.paused && !data.hasConversation && !data.hasMessage) {
        setPaused({ message: data.message || null });
        return;
      }

      if (data.hasConversation || data.hasMessage) {
        console.log("✅ Item found! Navigating to chat...");
        if (intervalRef.current) clearInterval(intervalRef.current);
        isNavigatingRef.current = true;

        navigate("/chat", {
          state: {
            queueId: data.queueId,
            conversationId: data.conversationId,
            message: data.message,
            userProfile: data.userProfile,
            fictionalProfile: data.fictionalProfile,
            expiresAt: data.expiresAt,
            type: operator?.operator_type,
            userCredits: data.userCredits, // ✅ NEW: Pass credits
          },
        });
        return;
      }

      // If no assigned item, try to assign a new one
      const assignEndpoint = isStopped
        ? "stopped/next-conversation"
        : "operator/assign-next";
      const method = isStopped ? "GET" : "POST";

      let assignRes;
      if (isStopped) {
        assignRes = await apiFetch(
          `https://operator-api-production-de23.up.railway.app/${assignEndpoint}?operator_id=${operator.id}`,
        );
      } else {
        assignRes = await apiFetch(
          `https://operator-api-production-de23.up.railway.app/${assignEndpoint}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              operator_id: operator.id,
              device_id: localStorage.getItem("operator_device_id"),
            }),
          },
        );
      }

      if (!assignRes.ok) {
        console.log(
          `⚠️ Assign request failed (${assignRes.status}), waiting...`,
        );
        return;
      }

      const assignData = await assignRes.json();

      if (assignData.paused) {
        setPaused({ message: assignData.message || null });
        return;
      }
      setPaused(null);

      if (assignData.assigned || assignData.hasConversation) {
        console.log("✅ New item assigned! Navigating to chat...");
        if (intervalRef.current) clearInterval(intervalRef.current);
        isNavigatingRef.current = true;

        navigate("/chat", {
          state: {
            queueId: assignData.queueId,
            conversationId: assignData.conversationId,
            message: assignData.message,
            userProfile: assignData.userProfile,
            fictionalProfile: assignData.fictionalProfile,
            expiresAt: assignData.expiresAt,
            type: operator?.operator_type,
            userCredits: assignData.userCredits,
          },
        });
      }
    } catch (err) {
      // ✅ Don't navigate on errors, just log and wait
      console.error("Error checking for next item:", err);
    } finally {
      setIsConnecting(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-[#f7f3f5] flex flex-col">
      <AppHeader
        operator={operator}
        actions={
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="h-9 px-3 rounded-lg border border-white/15 bg-white/5 text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white transition flex items-center gap-2"
          >
            <Icon name="arrowLeft" />
            <span className="hidden sm:inline">Dashboard</span>
          </button>
        }
      >
        <span className="hidden md:inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-200">
          <span className="relative flex w-2 h-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex w-2 h-2 rounded-full bg-emerald-400" />
          </span>
          {paused
            ? "Queue paused"
            : isStopped
              ? "Looking for stopped chats"
              : "In queue"}
        </span>
      </AppHeader>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_8px_30px_rgba(50,20,35,0.06)] p-8 sm:p-10 max-w-md w-full text-center">
          {/* Spinner Animation */}
          <div className="flex justify-center mb-6">
            <div className="relative w-20 h-20">
              <div className="absolute inset-0 rounded-full border-[5px] border-primary-100" />
              <div className="absolute inset-0 rounded-full border-[5px] border-transparent border-t-primary border-r-secondary animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-primary">
                <Icon name="chat" className="w-7 h-7" />
              </div>
            </div>
          </div>

          <p className="text-[11px] uppercase tracking-[0.2em] text-primary font-semibold">
            {isStopped ? "Stopped conversations" : "Waiting room"}
          </p>
          {paused ? (
            <QueuePausedBanner
              className="mt-4"
              message={paused.message}
              note="Stay on this page. Work resumes automatically when the queue is unpaused."
            />
          ) : (
            <>
              <h1 className="text-2xl font-semibold text-gray-900 mt-1">
                Waiting for a new message
              </h1>
              <p className="text-gray-500 text-sm mt-2">
                Stay on this page. The chat opens automatically as soon as a
                message is assigned to you.
              </p>
            </>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 text-left">
            <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs font-medium text-gray-500 flex items-center gap-1.5">
                <Icon name="clock" className="w-3.5 h-3.5" />
                Waiting time
              </p>
              <p className="text-2xl font-mono font-bold text-gray-900 mt-1 tabular-nums">
                {formatTime(waitingTime)}
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 border border-gray-100 p-4">
              <p className="text-xs font-medium text-gray-500 flex items-center gap-1.5">
                <Icon name="refresh" className="w-3.5 h-3.5" />
                Last checked
              </p>
              <p className="text-sm font-semibold text-gray-900 mt-2 tabular-nums">
                {lastChecked}
              </p>
              <p
                className={`text-xs mt-0.5 ${isConnecting ? "text-primary" : "text-gray-400"}`}
              >
                {isConnecting ? "Checking now..." : "Checks every 5 seconds"}
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate("/dashboard")}
            className="mt-6 w-full h-11 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:border-primary/40 hover:text-primary transition"
          >
            Back to Dashboard
          </button>

          <p className="text-xs text-gray-400 mt-4">
            Signed in as {operator?.username}
          </p>
        </div>
      </main>
    </div>
  );
}
