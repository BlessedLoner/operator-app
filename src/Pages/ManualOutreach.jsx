// src/pages/ManualOutreach.jsx
import { useEffect, useState, useRef } from "react";
import { apiFetch, API_BASE, signOutOperator } from "../lib/api";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import {
  AppHeader,
  FullPageSpinner,
  Icon,
  QueuePausedBanner,
  Spinner,
} from "../components/OperatorUI";

// How close a suggested profile is to the member (from the API's match_level)
const MATCH_LEVELS = {
  city: {
    label: "Same city",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  state: {
    label: "Same state",
    className: "bg-primary-50 text-primary-700 border-primary-200",
  },
  nearby: {
    label: "Nearby state",
    className: "bg-secondary-50 text-secondary-700 border-secondary-200",
  },
  country: {
    label: "Same country",
    className: "bg-gray-50 text-gray-600 border-gray-200",
  },
};

const CARD =
  "rounded-2xl bg-white border border-gray-200/80 shadow-[0_8px_30px_rgba(50,20,35,0.05)]";

function MatchBadge({ level }) {
  const match = MATCH_LEVELS[level];
  if (!match) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${match.className}`}
    >
      <Icon name="pin" className="w-3 h-3" />
      {match.label}
    </span>
  );
}

// Photo with a letter fallback when there is no image or it fails to load
function ProfilePhoto({ src, name, className = "w-10 h-10 rounded-full" }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return (
      <div
        className={`${className} bg-primary-100 text-primary font-semibold flex items-center justify-center shrink-0`}
      >
        {(name || "?").charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name || ""}
      className={`${className} object-cover shrink-0`}
      onError={() => setFailedSrc(src)}
    />
  );
}

function StepHeader({ step, title, hint, done, children }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-start gap-3 min-w-0">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
            done ? "bg-primary text-white" : "bg-primary-50 text-primary"
          }`}
        >
          {done ? <Icon name="check" className="w-4 h-4" /> : step}
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function formatLocation(...parts) {
  const filled = parts.filter(Boolean);
  return filled.length > 0 ? filled.join(", ") : "Unknown";
}

function formatSentAt(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return { day: "-", time: "" };
  return {
    day: date.toLocaleDateString(),
    time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
}

export default function ManualOutreach() {
  const navigate = useNavigate();
  const [operator, setOperator] = useState(null);
  const [loading, setLoading] = useState(true);

  // Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  // Fictional profile states
  const [suggestedProfiles, setSuggestedProfiles] = useState([]);
  const [suggestedCriteria, setSuggestedCriteria] = useState(null);
  const [selectedFictional, setSelectedFictional] = useState(null);
  const [fictionalSearchQuery, setFictionalSearchQuery] = useState("");
  const [fictionalSearchResults, setFictionalSearchResults] = useState([]);
  const [searchingFictional, setSearchingFictional] = useState(false);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  // Private photos states
  const [privatePhotos, setPrivatePhotos] = useState([]);
  const [selectedPhoto, setSelectedPhoto] = useState(null); // Only one photo
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);

  // Message states
  const [message, setMessage] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [remainingDaily, setRemainingDaily] = useState(20);

  // History states
  const [outreachHistory, setOutreachHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Confirmation modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Toast notification
  const [toast, setToast] = useState(null);

  // Set when a supervisor has paused new work: { message }
  const [paused, setPaused] = useState(null);

  // Refs
  const searchInputRef = useRef(null);

  // Load operator data
  useEffect(() => {
    const operatorData = localStorage.getItem("operator");
    if (!operatorData) {
      navigate("/login");
      return;
    }

    const operatorObj = JSON.parse(operatorData);

    if (operatorObj.operator_type !== "outreach") {
      alert("This feature is only available for Outreach operators.");
      navigate("/dashboard");
      return;
    }

    setOperator(operatorObj);
    setLoading(false);
    fetchOutreachHistory(operatorObj.id);
  }, [navigate]);

  // Supervisor queue pause: check on load and every 60 s
  useEffect(() => {
    if (!operator) return;
    let cancelled = false;
    const checkQueueStatus = async () => {
      try {
        const res = await apiFetch(`${API_BASE}/operator/queue-status`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setPaused(data.paused ? { message: data.message || null } : null);
      } catch (err) {
        console.error("Queue status check failed:", err);
      }
    };
    checkQueueStatus();
    const interval = setInterval(checkQueueStatus, 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [operator]);

  // Fetch private photos when fictional profile is selected
  useEffect(() => {
    if (selectedFictional?.id) {
      fetchPrivatePhotos(selectedFictional.id);
    } else {
      setPrivatePhotos([]);
      setSelectedPhoto(null);
      setShowPhotoPicker(false);
    }
  }, [selectedFictional]);

  // Auto-search when query changes (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.length >= 2) {
        searchUsers();
      } else {
        setSearchResults([]);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Handle logout
  const handleLogout = async () => {
    try {
      // Clear local storage
      signOutOperator();
      localStorage.removeItem("operator_device_id");

      // Sign out from Supabase
      await supabase.auth.signOut();

      // Navigate to login
      navigate("/login");
    } catch (err) {
      console.error("Logout error:", err);
      // Force navigate even if supabase signout fails
      navigate("/login");
    }
  };

  // Fetch private photos for fictional profile
  const fetchPrivatePhotos = async (fictionalId) => {
    if (!fictionalId) {
      setPrivatePhotos([]);
      setSelectedPhoto(null);
      return;
    }

    setLoadingPhotos(true);
    try {
      const res = await apiFetch(
        `${API_BASE}/operator/private-photos/${fictionalId}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load photos");
      setPrivatePhotos(data || []);
      setSelectedPhoto(null); // Reset selected photo when profile changes
      setShowPhotoPicker(false);
    } catch (err) {
      console.error("Error fetching private photos:", err);
      // Don't leave the previous profile's photos selectable
      setPrivatePhotos([]);
    } finally {
      setLoadingPhotos(false);
    }
  };

  // Select/deselect photo (only one at a time)
  const handleSelectPhoto = (photo) => {
    if (selectedPhoto?.id === photo.id) {
      // Deselect
      setSelectedPhoto(null);
    } else {
      // Select this photo (replaces any previous selection)
      setSelectedPhoto(photo);
    }
  };

  // Search users
  const searchUsers = async () => {
    if (!operator || searchQuery.length < 2) return;

    setSearching(true);
    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/search-users?query=${encodeURIComponent(searchQuery)}`,
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) {
        if (res.status === 403) {
          alert("Not authorized as outreach operator");
          navigate("/dashboard");
          return;
        }
        throw new Error("Failed to search users");
      }

      const data = await res.json();
      setSearchResults(data.users || []);
    } catch (err) {
      console.error("Search error:", err);
      showToast("Failed to search users", "error");
    } finally {
      setSearching(false);
    }
  };

  // Select a user
  const handleSelectUser = async (user) => {
    setSelectedUser(user);
    setSearchResults([]);
    setSearchQuery("");
    setSelectedFictional(null);
    setMessage("");
    setSelectedPhoto(null);
    setShowHistory(false);

    // Fetch suggested fictional profiles
    setLoadingProfiles(true);
    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/suggested-fictionals?user_id=${user.id}`,
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) throw new Error("Failed to fetch suggestions");

      const data = await res.json();
      setSuggestedProfiles(data.suggested_profiles || []);
      setSuggestedCriteria(data.matched_criteria || null);

      if (data.suggested_profiles && data.suggested_profiles.length > 0) {
        // Prefer the best-matching profile that isn't already chatting
        // with this member; fall back to the first one.
        const firstFree = data.suggested_profiles.find(
          (p) => p && p.already_chatting !== true,
        );
        setSelectedFictional(firstFree || data.suggested_profiles[0]);
      }
    } catch (err) {
      console.error("Error fetching suggestions:", err);
      // Don't keep showing the previous member's suggestions
      setSuggestedProfiles([]);
      setSuggestedCriteria(null);
      showToast("Failed to load suggested profiles", "error");
    } finally {
      setLoadingProfiles(false);
    }
  };

  // Search fictional profiles
  const searchFictionalProfiles = async (query = fictionalSearchQuery) => {
    if (!query || query.length < 2) return;

    setSearchingFictional(true);
    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/search-fictionals?query=${encodeURIComponent(query)}`,
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) throw new Error("Failed to search fictional profiles");

      const data = await res.json();
      setFictionalSearchResults(data.profiles || []);
    } catch (err) {
      console.error("Error searching fictionals:", err);
      showToast("Failed to search fictional profiles", "error");
    } finally {
      setSearchingFictional(false);
    }
  };

  // Select a fictional profile
  const handleSelectFictional = (profile) => {
    setSelectedFictional(profile);
    setFictionalSearchResults([]);
    setFictionalSearchQuery("");
    setSelectedPhoto(null); // Reset selected photo when switching profiles
    setShowPhotoPicker(false);
  };

  // Fetch outreach history
  const fetchOutreachHistory = async (operatorId) => {
    if (!operatorId) return;

    setLoadingHistory(true);
    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/outreach-history`,
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!res.ok) throw new Error("Failed to fetch history");

      const data = await res.json();
      setOutreachHistory(data.history || []);
    } catch (err) {
      console.error("Error fetching history:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // ---- Like: the chosen profile likes the chosen member ----
  const [likeState, setLikeState] = useState("idle"); // idle|checking|liked|saving

  useEffect(() => {
    if (!selectedUser?.id || !selectedFictional?.id) {
      setLikeState("idle");
      return;
    }
    let cancelled = false;
    setLikeState("checking");
    apiFetch(
      `${API_BASE}/operator/like-status?user_id=${encodeURIComponent(
        selectedUser.id,
      )}&fictional_profile_id=${encodeURIComponent(selectedFictional.id)}`,
    )
      .then((res) => (res.ok ? res.json() : { liked: false }))
      .then((data) => !cancelled && setLikeState(data.liked ? "liked" : "idle"))
      .catch(() => !cancelled && setLikeState("idle"));
    return () => {
      cancelled = true;
    };
  }, [selectedUser?.id, selectedFictional?.id]);

  const handleLikeMember = async () => {
    if (!selectedUser || !selectedFictional || likeState !== "idle") return;
    setLikeState("saving");
    try {
      const res = await apiFetch(`${API_BASE}/operator/like-user`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: selectedUser.id,
          fictional_profile_id: selectedFictional.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok || data.already) {
        setLikeState("liked");
        showToast(
          data.already
            ? data.error
            : data.emailed
              ? `${selectedFictional.display_name} liked ${selectedUser.display_name} (email sent)`
              : `${selectedFictional.display_name} liked ${selectedUser.display_name}`,
          "success",
        );
      } else {
        setLikeState("idle");
        showToast(data.error || "Could not like this member", "error");
      }
    } catch {
      setLikeState("idle");
      showToast("Could not like this member", "error");
    }
  };

  // Send manual flirt
  const handleSendFlirt = async () => {
    if (!selectedUser || !selectedFictional) {
      showToast("Please select a user and a fictional profile", "error");
      return;
    }

    // A first message is always needed: photos attach to the conversation
    // that the message starts
    if (!message.trim()) {
      showToast("Please write a message first", "error");
      return;
    }

    if (message.trim().length < 20) {
      showToast("Message must be at least 20 characters", "error");
      return;
    }

    setShowConfirmModal(true);
  };

  const confirmSend = async () => {
    setSending(true);

    try {
      // First, send the flirt message
      let conversationId = null;

      if (message.trim()) {
        const res = await apiFetch(
          "https://operator-api-production-de23.up.railway.app/operator/send-manual-flirt",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              user_id: selectedUser.id,
              fictional_profile_id: selectedFictional.id,
              content: message,
              operator_id: operator.id,
              send_email: sendEmail,
            }),
          },
        );

        const data = await res.json();

        if (!res.ok) {
          if (res.status === 429) {
            showToast(data.error || "Daily limit reached", "error");
            setSending(false);
            setShowConfirmModal(false);
            return;
          }
          if (res.status === 423) {
            // Supervisor paused new work
            const pausedMessage =
              data.error || "Queue paused by a supervisor";
            setPaused({ message: data.error || null });
            showToast(pausedMessage, "error");
            setSending(false);
            setShowConfirmModal(false);
            return;
          }
          throw new Error(data.error || "Failed to send");
        }

        conversationId = data.conversationId;
        setRemainingDaily(data.remaining_daily || 0);
      }

      // Send selected photo AFTER the message (only one photo)
      let photoFailed = false;
      if (selectedPhoto && conversationId) {
        const photoRes = await apiFetch(
          "https://operator-api-production-de23.up.railway.app/operator/send-photo",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              photo_id: selectedPhoto.id,
              conversation_id: conversationId,
              fictional_profile_id: selectedFictional.id,
              operator_id: operator.id,
            }),
          },
        );

        if (!photoRes.ok) {
          console.error("Failed to send photo:", selectedPhoto.id);
          photoFailed = true;
        }
      }

      // Close modal and show success
      setShowConfirmModal(false);
      showToast(
        photoFailed
          ? "Message sent, but the photo could not be sent"
          : "Flirt message sent",
        photoFailed ? "error" : "success",
      );

      // Reset form
      setMessage("");
      setSendEmail(false);
      setSelectedPhoto(null);

      // Refresh history
      fetchOutreachHistory(operator.id);
    } catch (err) {
      console.error("Send error:", err);
      setShowConfirmModal(false);
      showToast("Failed to send: " + err.message, "error");
    } finally {
      setSending(false);
    }
  };

  // Show toast notification
  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const clearSelectedUser = () => {
    setSelectedUser(null);
    setSuggestedProfiles([]);
    setSelectedFictional(null);
    setSelectedPhoto(null);
  };

  if (loading) {
    return <FullPageSpinner label="Loading..." />;
  }

  const interests = Array.isArray(selectedUser?.interests)
    ? selectedUser.interests.slice(0, 5)
    : [];
  const relationshipGoals = Array.isArray(selectedUser?.relationship_goals)
    ? selectedUser.relationship_goals
    : [];

  const criteriaParts = suggestedCriteria
    ? [
        suggestedCriteria.state &&
          suggestedCriteria.state !== "any" &&
          suggestedCriteria.state,
        suggestedCriteria.city &&
          suggestedCriteria.city !== "any" &&
          suggestedCriteria.city,
        suggestedCriteria.age_range &&
          suggestedCriteria.age_range !== "any" &&
          `Age ${suggestedCriteria.age_range}`,
      ].filter(Boolean)
    : [];

  const messageTooShort = message.trim() && message.trim().length < 20;
  const sendDisabled =
    !selectedUser ||
    !selectedFictional ||
    !message.trim() ||
    messageTooShort ||
    sending ||
    !!paused;

  const inputClass =
    "w-full h-11 pl-10 pr-10 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition";

  return (
    <div className="min-h-screen bg-[#f7f3f5] overflow-x-hidden">
      <AppHeader operator={operator} onLogout={handleLogout}>
        <span className="hidden md:inline-flex items-center gap-2 rounded-full bg-white/5 border border-white/15 px-3 py-1 text-xs font-semibold text-white/85">
          <Icon name="send" className="w-3.5 h-3.5 text-[#f2d0a9]" />
          Manual outreach
        </span>
      </AppHeader>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-slide-up px-4 w-full max-w-md">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2 text-sm font-medium ${
              toast.type === "error"
                ? "bg-red-50 border-red-200 text-red-700"
                : toast.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-white border-gray-200 text-gray-800"
            }`}
          >
            <Icon
              name={
                toast.type === "error"
                  ? "alert"
                  : toast.type === "success"
                    ? "check"
                    : "chat"
              }
              className="w-4 h-4 shrink-0"
            />
            <p>{toast.message}</p>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {paused && (
          <QueuePausedBanner
            message={paused.message}
            note="Sending new messages is paused. Liking members still works. This page checks again every minute."
          />
        )}

        {/* Page intro */}
        <section
          className={`${CARD} p-5 sm:p-6 flex flex-col md:flex-row md:items-center gap-4`}
        >
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary flex items-center justify-center shrink-0">
              <Icon name="send" className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.2em] text-primary font-semibold">
                Manual outreach
              </p>
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">
                Start a conversation with a member
              </h1>
              <p className="text-sm text-gray-500">
                Find a member, choose a profile to write as, then send a first
                message.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-gray-50 border border-gray-100 px-4 py-3 shrink-0">
            <p className="text-xs font-medium text-gray-500">Remaining today</p>
            <p className="text-2xl font-bold text-gray-900 tabular-nums">
              {remainingDaily}
              <span className="text-sm font-medium text-gray-400"> / 100</span>
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Step 1 - Find member */}
          <section className={`${CARD} p-5 sm:p-6 lg:col-span-4 min-w-0`}>
            <StepHeader
              step={1}
              title="Find member"
              hint="Search by display name"
              done={!!selectedUser}
            />

            <div className="relative">
              <Icon
                name="search"
                className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search by display name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={inputClass}
              />
              {searching && (
                <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-primary">
                  <Spinner className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-gray-100 divide-y divide-gray-100">
                {searchResults.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => handleSelectUser(user)}
                    className="w-full text-left px-3 py-2.5 hover:bg-primary-50/60 transition flex items-center gap-3"
                  >
                    <ProfilePhoto
                      src={user.image_url}
                      name={user.display_name}
                      className="w-9 h-9 rounded-full text-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {user.display_name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {user.email}
                      </p>
                      <p className="text-xs text-gray-400 truncate">
                        {user.age || "?"} years ·{" "}
                        {formatLocation(user.city, user.country)}
                      </p>
                    </div>
                    <Icon
                      name="chevronRight"
                      className="w-4 h-4 text-gray-400 shrink-0"
                    />
                  </button>
                ))}
              </div>
            )}

            {searchQuery.length >= 2 &&
              searchResults.length === 0 &&
              !searching && (
                <p className="mt-3 text-sm text-gray-500 text-center">
                  No members found
                </p>
              )}

            {/* Selected member */}
            {selectedUser ? (
              <div className="mt-4 rounded-xl border border-primary/20 bg-primary-50/50 p-4">
                <div className="flex items-start gap-3">
                  <ProfilePhoto
                    src={selectedUser.image_url}
                    name={selectedUser.display_name}
                    className="w-11 h-11 rounded-full"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {selectedUser.display_name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {selectedUser.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelectedUser}
                    title="Clear selection"
                    className="w-7 h-7 rounded-lg text-gray-400 hover:text-red-600 hover:bg-white flex items-center justify-center transition shrink-0"
                  >
                    <Icon name="x" className="w-4 h-4" />
                  </button>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-gray-500">Age</dt>
                    <dd className="font-medium text-gray-900">
                      {selectedUser.age || "Unknown"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-gray-500">Gender</dt>
                    <dd className="font-medium text-gray-900 capitalize">
                      {selectedUser.gender || "Unknown"}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-gray-500">Location</dt>
                    <dd className="font-medium text-gray-900 flex items-start gap-1.5">
                      <Icon
                        name="pin"
                        className="w-4 h-4 text-primary mt-0.5 shrink-0"
                      />
                      <span className="min-w-0 break-words">
                        {formatLocation(
                          selectedUser.city,
                          selectedUser.state,
                          selectedUser.country,
                        )}
                      </span>
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-gray-500 mb-1">Interests</dt>
                    <dd>
                      {interests.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {interests.map((interest) => (
                            <span
                              key={interest}
                              className="rounded-full bg-white border border-gray-200 px-2 py-0.5 text-xs text-gray-700"
                            >
                              {interest}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">
                          No interests listed
                        </span>
                      )}
                    </dd>
                  </div>
                  {relationshipGoals.length > 0 && (
                    <div className="col-span-2">
                      <dt className="text-xs text-gray-500">Looking for</dt>
                      <dd className="font-medium text-gray-900">
                        {relationshipGoals.join(", ")}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            ) : (
              searchQuery.length < 2 && (
                <div className="mt-4 rounded-xl border border-dashed border-gray-200 py-8 px-4 flex flex-col items-center text-center text-gray-500">
                  <Icon name="user" className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-sm">
                    Type at least 2 letters to find a member.
                  </p>
                </div>
              )
            )}
          </section>

          <div className="lg:col-span-8 space-y-6 min-w-0">
            {/* Step 2 - Choose profile */}
            <section className={`${CARD} p-5 sm:p-6`}>
              <StepHeader
                step={2}
                title="Choose profile"
                hint="The profile you will write as. Best matches come first."
                done={!!selectedFictional}
              />

              {!selectedUser ? (
                <div className="rounded-xl border border-dashed border-gray-200 py-8 px-4 flex flex-col items-center text-center text-gray-500">
                  <Icon name="inbox" className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-sm">
                    Select a member first to see suggested profiles.
                  </p>
                </div>
              ) : (
                <>
                  {loadingProfiles ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-10 text-primary">
                      <Spinner className="w-7 h-7" />
                      <p className="text-sm text-gray-500">
                        Loading suggestions...
                      </p>
                    </div>
                  ) : suggestedProfiles.length > 0 ? (
                    <div>
                      {criteriaParts.length > 0 && (
                        <p className="text-xs text-gray-500 mb-3 flex items-center gap-1.5">
                          <Icon
                            name="pin"
                            className="w-3.5 h-3.5 text-gray-400"
                          />
                          Matching on: {criteriaParts.join(" · ")}
                        </p>
                      )}
                      <div className="max-h-[28rem] overflow-y-auto -mx-1 px-1 py-1">
                        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                          {suggestedProfiles.map((profile) => {
                            const isSelected =
                              selectedFictional?.id === profile.id;
                            return (
                              <button
                                key={profile.id}
                                type="button"
                                onClick={() => handleSelectFictional(profile)}
                                aria-pressed={isSelected}
                                className={`relative text-left rounded-xl border-2 p-2 transition-all min-w-0 ${
                                  isSelected
                                    ? "border-primary bg-primary-50 shadow-md"
                                    : "border-gray-100 bg-white hover:border-primary/30 hover:shadow-sm"
                                }`}
                              >
                                <div className="relative">
                                  <ProfilePhoto
                                    src={profile.image_url}
                                    name={profile.display_name}
                                    className={`w-full aspect-square rounded-lg text-2xl ${
                                      profile.already_chatting
                                        ? "opacity-70"
                                        : ""
                                    }`}
                                  />
                                  {isSelected && (
                                    <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center shadow">
                                      <Icon name="check" className="w-3.5 h-3.5" />
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2 px-0.5">
                                  <p className="text-sm font-semibold text-gray-900 truncate">
                                    {profile.display_name}
                                    {profile.age ? (
                                      <span className="font-normal text-gray-500">
                                        , {profile.age}
                                      </span>
                                    ) : null}
                                  </p>
                                  <p className="text-xs text-gray-500 truncate">
                                    {formatLocation(profile.city, profile.state)}
                                  </p>
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    <MatchBadge level={profile.match_level} />
                                    {profile.already_chatting && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 border border-gray-200 px-2 py-0.5 text-[10px] font-medium text-gray-500 whitespace-nowrap">
                                        <Icon name="chat" className="w-3 h-3" />
                                        Already chatting
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-6">
                      No matching profiles found. Search by name below.
                    </p>
                  )}

                  {/* Search Fictional Profiles */}
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="relative">
                      <Icon
                        name="search"
                        className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <input
                        type="text"
                        placeholder="Or search a profile by name..."
                        value={fictionalSearchQuery}
                        onChange={(e) => {
                          setFictionalSearchQuery(e.target.value);
                          if (e.target.value.length >= 2) {
                            searchFictionalProfiles(e.target.value);
                          } else {
                            setFictionalSearchResults([]);
                          }
                        }}
                        className={inputClass}
                      />
                      {searchingFictional && (
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-primary">
                          <Spinner className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    {fictionalSearchResults.length > 0 && (
                      <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-gray-100 divide-y divide-gray-100">
                        {fictionalSearchResults.map((profile) => (
                          <button
                            key={profile.id}
                            type="button"
                            onClick={() => handleSelectFictional(profile)}
                            className={`w-full text-left px-3 py-2 hover:bg-primary-50/60 transition flex items-center gap-3 ${
                              selectedFictional?.id === profile.id
                                ? "bg-primary-50"
                                : ""
                            }`}
                          >
                            <ProfilePhoto
                              src={profile.image_url}
                              name={profile.display_name}
                              className="w-8 h-8 rounded-full text-xs"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {profile.display_name}
                              </p>
                              <p className="text-xs text-gray-500 truncate">
                                {profile.age || "?"} ·{" "}
                                {formatLocation(profile.city, profile.state)}
                              </p>
                            </div>
                            <Icon
                              name="chevronRight"
                              className="w-4 h-4 text-gray-400 shrink-0"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>

            {/* Step 3 - Write message */}
            <section className={`${CARD} p-5 sm:p-6`}>
              <StepHeader
                step={3}
                title="Write message"
                hint="Between 20 and 500 characters. A photo is sent after the message."
              />

              {/* Messaging as */}
              {selectedFictional ? (
                <div className="rounded-xl border border-primary/20 bg-primary-50/50 p-3 sm:p-4 flex items-center gap-3">
                  <ProfilePhoto
                    src={selectedFictional.image_url}
                    name={selectedFictional.display_name}
                    className="w-12 h-12 rounded-full"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-500">Messaging as</p>
                    <p className="text-sm font-semibold text-gray-900 truncate">
                      {selectedFictional.display_name}
                      <span className="font-normal text-gray-500">
                        {" "}
                        · {selectedFictional.age || "?"} ·{" "}
                        {formatLocation(
                          selectedFictional.city,
                          selectedFictional.state,
                        )}
                      </span>
                    </p>
                    {selectedFictional.bio && (
                      <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">
                        {selectedFictional.bio}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleLikeMember}
                      disabled={!selectedUser || likeState !== "idle"}
                      title={
                        selectedUser
                          ? `Like ${selectedUser.display_name} as ${selectedFictional.display_name}`
                          : "Choose a member first"
                      }
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold border transition ${
                        likeState === "liked"
                          ? "bg-primary text-white border-primary"
                          : "bg-white text-primary border-primary/30 hover:bg-primary-50 disabled:opacity-50"
                      }`}
                    >
                      <Icon name="heart" className="w-3.5 h-3.5" />
                      {likeState === "liked"
                        ? "Liked"
                        : likeState === "saving"
                          ? "Liking..."
                          : likeState === "checking"
                            ? "Checking..."
                            : "Like member"}
                    </button>
                    <span className="hidden sm:inline-flex">
                      <MatchBadge level={selectedFictional.match_level} />
                    </span>
                    {selectedFictional.already_chatting && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 border border-gray-200 px-2 py-0.5 text-[10px] font-medium text-gray-500">
                        Already chatting
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500 text-center">
                  Choose a profile in step 2 to start writing.
                </div>
              )}

              {/* Private photos - single selection only */}
              {selectedFictional && privatePhotos.length > 0 && (
                <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                  <button
                    type="button"
                    onClick={() => setShowPhotoPicker(!showPhotoPicker)}
                    className="w-full flex items-center justify-between gap-2 text-sm font-medium text-gray-700 hover:text-primary transition"
                  >
                    <span className="flex items-center gap-2">
                      <Icon name="photo" className="w-4 h-4 text-primary" />
                      Attach a private photo
                      <span className="text-xs font-normal text-gray-400">
                        ({privatePhotos.length} available)
                      </span>
                    </span>
                    <Icon
                      name="chevronDown"
                      className={`w-4 h-4 text-gray-400 transition-transform ${
                        showPhotoPicker ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {showPhotoPicker && (
                    <div className="mt-3">
                      {loadingPhotos ? (
                        <div className="flex justify-center py-4 text-primary">
                          <Spinner className="w-6 h-6" />
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {privatePhotos.map((photo) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => handleSelectPhoto(photo)}
                              className={`relative rounded-lg overflow-hidden aspect-square transition-all ${
                                selectedPhoto?.id === photo.id
                                  ? "ring-2 ring-primary ring-offset-2"
                                  : "hover:ring-2 hover:ring-primary/30"
                              }`}
                            >
                              <img
                                src={photo.image_url}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                              {selectedPhoto?.id === photo.id && (
                                <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center">
                                  <Icon name="check" className="w-3 h-3" />
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Selected photo preview */}
                  {selectedPhoto && (
                    <div className="mt-3 flex items-center gap-3 rounded-lg bg-white border border-primary/20 p-2">
                      <img
                        src={selectedPhoto.image_url}
                        className="w-12 h-12 rounded-md object-cover border border-gray-200"
                        alt=""
                      />
                      <p className="text-xs font-medium text-primary flex-1">
                        Photo will be sent after the message
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedPhoto(null)}
                        className="text-xs text-gray-500 hover:text-red-600 transition px-2 py-1"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Message */}
              <div className="mt-4">
                <label
                  htmlFor="outreachMessage"
                  className="text-xs font-medium text-gray-500"
                >
                  Message
                </label>
                <textarea
                  id="outreachMessage"
                  value={message}
                  onChange={(e) => setMessage(e.target.value.slice(0, 500))}
                  placeholder={
                    selectedFictional
                      ? "Write an engaging first message..."
                      : "Choose a profile first"
                  }
                  className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-none min-h-[140px] disabled:bg-gray-50 disabled:cursor-not-allowed"
                  disabled={!selectedFictional}
                />
                <div className="flex justify-between items-center gap-3 mt-1.5 text-xs">
                  <span
                    className={
                      messageTooShort
                        ? "text-red-600"
                        : message.length >= 20
                          ? "text-emerald-600"
                          : "text-gray-400"
                    }
                  >
                    {messageTooShort
                      ? `Add at least ${20 - message.length} more characters`
                      : "Minimum 20 characters"}
                  </span>
                  <span
                    className={`tabular-nums ${
                      message.length >= 480 ? "text-amber-600" : "text-gray-400"
                    }`}
                  >
                    {message.length}/500
                  </span>
                </div>
              </div>

              {/* Email + remaining */}
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <label
                  htmlFor="sendEmail"
                  className="inline-flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    id="sendEmail"
                    checked={sendEmail}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 accent-[#8b4b6b]"
                  />
                  <Icon name="mail" className="w-4 h-4 text-gray-400" />
                  Send email notification to member
                </label>
                <p className="text-xs text-gray-500 flex items-center gap-1.5">
                  <Icon name="clock" className="w-3.5 h-3.5" />
                  Remaining today:{" "}
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {remainingDaily}
                  </span>{" "}
                  of 100 messages
                </p>
              </div>

              {/* Send Button */}
              <button
                type="button"
                onClick={handleSendFlirt}
                disabled={sendDisabled}
                className="mt-5 w-full h-12 rounded-xl bg-brand-gradient text-white text-base font-semibold shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {sending ? (
                  <>
                    <Spinner className="w-4 h-4" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Icon name="send" className="w-5 h-5" />
                    Send message
                  </>
                )}
              </button>

              {paused && (
                <p className="mt-2 text-xs text-amber-800 text-center">
                  Sending is paused by a supervisor
                </p>
              )}
              {selectedUser && !selectedFictional && !loadingProfiles && (
                <p className="mt-2 text-xs text-red-600 text-center">
                  Please select a fictional profile
                </p>
              )}
              {selectedFictional && !message.trim() && (
                <p className="mt-2 text-xs text-gray-500 text-center">
                  Write a message to continue
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Outreach History - Collapsible Section */}
        <section className={`${CARD} overflow-hidden`}>
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            aria-expanded={showHistory}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-gray-50/70 transition"
          >
            <div className="flex items-center gap-3">
              <Icon name="inbox" className="w-5 h-5 text-primary" />
              <span className="text-base font-semibold text-gray-900">
                Outreach history
              </span>
              <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full tabular-nums">
                {outreachHistory.length}
              </span>
            </div>
            <Icon
              name="chevronDown"
              className={`w-5 h-5 text-gray-400 transition-transform ${
                showHistory ? "rotate-180" : ""
              }`}
            />
          </button>

          {showHistory && (
            <div className="border-t border-gray-100">
              {loadingHistory ? (
                <div className="flex justify-center py-8 text-primary">
                  <Spinner className="w-6 h-6" />
                </div>
              ) : outreachHistory.length === 0 ? (
                <div className="py-10 flex flex-col items-center text-center text-gray-500">
                  <Icon name="inbox" className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-sm">No outreach history yet</p>
                </div>
              ) : (
                <div className="max-h-96 overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr className="text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                        <th className="px-5 sm:px-6 py-2.5">Member</th>
                        <th className="px-3 py-2.5">Sent as</th>
                        <th className="px-3 py-2.5">Sent</th>
                        <th className="px-5 sm:px-6 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {outreachHistory.map((item) => {
                        const sent = formatSentAt(item.sent_at);
                        return (
                          <tr key={item.id} className="hover:bg-gray-50/70">
                            <td className="px-5 sm:px-6 py-3">
                              <p className="font-medium text-gray-900">
                                {item.user_profiles?.display_name || "Unknown"}
                              </p>
                              <p className="text-xs text-gray-400">
                                {item.user_profiles?.city || "Unknown"}
                              </p>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <ProfilePhoto
                                  src={item.fictional_profiles?.image_url}
                                  name={item.fictional_profiles?.display_name}
                                  className="w-7 h-7 rounded-full text-xs"
                                />
                                <span className="text-gray-700">
                                  {item.fictional_profiles?.display_name ||
                                    "Unknown"}
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap tabular-nums">
                              {sent.day}
                              {sent.time && (
                                <span className="block text-gray-400">
                                  {sent.time}
                                </span>
                              )}
                            </td>
                            <td className="px-5 sm:px-6 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                                    item.is_old
                                      ? "bg-gray-100 text-gray-500"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {item.is_old ? "Expired" : "Active"}
                                </span>
                                {item.email_sent && (
                                  <span className="inline-flex items-center gap-1 text-xs text-primary">
                                    <Icon name="mail" className="w-3.5 h-3.5" />
                                    Emailed
                                  </span>
                                )}
                                {item.days_ago !== undefined && (
                                  <span className="text-[11px] text-gray-400">
                                    {item.days_ago === 0
                                      ? "Today"
                                      : `${item.days_ago}d ago`}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-xs text-gray-400 py-3 text-center border-t border-gray-100">
                Shows the last 50 records. Records clear automatically after 5
                days.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Confirmation Modal with Loading State */}
      {showConfirmModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-slide-up">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary flex items-center justify-center shrink-0">
                {sending ? (
                  <Spinner className="w-5 h-5" />
                ) : (
                  <Icon name="send" className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {sending ? "Sending..." : "Confirm send"}
                </h3>
                <p className="text-gray-500 text-sm">
                  {sending
                    ? "Please wait, this may take a moment."
                    : "Check your message carefully before sending."}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-100 p-4 mb-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-gray-500">To</p>
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {selectedUser?.display_name}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500">From (as profile)</p>
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {selectedFictional?.display_name}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Message</p>
                <p className="text-sm text-gray-700 bg-white p-2.5 rounded-lg border border-gray-200 whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                  {message || "Photo only, no text"}
                </p>
              </div>
              {selectedPhoto && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Photo</p>
                  <img
                    src={selectedPhoto.image_url}
                    className="w-14 h-14 rounded-lg object-cover border border-gray-200"
                    alt=""
                  />
                </div>
              )}
              {sendEmail && (
                <p className="text-xs text-primary flex items-center gap-1.5">
                  <Icon name="mail" className="w-3.5 h-3.5" />
                  An email notification will be sent
                </p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={sending}
                className="flex-1 h-11 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmSend}
                disabled={sending}
                className="flex-1 h-11 rounded-xl bg-brand-gradient text-white text-sm font-semibold hover:shadow-md transition flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {sending ? (
                  <>
                    <Spinner className="w-4 h-4" />
                    Sending...
                  </>
                ) : (
                  "Confirm send"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
