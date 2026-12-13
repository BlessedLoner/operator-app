// src/pages/StoppedDashboard.jsx
import { useEffect, useState, useRef } from "react";
import { apiFetch, signOutOperator } from "../lib/api";
import { useNavigate } from "react-router-dom";
import {
  AppHeader,
  FullPageSpinner,
  Icon,
  QueuePausedBanner,
  Spinner,
} from "../components/OperatorUI";

export default function StoppedDashboard() {
  const [operator, setOperator] = useState(null);
  const [assignedConversation, setAssignedConversation] = useState(null);
  const [queueId, setQueueId] = useState(null);
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [waitingTime, setWaitingTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Set when a supervisor has paused new work: { message }
  const [paused, setPaused] = useState(null);
  const intervalRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const operatorData = localStorage.getItem("operator");
    console.log("🔵 StoppedDashboard mounted, operatorData:", operatorData);

    if (!operatorData) {
      navigate("/");
      return;
    }
    const operatorObj = JSON.parse(operatorData);
    console.log("✅ Operator loaded:", operatorObj);
    setOperator(operatorObj);
    setLoading(false);
  }, [navigate]);

  useEffect(() => {
    if (!operator) {
      console.log("⏳ Waiting for operator to load...");
      return;
    }

    console.log("🚀 Starting stopped queue check for operator:", operator.id);
    checkForNextConversation();

    intervalRef.current = setInterval(() => {
      console.log("🔄 Checking for next stopped conversation...");
      checkForNextConversation();
      setWaitingTime((prev) => prev + 5);
    }, 5000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [operator]);

  const checkForNextConversation = async () => {
    if (!operator) return;

    console.log(
      "📡 Fetching next conversation from /stopped/next-conversation",
    );

    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/stopped/next-conversation?operator_id=${operator.id}`,
      );
      console.log("📡 Response status:", res.status);

      const data = await res.json();
      console.log("📦 Response data:", data);

      if (data.hasConversation) {
        console.log("✅ Conversation assigned:", data);
        setWaiting(false);
        setAssignedConversation(data);
        setQueueId(data.queueId);
        setError(null);
        setPaused(null);
        if (intervalRef.current) clearInterval(intervalRef.current);
      } else {
        console.log("⏳ No conversation available, waiting...");
        setWaiting(true);
        setError(null);
        setPaused(data.paused ? { message: data.message || null } : null);
      }
    } catch (err) {
      console.error("❌ Error checking for conversation:", err);
      setError(err.message);
      setWaiting(true);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim()) {
      alert("Please enter a message");
      return;
    }

    console.log("📤 Sending re-engagement message");
    setIsSending(true);

    try {
      const res = await apiFetch(
        "https://operator-api-production-de23.up.railway.app/stopped/send-message",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            queue_id: queueId,
            conversation_id: assignedConversation.conversationId,
            fictional_profile_id: assignedConversation.fictional.id,
            content: message,
            operator_id: operator.id,
          }),
        },
      );

      console.log("📡 Send message response status:", res.status);
      const data = await res.json();
      console.log("📦 Send message response:", data);

      if (res.ok) {
        alert("Re-engagement message sent successfully!");
        setMessage("");
        setAssignedConversation(null);
        setWaiting(true);
        intervalRef.current = setInterval(() => {
          checkForNextConversation();
          setWaitingTime((prev) => prev + 5);
        }, 5000);
        checkForNextConversation();
      } else {
        alert(data.error || "Failed to send");
      }
    } catch (err) {
      console.error("❌ Send message error:", err);
      alert("Network error: " + err.message);
    } finally {
      setIsSending(false);
    }
  };

  const handleLogout = () => {
    signOutOperator();
    navigate("/");
  };

  if (loading) {
    return <FullPageSpinner label="Loading operator data..." />;
  }

  if (error && waiting && !assignedConversation) {
    return (
      <div className="min-h-screen bg-[#f7f3f5] flex flex-col">
        <AppHeader operator={operator} onLogout={handleLogout} />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 p-8 max-w-sm w-full text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <Icon name="alert" className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-semibold text-gray-900 mt-4">
              Connection error
            </h1>
            <p role="alert" className="text-sm text-gray-500 mt-1 break-words">
              {error}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 h-11 rounded-xl bg-brand-gradient text-white text-sm font-semibold shadow-md"
              >
                Retry
              </button>
              <button
                onClick={handleLogout}
                className="flex-1 h-11 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:border-primary/40 hover:text-primary transition"
              >
                Log out
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (waiting && !assignedConversation) {
    return (
      <div className="min-h-screen bg-[#f7f3f5] flex flex-col">
        <AppHeader operator={operator} onLogout={handleLogout} />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_8px_30px_rgba(50,20,35,0.06)] p-8 sm:p-10 max-w-md w-full text-center">
            <div className="relative w-16 h-16 mx-auto">
              <div className="absolute inset-0 rounded-full border-4 border-primary-100" />
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-primary animate-spin" />
            </div>
            <p className="mt-6 text-[11px] uppercase tracking-[0.2em] text-primary font-semibold">
              Stopped conversations
            </p>
            {paused ? (
              <QueuePausedBanner
                className="mt-4"
                message={paused.message}
                note="Stay on this page. Work resumes automatically when the queue is unpaused."
              />
            ) : (
              <h1 className="text-xl font-semibold text-gray-900 mt-1">
                Waiting for stopped conversations...
              </h1>
            )}
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gray-50 border border-gray-100 px-4 py-2">
              <Icon name="clock" className="w-4 h-4 text-gray-400" />
              <span className="text-sm text-gray-500">Time waiting</span>
              <span className="font-mono font-bold text-gray-900 tabular-nums">
                {Math.floor(waitingTime / 60)}:
                {(waitingTime % 60).toString().padStart(2, "0")}
              </span>
            </div>
            {!paused && (
              <p className="text-xs text-gray-400 mt-4">
                Make sure there are inactive conversations in the stopped_queue
                table
              </p>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f3f5]">
      <AppHeader operator={operator} onLogout={handleLogout}>
        <span className="hidden md:inline-flex items-center gap-2 rounded-full bg-[#f2d0a9]/15 border border-[#f2d0a9]/30 px-3 py-1 text-xs font-semibold text-[#f2d0a9]">
          Re-engage inactive users
        </span>
      </AppHeader>

      <main className="max-w-3xl mx-auto p-4 sm:p-6">
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-[0_8px_30px_rgba(50,20,35,0.06)] overflow-hidden">
          {/* Conversation Info */}
          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Member
              </p>
              <h1 className="text-xl font-semibold text-gray-900 truncate">
                {assignedConversation?.user?.display_name || "Unknown User"}
              </h1>
              <p className="text-sm text-gray-500">
                {assignedConversation?.user?.age} years old •{" "}
                {assignedConversation?.user?.city},{" "}
                {assignedConversation?.user?.country}
              </p>
            </div>
            <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Replying as
              </p>
              <div className="flex items-center gap-2 mt-1">
                <img
                  src={
                    assignedConversation?.fictional?.image_url ||
                    "/default-avatar.png"
                  }
                  className="w-8 h-8 rounded-full object-cover bg-primary-100"
                  alt=""
                  onError={(e) => {
                    e.currentTarget.onerror = null; // prevent infinite loop
                    e.currentTarget.src = "/default-avatar.png";
                  }}
                />
                <span className="font-semibold text-primary-800">
                  {assignedConversation?.fictional?.display_name || "Unknown"}
                </span>
              </div>
            </div>
          </div>

          {/* Message Input */}
          <div className="p-5 sm:p-6">
            <label
              htmlFor="reengage-message"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Your re-engagement message
            </label>
            <textarea
              id="reengage-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 500))}
              placeholder="Send a message to bring the user back..."
              className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-[15px] leading-relaxed outline-none focus:bg-white focus:border-primary/40 focus:ring-4 focus:ring-primary/10 resize-none transition"
              rows={5}
            />
            <div className="flex justify-between items-center mt-3 gap-3">
              <span className="text-xs text-gray-500 tabular-nums">
                {message.length}/500 characters
              </span>
              <button
                onClick={handleSendMessage}
                disabled={!message.trim() || isSending}
                className="h-11 px-6 rounded-xl bg-brand-gradient text-white text-sm font-semibold shadow-md hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isSending ? (
                  <Spinner className="w-4 h-4" />
                ) : (
                  <Icon name="send" className="w-4 h-4 rotate-90" />
                )}
                {isSending ? "Sending..." : "Send Message"}
              </button>
            </div>
          </div>

          {/* Tips */}
          <div className="bg-secondary-50 border-t border-secondary-100 px-5 sm:px-6 py-3">
            <p className="text-xs text-secondary-700">
              Tip: Be friendly and remind them why they enjoyed the
              conversation!
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
