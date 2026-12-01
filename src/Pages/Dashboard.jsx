import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useInactivityLogout } from "../hooks/useInactivityLogout";
import { apiFetch, API_BASE, signOutOperator } from "../lib/api";
import {
  AppHeader,
  FullPageSpinner,
  Icon,
  Spinner,
} from "../components/OperatorUI";

export default function Dashboard() {
  const [stats, setStats] = useState({
    messagesToday: 0,
    currentMonth: 0,
    lastMonth: 0,
    last12Days: [],
    processed: 0,
    pending: 0,
    operatorName: "",
  });
  const [loading, setLoading] = useState(true);
  const [operator, setOperator] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false); // NEW: Loading state for accept button
  const navigate = useNavigate();

  // ✅ Auto-logout after 30 minutes of inactivity
  useInactivityLogout(30);

  useEffect(() => {
    // Get logged in operator from localStorage
    const operatorData = localStorage.getItem("operator");
    if (!operatorData) {
      navigate("/");
      return;
    }
    const operatorObj = JSON.parse(operatorData);
    setOperator(operatorObj);

    fetchStats(operatorObj.id, operatorObj.username);
  }, [navigate]);

  // Check operator account status
  useEffect(() => {
    const checkIfActive = async () => {
      const operator = JSON.parse(localStorage.getItem("operator"));
      if (!operator) return;

      try {
        // 401 (expired/deactivated) is handled by apiFetch (logs out)
        const res = await apiFetch(`${API_BASE}/operator/me`);
        if (res.status === 401) return;
        if (!res.ok) throw new Error(`Status check failed (${res.status})`);
        const data = { is_active: true };

        if (!data?.is_active) {
          alert("Your account has been deactivated. Please contact support.");
          signOutOperator();
          window.location.href = "/";
        }
      } catch (err) {
        console.error("Error checking status:", err);
      }
    };

    checkIfActive();
    const interval = setInterval(checkIfActive, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchStats = async (operatorId, operatorName) => {
    setLoading(true);
    try {
      const isStopped = operator?.operator_type === "stopped";
      const endpoint = isStopped ? "stopped" : "operator";

      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/${endpoint}/stats?operator_id=${operatorId}&operator_name=${operatorName}`,
      );
      const data = await res.json();
      if (res.ok) {
        setStats(data);
      } else {
        console.error("Stats error:", data.error);
      }
    } catch (err) {
      console.error("Failed to fetch stats:", err);
    } finally {
      setLoading(false);
    }
  };

  // Proceed to chat after accepting terms
  const proceedToChat = async () => {
    setIsAccepting(true); // Set loading to true
    try {
      const operator = JSON.parse(localStorage.getItem("operator"));

      const isStopped = operator?.operator_type === "stopped";

      // Stopped operators GET their next conversation (the API has no POST
      // for it); regular operators POST to assign-next. Same as WaitingRoom.
      const res = isStopped
        ? await apiFetch(
            `https://operator-api-production-de23.up.railway.app/stopped/next-conversation?operator_id=${operator.id}`,
          )
        : await apiFetch(
            "https://operator-api-production-de23.up.railway.app/operator/assign-next",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ operator_id: operator.id }),
            },
          );
      const data = await res.json().catch(() => ({}));

      // Close modal before navigating
      setShowTermsModal(false);

      // assign-next answers `assigned`, stopped/next-conversation `hasConversation`
      if (res.ok && (data.assigned || data.hasConversation)) {
        navigate("/chat", {
          state: {
            queueId: data.queueId,
            conversationId: data.conversationId,
            message: data.message,
            userProfile: data.userProfile,
            fictionalProfile: data.fictionalProfile,
            expiresAt: data.expiresAt,
            type: operator?.operator_type,
          },
        });
      } else {
        navigate("/waiting-room");
      }
    } catch (err) {
      console.error("Error assigning message:", err);
      setShowTermsModal(false);
      navigate("/waiting-room");
    } finally {
      setIsAccepting(false); // Set loading to false
    }
  };

  // Show terms modal when clicking Start Chatting
  const handleStartChatting = () => {
    setShowTermsModal(true);
  };

  // Handle accept terms
  const handleAcceptTerms = () => {
    proceedToChat();
  };

  // Handle decline terms
  const handleDeclineTerms = () => {
    setShowTermsModal(false);
  };

  const handleLogout = () => {
    signOutOperator();
    navigate("/");
  };

  // Find max value for bar chart scaling
  const maxMessageCount =
    stats.last12Days.length > 0
      ? Math.max(...stats.last12Days.map((d) => d.count), 1)
      : 1;

  // Format date for display (e.g., "03 May")
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return `${date.getDate().toString().padStart(2, "0")} ${date.toLocaleString("default", { month: "short" })}`;
  };

  if (loading) {
    return <FullPageSpinner label="Loading your dashboard..." />;
  }

  const statCards = [
    {
      label: "This month",
      value: stats.currentMonth,
      hint: "Messages sent this month",
    },
    {
      label: "Last month",
      value: stats.lastMonth,
      hint: "Messages sent last month",
    },
    {
      label: "Processed",
      value: stats.processed,
      hint: "Queue items handled",
      tone: "text-emerald-700",
    },
    {
      label: "Pending",
      value: stats.pending,
      hint: "Waiting in the queue",
      tone: "text-amber-700",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f3f5]">
      {/* Terms & Conditions Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-title"
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl animate-slide-up"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-200 flex justify-between items-start gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-primary font-semibold">
                  Before you start
                </p>
                <h2
                  id="terms-title"
                  className="text-xl font-semibold text-gray-900 mt-1"
                >
                  Terms & Conditions
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                  Please read and accept our platform guidelines before starting
                </p>
              </div>
              <button
                onClick={handleDeclineTerms}
                disabled={isAccepting}
                aria-label="Close"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition disabled:opacity-50"
              >
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              <div className="bg-primary-50 border-l-4 border-primary p-4 rounded-r-lg">
                <p className="text-sm text-primary-800">
                  <strong>Important:</strong> By accepting these terms, you
                  agree to maintain the highest standards of professionalism and
                  ethics while using our platform.
                </p>
              </div>

              {/* Section 1: Platform Overview */}
              <div>
                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <span className="text-primary">1.</span> Platform Overview
                </h3>
                <p className="text-gray-600 text-sm mt-2 leading-relaxed">
                  We are a premium fantasy sexting platform connecting members
                  with professional chat moderators worldwide. Our service
                  provides a safe, anonymous environment for adult entertainment
                  and fantasy exploration. As a moderator, you represent our
                  brand and must uphold the highest standards of professionalism
                  at all times.
                </p>
              </div>

              {/* Section 2: Core Rules */}
              <div>
                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <span className="text-primary">2.</span> Core Rules for
                  Moderators
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-gray-600">
                  {[
                    [
                      "No Real-Life Meetings:",
                      "Never imply or suggest that an actual real-time meeting will occur with the fictional profile. This is strictly a fantasy platform.",
                    ],
                    [
                      "Forbidden Content:",
                      "Do not engage in fantasies involving: minors (underaged), bestiality, racism, religious discrimination, violence, suicide, drug use, or incest.",
                    ],
                    [
                      "No Personal Contact:",
                      "Never exchange personal contact details with clients or request their personal information.",
                    ],
                    [
                      "No Financial Requests:",
                      "Do not ask clients for money, gifts, or any form of payment outside the platform.",
                    ],
                    [
                      "Positive Engagement:",
                      "Always respond positively to photos shared by clients. Maintain an encouraging and supportive tone.",
                    ],
                    [
                      "Professional Communication:",
                      "Avoid excessive punctuation, emoticons, and repetitive content. Keep responses thoughtful and engaging.",
                    ],
                  ].map(([title, text]) => (
                    <li key={title} className="flex items-start gap-3">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                      <span>
                        <strong className="text-gray-800">{title}</strong>{" "}
                        {text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Section 3: Suicide Prevention */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <h4 className="text-sm font-semibold text-amber-900">
                  Suicide Prevention Protocol
                </h4>
                <p className="text-xs text-amber-800 mt-2 leading-relaxed">
                  If a client indicates suicidal thoughts, immediately refer
                  them to the appropriate helpline for their region:
                </p>
                <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                  <div className="bg-white rounded-lg p-2.5 border border-amber-100">
                    <span className="font-semibold">USA:</span> 9-8-8
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-amber-100">
                    <span className="font-semibold">Canada:</span> 9-8-8
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-amber-100">
                    <span className="font-semibold">UK:</span> 116-123
                  </div>
                  <div className="bg-white rounded-lg p-2.5 border border-amber-100">
                    <span className="font-semibold">Australia:</span> 13 11 14
                  </div>
                </div>
              </div>

              {/* Section 4: Expectations */}
              <div>
                <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <span className="text-primary">3.</span> Expectations from
                  Moderators
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-gray-600">
                  {[
                    [
                      "Respectful Conduct:",
                      "Treat all members with kindness, respect, and professionalism at all times.",
                    ],
                    [
                      "Engage Actively:",
                      "Answer all questions and actively participate in discussions about clients' fantasies and interests.",
                    ],
                    [
                      "Follow Guidelines:",
                      "Strictly adhere to all platform rules and guidelines at all times.",
                    ],
                    [
                      "Report Violations:",
                      "Immediately report any suspicious, illegal, or inappropriate activity. We will investigate and take appropriate action.",
                    ],
                  ].map(([title, text]) => (
                    <li key={title} className="flex items-start gap-3">
                      <Icon
                        name="check"
                        className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0"
                      />
                      <span>
                        <strong className="text-gray-800">{title}</strong>{" "}
                        {text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Section 5: Consequences */}
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <h4 className="text-sm font-semibold text-red-800">
                  Violation Consequences
                </h4>
                <p className="text-xs text-red-700 mt-2 leading-relaxed">
                  Failure to comply with these terms may result in immediate
                  account suspension, permanent ban, and potential legal action.
                  We take violations seriously to maintain a safe environment
                  for all users.
                </p>
              </div>

              {/* Section 6: Acknowledgment */}
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-sm text-gray-600">
                  By clicking <strong>"Accept & Continue"</strong>, you
                  acknowledge that you have read, understood, and agree to abide
                  by all terms and conditions outlined above.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 flex flex-col-reverse sm:flex-row gap-3 justify-end bg-gray-50 rounded-b-2xl">
              <button
                onClick={handleDeclineTerms}
                disabled={isAccepting}
                className="h-11 px-6 text-sm font-medium rounded-xl border border-gray-300 bg-white text-gray-700 hover:border-red-300 hover:text-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Decline
              </button>
              <button
                onClick={handleAcceptTerms}
                disabled={isAccepting}
                className="h-11 px-8 text-sm font-semibold text-white bg-brand-gradient rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 min-w-[190px] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isAccepting ? (
                  <>
                    <Spinner className="h-5 w-5" />
                    <span>Connecting...</span>
                  </>
                ) : (
                  <>
                    <Icon name="check" className="w-5 h-5" />
                    Accept & Continue
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <AppHeader operator={operator} onLogout={handleLogout} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Status + primary action */}
        <section className="rounded-2xl bg-white border border-gray-200/80 shadow-[0_8px_30px_rgba(50,20,35,0.05)] p-5 sm:p-6 flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary flex items-center justify-center shrink-0">
              <Icon name="chat" className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-300" />
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Not chatting
                </p>
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-900 truncate">
                Welcome back, {operator?.username}
              </h1>
              <p className="text-sm text-gray-500">
                Press start to accept the guidelines and take the next message
                from the queue.
              </p>
            </div>
          </div>
          <button
            onClick={handleStartChatting}
            className="h-14 px-8 rounded-xl bg-brand-gradient text-white text-base font-semibold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition flex items-center justify-center gap-3 w-full md:w-auto"
          >
            <Icon name="chat" className="w-5 h-5" />
            Start chatting
          </button>
        </section>

        {/* Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="col-span-2 lg:col-span-1 rounded-2xl p-5 text-white bg-[#2a0d16] relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-90"
              style={{
                background:
                  "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.25), transparent 50%), linear-gradient(135deg, #20070d 0%, #4a1c25 55%, #683039 100%)",
              }}
            />
            <div className="relative">
              <p className="text-xs uppercase tracking-[0.15em] text-[#f2d0a9] font-semibold">
                Messages today
              </p>
              <p className="text-5xl font-bold mt-2 tabular-nums">
                {stats.messagesToday}
              </p>
              <p className="text-xs mt-2 text-white/60">Resets daily at 1am</p>
            </div>
          </div>
          {statCards.map((card) => (
            <div
              key={card.label}
              className="rounded-2xl bg-white border border-gray-200/80 p-4 sm:p-5"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                {card.label}
              </p>
              <p
                className={`text-3xl font-bold mt-2 tabular-nums ${card.tone || "text-gray-900"}`}
              >
                {card.value}
              </p>
              <p className="text-xs text-gray-400 mt-1">{card.hint}</p>
            </div>
          ))}
        </section>

        {/* Message Activity Chart */}
        <section className="rounded-2xl bg-white border border-gray-200/80 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              <Icon name="chart" className="w-5 h-5 text-primary" />
              <h2 className="text-base font-semibold text-gray-900">
                Message activity
              </h2>
            </div>
            <p className="text-xs text-gray-400">Last 12 days</p>
          </div>

          {stats.last12Days.length === 0 ? (
            <div className="py-10 flex flex-col items-center text-center text-gray-500">
              <Icon name="inbox" className="w-8 h-8 text-gray-300 mb-2" />
              <p className="text-sm">No message data available yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {stats.last12Days.map((day, index) => {
                const barWidthPercent = Math.round(
                  (day.count / maxMessageCount) * 100,
                );
                return (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-14 shrink-0 text-xs text-gray-500 font-medium tabular-nums">
                      {formatDate(day.date)}
                    </div>
                    <div className="flex-1 h-6 bg-gray-100 rounded-md overflow-hidden">
                      <div
                        className="h-full rounded-md bg-gradient-to-r from-primary to-[#b97a8f] transition-all duration-500"
                        style={{ width: `${barWidthPercent}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-sm font-semibold text-gray-700 tabular-nums">
                      {day.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
