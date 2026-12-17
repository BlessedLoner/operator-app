import { useEffect, useState, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import ReactCountryFlag from "react-country-flag";
import DefaultAvatar from "../assets/default-avatar-male.svg";
import { useInactivityLogout } from "../hooks/useInactivityLogout";
import { detectSensitiveInfo } from "../utils/sensitiveInfoDetector";
import { getMemberTimeZone, formatMemberTime } from "../utils/memberTimeZone";
import { apiFetch, API_BASE, signOutOperator } from "../lib/api";
import {
  Brand,
  Icon,
  OperatorBadge,
  Spinner,
} from "../components/OperatorUI";

// Neutral placeholder for missing profile photos (no external request)
const PROFILE_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#ede1e8"/><circle cx="32" cy="25" r="11" fill="#c5a3b7"/><path d="M12 58c2-12 11-18 20-18s18 6 20 18z" fill="#c5a3b7"/></svg>',
  );

const EMOJIS = [
  "😀",
  "😂",
  "😍",
  "🤣",
  "😊",
  "😉",
  "😎",
  "😢",
  "😡",
  "👍",
  "❤️",
  "🔥",
  "🎉",
  "✨",
  "💀",
  "👋",
  "🙏",
  "💯",
  "🔞",
  "🍆",
  "💦",
  "👅",
  "💋",
  "🌹",
  "💔",
  "😘",
  "🥰",
  "😈",
];

const USER_LOG_FIELDS = [
  { key: "name", label: "Name", stamp: "created_at", verb: "Added" },
  { key: "contact", label: "Contact", stamp: "created_at", verb: "Added" },
  { key: "city", label: "City", stamp: "created_at", verb: "Added" },
  { key: "notes", label: "Notes", stamp: "created_at", verb: "Added" },
  { key: "job", label: "Job", stamp: "created_at", verb: "Added" },
  { key: "age", label: "Age", stamp: "created_at", verb: "Added" },
  {
    key: "personal_information",
    label: "Personal information",
    stamp: "created_at",
    verb: "Added",
  },
  {
    key: "sexual_preference",
    label: "Sexual preference",
    stamp: "created_at",
    verb: "Added",
  },
  { key: "photo", label: "Photo", stamp: "created_at", verb: "Added" },
];

const FICTIONAL_LOG_FIELDS = [
  { key: "name_given", label: "Name", stamp: "created_at", verb: "Added" },
  { key: "city", label: "City", stamp: "updated_at", verb: "Updated" },
  { key: "age", label: "Age", stamp: "updated_at", verb: "Updated" },
  { key: "job", label: "Job", stamp: "updated_at", verb: "Updated" },
  { key: "backstory", label: "Backstory", stamp: "updated_at", verb: "Updated" },
  { key: "notes", label: "Notes", stamp: "updated_at", verb: "Updated" },
  {
    key: "personality",
    label: "Personality",
    stamp: "updated_at",
    verb: "Updated",
  },
  {
    key: "preferences",
    label: "Preferences",
    stamp: "updated_at",
    verb: "Updated",
  },
  {
    key: "personal_information",
    label: "Personal information",
    stamp: "updated_at",
    verb: "Updated",
  },
  { key: "photo", label: "Photo", stamp: "updated_at", verb: "Updated" },
];

function SectionTitle({ children, action }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
        {children}
      </h3>
      {action}
    </div>
  );
}

function DetailList({ rows }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[11px] text-gray-500">{label}</dt>
          <dd className="text-sm font-medium text-gray-900 truncate">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Chips({ items }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item, idx) => (
        <span
          key={idx}
          className="text-xs bg-gray-100 border border-gray-200/70 px-2 py-0.5 rounded-full text-gray-700"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function LogbookList({ logbook, fields, formatTime }) {
  const present = fields.filter((f) => logbook?.[f.key]);
  if (present.length === 0) {
    return (
      <p className="text-xs text-gray-400 py-2">
        No notes yet. Add what you learn so the next reply stays consistent.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-gray-100">
      {present.map((f) => (
        <li key={f.key} className="py-2">
          <p className="text-[11px] font-semibold text-gray-500">{f.label}</p>
          <p className="text-sm text-gray-900 whitespace-pre-wrap break-words">
            {logbook[f.key].value}
          </p>
          <p className="text-[10px] text-gray-400 mt-0.5">
            {f.verb} {formatTime(logbook[f.key][f.stamp])}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function ChatInterface() {
  const [reply, setReply] = useState("");
  // Layout-only state: which panel shows on tablet/mobile, photo tray open
  const [mobileTab, setMobileTab] = useState("chat");
  const [showPhotoTray, setShowPhotoTray] = useState(false);
  const [remainingTime, setRemainingTime] = useState(300);
  const [isSending, setIsSending] = useState(false);
  const sentRef = useRef(false); // this chat's reply went out; no second send
  const [userLocalTime, setUserLocalTime] = useState("");
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [privatePhotos, setPrivatePhotos] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const [userLogbook, setUserLogbook] = useState({});
  const [fictionalLogbook, setFictionalLogbook] = useState({});
  const [showUserNoteModal, setShowUserNoteModal] = useState(false);
  const [showFictionalNoteModal, setShowFictionalNoteModal] = useState(false);
  // Report member (goes to managers' Security Alerts)
  // null | { kind: "member" } | { kind: "message", message }
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState("");
  const [reportStatus, setReportStatus] = useState(null); // null | "sending" | "sent" | error text
  const [noteCategory, setNoteCategory] = useState("");
  const [noteValue, setNoteValue] = useState("");
  const [activeImage, setActiveImage] = useState(null);

  // Inside your component, add state:
  const [showPrivacyWarning, setShowPrivacyWarning] = useState(false);
  const [warningType, setWarningType] = useState(null);

  // ✅ NEW: User credits state
  const [userCredits, setUserCredits] = useState(null);
  const [creditsLoading, setCreditsLoading] = useState(true);

  const [selectedPhotos, setSelectedPhotos] = useState([]); // Array of selected photo objects
  const [noteType, setNoteType] = useState("user"); // 'user' or 'fictional'
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showFullUserBio, setShowFullUserBio] = useState(false);
  const [showFullFictionalBio, setShowFullFictionalBio] = useState(false);
  const emojiPickerRef = useRef(null);

  const messagesEndRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const timerRef = useRef(null);

  // Add this after the operator declaration
  const operator = JSON.parse(localStorage.getItem("operator") || "{}");
  const isStopped = operator?.operator_type === "stopped";

  // ✅ Add this line - enables auto-logout after 30 minutes of inactivity
  useInactivityLogout(30);

  const chatData = location.state;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const user = chatData?.userProfile;
  const fictional = chatData?.fictionalProfile;

  const countryColors = () => {
    const country = user?.country;
    switch (country) {
      case "GB":
        return "from-blue-600 to-blue-700";
      case "US":
        return "from-red-700 to-blue-700";
      case "CA":
        return "from-red-600 to-red-700";
      case "AU":
        return "from-blue-600 to-red-600";
      case "ZA":
        return "from-green-700 to-yellow-700";
      default:
        return "from-gray-700 to-gray-800";
    }
  };

  // When the chat opens (including via the browser's Back or Forward
  // buttons), make sure it is still this operator's to answer. A chat that
  // was already answered, timed out or went to someone else is closed.
  useEffect(() => {
    if (!chatData?.queueId) return;
    let cancelled = false;
    apiFetch(
      `https://operator-api-production-de23.up.railway.app/operator/hold-status?queue_id=${encodeURIComponent(chatData.queueId)}`,
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled || !body || body.live) return;
        sentRef.current = true;
        navigate("/waiting-room", { replace: true });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chatData, navigate]);

  useEffect(() => {
    if (!chatData) {
      navigate("/dashboard");
      return;
    }

    fetchMessages();
    fetchPrivatePhotos();
    fetchUserLogbook();
    fetchFictionalLogbook();

    console.log("💬 Chat data received:", chatData);
    console.log("👤 User profile:", chatData.userProfile);
    console.log("💳 Backend user credits:", chatData.userCredits);

    console.log("💳 Backend user credits:", chatData.userCredits);

    if (chatData.userCredits) {
      console.log("✅ Credits received from backend:", chatData.userCredits);

      setUserCredits(chatData.userCredits);
    } else {
      console.warn("⚠️ Backend did not provide userCredits");

      setUserCredits(null);
    }

    setCreditsLoading(false);

    const expiresAt = new Date(chatData.expiresAt);

    const updateRemainingTime = () => {
      const now = new Date();

      const remaining = Math.max(0, Math.floor((expiresAt - now) / 1000));

      setRemainingTime(remaining);

      if (remaining <= 0) {
        clearInterval(timerRef.current);

        alert("Message timeout. Returning to dashboard...");

        navigate("/dashboard", { replace: true });
      }
    };

    updateRemainingTime();

    timerRef.current = setInterval(updateRemainingTime, 1000);

    updateUserLocalTime();

    const timeInterval = setInterval(updateUserLocalTime, 1000);

    return () => {
      clearInterval(timerRef.current);
      clearInterval(timeInterval);
    };
  }, [chatData]);

  // useEffect(() => {
  //   if (!chatData) {
  //     navigate("/dashboard");
  //     return;
  //   }

  //   fetchMessages();
  //   fetchPrivatePhotos();
  //   fetchUserLogbook();
  //   fetchFictionalLogbook();

  //   if (chatData.userCredits) {
  //     setUserCredits(chatData.userCredits);
  //     setCreditsLoading(false);
  //   } else if (user?.id) {
  //     // Fetch credits if not provided
  //     fetchUserCredits(user.id);
  //   }

  //   const expiresAt = new Date(chatData.expiresAt);

  //   const updateRemainingTime = () => {
  //     const now = new Date();

  //     const remaining = Math.max(0, Math.floor((expiresAt - now) / 1000));

  //     setRemainingTime(remaining);

  //     if (remaining <= 0) {
  //       clearInterval(timerRef.current);

  //       alert("Message timeout. Returning to dashboard...");

  //       navigate("/dashboard");
  //     }
  //   };

  //   updateRemainingTime();

  //   timerRef.current = setInterval(updateRemainingTime, 1000);

  //   updateUserLocalTime();

  //   const timeInterval = setInterval(updateUserLocalTime, 1000);

  //   return () => {
  //     clearInterval(timerRef.current);
  //     clearInterval(timeInterval);
  //   };
  // }, [chatData]);

  // New user messages: poll the API every 4 seconds (operators are not
  // Supabase users, so database realtime would need the table to be public).
  useEffect(() => {
    if (!chatData?.conversationId) return;

    let stopped = false;
    let lastSeen = null; // server timestamp of the newest message we have
    const seen = new Set(); // message ids already handled by this poller

    const poll = async () => {
      try {
        const sinceParam = lastSeen
          ? `?since=${encodeURIComponent(lastSeen)}`
          : "";
        const res = await apiFetch(
          `${API_BASE}/operator/conversations/${chatData.conversationId}/messages${sinceParam}`,
        );
        if (!res.ok || stopped) return;

        const rows = await res.json();
        if (!Array.isArray(rows) || rows.length === 0) return;

        lastSeen = rows[rows.length - 1].created_at;

        // Only add messages from users (not the operator's own replies)
        const incoming = rows
          .filter((m) => m.sender_type === "real_user")
          .map((newMessage) => {
            // 🔒 Protect sensitive information for OPERATOR VIEW only
            if (newMessage.content && typeof newMessage.content === "string") {
              const result = detectSensitiveInfo(newMessage.content);
              if (result.detected) {
                return {
                  ...newMessage,
                  content: result.masked,
                  was_masked: true,
                  detection_type: result.type,
                };
              }
            }
            return newMessage;
          });

        const fresh = incoming.filter((m) => !seen.has(m.id));
        fresh.forEach((m) => seen.add(m.id));
        if (fresh.length === 0) return;

        setMessages((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          const toAdd = fresh.filter((m) => !ids.has(m.id));
          return toAdd.length === 0 ? prev : [...prev, ...toAdd];
        });

        scrollToBottom();
      } catch (err) {
        console.error("Message poll failed:", err);
      }
    };

    poll();
    const interval = setInterval(poll, 4000);

    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [chatData?.conversationId]);

  const fetchMessages = async () => {
    setLoadingMessages(true);
    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/conversations/${chatData.conversationId}/messages`,
      );
      const data = await res.json();
      // An error body ({ error }) is not a list; keep the thread renderable
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch messages:", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Function to check message as user types
  const handleMessageChange = (text) => {
    if (text && text.length > 5) {
      const result = detectSensitiveInfo(text);
      if (result.detected) {
        setShowPrivacyWarning(true);
        setWarningType(result.type);
      } else {
        setShowPrivacyWarning(false);
        setWarningType(null);
      }
    } else {
      setShowPrivacyWarning(false);
      setWarningType(null);
    }
  };

  const fetchPrivatePhotos = async () => {
    setLoadingPhotos(true);
    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/private-photos/${chatData.fictionalProfile.id}?conversation_id=${chatData.conversationId}`,
      );
      const data = await res.json();
      setPrivatePhotos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch private photos:", err);
    } finally {
      setLoadingPhotos(false);
    }
  };
  const fetchUserLogbook = async () => {
    if (!chatData?.conversationId) return;

    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/user-logbook/${chatData.conversationId}`,
      );

      const data = await res.json();
      setUserLogbook(data || {});
    } catch (err) {
      console.error("Failed to fetch user logbook:", err);
    }
  };

  const fetchFictionalLogbook = async () => {
    if (!chatData?.conversationId) return;

    try {
      const res = await apiFetch(
        `https://operator-api-production-de23.up.railway.app/operator/fictional-logbook/${chatData.conversationId}`,
      );

      const data = await res.json();
      console.log("Fictional Logbook API:", data);
      setFictionalLogbook(data || {});
    } catch (err) {
      console.error("Failed to fetch fictional logbook:", err);
    }
  };

  // The member's real local time, from their country and state/province
  // (e.g. "11:59:03 CST" for Texas), never the operator's own clock.
  const updateUserLocalTime = () => {
    const timeZone = getMemberTimeZone(
      chatData?.userProfile?.country,
      chatData?.userProfile?.state,
    );
    setUserLocalTime(formatMemberTime(timeZone) || "Time unknown");
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const formatMessageTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  // Replace the handleSendReply function to include photos:
  const handleSendReply = async () => {
    if (reply.length < 20 && selectedPhotos.length === 0) {
      alert(
        "Please enter a message (at least 20 characters) or select a photo",
      );
      return;
    }

    if (isSending || sentRef.current) return;

    // Stopped conversations need a written message with any photo
    if (isStopped && reply.length < 20) {
      alert("Please write a message (at least 20 characters) to send with the photo.");
      return;
    }

    setIsSending(true);
    try {
      // The reply (text, or the first photo on its own) closes this
      // operator's hold on the message; extra photos follow it.
      const hasText = reply.length >= 20;
      const photoOnly = !hasText && !isStopped && selectedPhotos.length > 0;
      let firstPhotoSent = false;

      if (hasText || photoOnly) {
        console.log("SEND REPLY PAYLOAD", {
          queue_id: chatData.queueId,
          conversation_id: chatData.conversationId,
          fictional_profile_id: chatData.fictionalProfile?.id,
          content: reply,
          operator_id: operator?.id,
          image_url:
            selectedPhotos.length > 0 ? selectedPhotos[0].image_url : null,
        });

        const sendEndpoint = isStopped
          ? "https://operator-api-production-de23.up.railway.app/stopped/send-message"
          : "https://operator-api-production-de23.up.railway.app/operator/send-reply";

        const textRes = await apiFetch(sendEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            queue_id: chatData.queueId,
            conversation_id: chatData.conversationId,
            fictional_profile_id: chatData.fictionalProfile.id,
            content: hasText ? reply : null,
            operator_id: operator.id,
            image_url:
              selectedPhotos.length > 0 ? selectedPhotos[0].image_url : null, // ✅ Send image URL
            device_id: localStorage.getItem("operator_device_id"),
          }),
        });

        if (!textRes.ok) {
          const errorData = await textRes.json();

          // ✅ ADD THIS: Handle blocked message
          if (textRes.status === 403 && errorData.logout) {
            alert(
              errorData.error ||
                "Your account has been flagged for attempting to share contact information.",
            );

            // Clear local storage and redirect to login
            signOutOperator();
            localStorage.removeItem("operator_device_id");
            navigate("/login");
            return;
          }

          // Hold ran out, or this message is open in another tab/device
          if (textRes.status === 409) {
            alert(
              errorData.error ||
                "This conversation is already being handled on another device/tab for this operator account.",
            );

            // Immediately leave chat
            navigate("/waiting-room", { replace: true });

            return;
          }

          throw new Error(errorData.error || "Failed to send message");
        }
        firstPhotoSent = selectedPhotos.length > 0;
      }

      // Then, send the remaining selected photos
      for (const photo of selectedPhotos.slice(firstPhotoSent ? 1 : 0)) {
        const photoRes = await apiFetch(
          "https://operator-api-production-de23.up.railway.app/operator/send-photo",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              photo_id: photo.id,
              conversation_id: chatData.conversationId,
              fictional_profile_id: chatData.fictionalProfile.id,
              operator_id: operator.id,
            }),
          },
        );

        if (!photoRes.ok) {
          const errorData = await photoRes.json();
          console.error("Failed to send photo:", errorData);
        }
      }

      // Refresh messages to show new content
      await fetchMessages();
      await fetchPrivatePhotos(); // Refresh photo sent status

      setReply("");
      setSelectedPhotos([]);
      scrollToBottom();

      // Done: lock this screen and leave. Replacing the history entry
      // means the browser's Back button can't bring this chat back.
      sentRef.current = true;
      setTimeout(() => {
        navigate("/waiting-room", { replace: true });
      }, 800);
    } catch (err) {
      console.error("Send error:", err);
      alert(err.message || "Failed to send message");
    } finally {
      setIsSending(false);
    }
  };

  // Replace the handleSelectPhoto function
  const handleSelectPhoto = (photo) => {
    if (photo.is_sent_to_conversation) {
      alert("This photo has already been sent in this conversation");
      return;
    }

    // Single selection - if clicking same photo, deselect it; otherwise select new one
    if (selectedPhotos.some((p) => p.id === photo.id)) {
      setSelectedPhotos([]); // Deselect all
    } else {
      setSelectedPhotos([photo]); // Select only this photo (replace any existing)
    }
  };

  // Report the member to managers (shows in Security Alerts)
  const handleReportUser = async () => {
    const reason = reportReason.trim();
    if (reason.length < 5 || reportStatus === "sending") return;

    setReportStatus("sending");
    try {
      const isMessage = reportTarget?.kind === "message";
      const res = await apiFetch(
        `${API_BASE}/operator/${isMessage ? "report-message" : "report-user"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isMessage
              ? { message_id: reportTarget.message.id, reason }
              : { conversation_id: chatData.conversationId, reason },
          ),
        },
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setReportStatus(data.error || "Could not send the report.");
        return;
      }

      setReportStatus("sent");
      setReportReason("");
    } catch (err) {
      console.error("Report user error:", err);
      setReportStatus("Could not send the report. Check your connection.");
    }
  };

  const closeReportModal = () => {
    setReportTarget(null);
    setReportReason("");
    setReportStatus(null);
  };

  const handleSaveUserNote = async () => {
    if (!noteCategory) return;

    try {
      const res = await apiFetch(
        "https://operator-api-production-de23.up.railway.app/operator/user-logbook",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: chatData.conversationId,
            user_profile_id: chatData.userProfile.id,
            category: noteCategory,
            value: noteValue,
            operator_id: operator.id,
          }),
        },
      );

      if (res.ok) {
        fetchUserLogbook();
        setShowUserNoteModal(false);
        setNoteCategory("");
        setNoteValue("");
        alert("Note saved successfully!");
      } else {
        alert("Failed to save note");
      }
    } catch (err) {
      console.error("Save user note error:", err);
      alert("Network error");
    }
  };

  const handleSaveFictionalNote = async () => {
    if (!noteCategory) return;

    try {
      const res = await apiFetch(
        "https://operator-api-production-de23.up.railway.app/operator/fictional-logbook",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: chatData.conversationId,
            fictional_profile_id: chatData.fictionalProfile.id,
            category: noteCategory,
            value: noteValue,
            operator_id: operator.id,
          }),
        },
      );

      if (res.ok) {
        fetchFictionalLogbook();
        setShowFictionalNoteModal(false);
        setNoteCategory("");
        setNoteValue("");
        alert("Note saved successfully!");
      } else {
        alert("Failed to save note");
      }
    } catch (err) {
      console.error("Save fictional note error:", err);
      alert("Network error");
    }
  };

  const handleStopChatting = async () => {
    if (
      window.confirm(
        "Are you sure you want to stop chatting? This message will be returned to the queue for another operator to handle.",
      )
    ) {
      try {
        // Release the current message back to the queue
        await apiFetch(
          "https://operator-api-production-de23.up.railway.app/operator/release-message",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              queue_id: chatData.queueId,
              operator_id: operator.id,
            }),
          },
        );
        navigate("/dashboard", { replace: true });
      } catch (err) {
        console.error("Stop chatting error:", err);
        navigate("/dashboard", { replace: true });
      }
    }
  };

  const handleLogout = async () => {
    if (chatData?.queueId) {
      // Release the message back to queue before logging out
      try {
        await apiFetch(
          "https://operator-api-production-de23.up.railway.app/operator/release-message",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              queue_id: chatData.queueId,
              operator_id: operator.id,
            }),
          },
        );
      } catch (err) {
        console.error("Release message on logout error:", err);
      }
    }

    signOutOperator();
    navigate("/");
  };

  // Categories for logbook
  const userNoteCategories = [
    { value: "name", label: "Name" },
    { value: "contact", label: "Contact Information" },
    { value: "city", label: "City" },
    { value: "age", label: "Age" },
    { value: "job", label: "Job" },
    { value: "notes", label: "General Notes" },
    { value: "sexual_preference", label: "Sexual Preference" },
    { value: "personal_information", label: "Personal Information" },
    { value: "photo", label: "Photo" },
  ];

  const fictionalNoteCategories = [
    { value: "name_given", label: "Name Given" },
    { value: "backstory", label: "Backstory" },
    { value: "personality", label: "Personality" },
    { value: "preferences", label: "Preferences" },
    { value: "notes", label: "General Notes" },
    { value: "city", label: "City" },
    { value: "age", label: "Age" },
    { value: "job", label: "Job" },
    { value: "personal_information", label: "Personal Information" },
    { value: "photo", label: "Photo" },
  ];

  const formatLogbookTime = (date) => {
    if (!date) return "";

    const d = new Date(date);
    const now = new Date();

    const diff = now - d;

    const minutes = Math.floor(diff / 60000);

    if (minutes < 1) return "Just now";

    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);

    if (hours < 24) return `${hours} hr ago`;

    const days = Math.floor(hours / 24);

    if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;

    return d.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const parseInterests = (interests) => {
    if (!interests) return [];
    if (Array.isArray(interests)) return interests;
    if (typeof interests === "string") {
      try {
        const cleaned = interests.replace(/[{}]/g, "");
        return cleaned
          .split(",")
          .map((i) => i.trim())
          .filter((i) => i);
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const fictionalInterests = parseInterests(fictional?.interests);
  const userInterests = parseInterests(user?.interests);

  // Add emoji click handler
  const handleEmojiSelect = (emoji) => {
    setReply((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  // Close picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target)
      ) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const truncateText = (text, maxLength = 100) => {
    if (!text) return "";
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  // In ChatInterface.jsx - Add this helper function near the top
  const renderMessageContent = (msg) => {
    // If message was masked, show with lock icon
    if (msg.was_masked) {
      return (
        <div className="flex items-center gap-1.5">
          <span className="text-sm">{msg.content}</span>
          <span
            className="text-xs text-gray-400"
            title="This message was masked for privacy"
          >
            🔒
          </span>
        </div>
      );
    }
    return <span className="text-sm">{msg.content}</span>;
  };


  // ---------- Display helpers (presentation only) ----------
  const countryCode = ["GB", "US", "CA", "AU", "ZA"].includes(user?.country)
    ? user.country
    : "GB";
  const countryLabel =
    {
      GB: "UK",
      US: "USA",
      CA: "CA",
      AU: "AU",
      ZA: "ZA",
    }[user?.country] || "INT";

  const timerState =
    remainingTime < 60 ? "critical" : remainingTime < 120 ? "warning" : "ok";
  const timerClass = {
    ok: "bg-white/10 border-white/15 text-white",
    warning: "bg-amber-400 border-amber-300 text-amber-950",
    critical: "bg-red-600 border-red-400 text-white animate-pulse",
  }[timerState];

  const userPhotos = messages.filter(
    (msg) => msg.sender_type === "real_user" && msg.image_url,
  );
  const availablePhotoCount = privatePhotos.filter(
    (p) => !p.is_sent_to_conversation,
  ).length;

  const fictionalBio = fictional?.about || fictional?.bio || "No bio provided";
  const fictionalBioIsLong =
    fictional?.about?.length > 100 ||
    fictional?.bio?.length > 100 ||
    fictional?.about?.split(/\s+/).length > 20 ||
    fictional?.bio?.split(/\s+/).length > 20;
  const userBioIsLong =
    user?.bio?.length > 100 || user?.bio?.split(/\s+/).length > 20;

  const canSend =
    (reply.length >= 20 || selectedPhotos.length > 0) && !isSending && !sentRef.current;

  let counterText;
  let counterClass;
  if (reply.length >= 20) {
    counterText = "Ready to send";
    counterClass = "text-emerald-700";
  } else if (selectedPhotos.length > 0 && reply.length === 0) {
    counterText = "Photo only";
    counterClass = "text-emerald-700";
  } else if (selectedPhotos.length > 0) {
    counterText = `${20 - reply.length} more characters, or only the photo is sent`;
    counterClass = "text-amber-700";
  } else {
    counterText = `${20 - reply.length} more characters needed (min. 20)`;
    counterClass = reply.length === 0 ? "text-gray-500" : "text-red-600";
  }

  const formatDay = (dateString) => {
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString([], {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const panelVisibility = (tab) =>
    `${mobileTab === tab ? "flex" : "hidden"} lg:flex`;

  const iconButton =
    "h-10 px-3 rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-primary/40 hover:text-primary transition flex items-center gap-1.5 text-sm";

  const openPhotoPicker = () => {
    setShowPhotoTray(true);
    setMobileTab("chat");
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#f3eef1]">
      {/* ---------- Top bar ---------- */}
      <header className="bg-ink text-white shrink-0 border-b border-white/10">
        <div className="px-3 sm:px-4 h-14 flex items-center gap-3">
          <Brand compact />
          <div className="hidden xl:block">
            <OperatorBadge operator={operator} />
          </div>
          <div className="hidden xl:block h-8 w-px bg-white/10" />

          <div className="flex items-center gap-2 min-w-0">
            <img
              src={fictional?.image_url || PROFILE_PLACEHOLDER}
              alt=""
              className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = PROFILE_PLACEHOLDER;
              }}
            />
            <div className="leading-tight min-w-0">
              <p className="text-[10px] uppercase tracking-[0.15em] text-[#f2d0a9] font-semibold">
                Replying as
              </p>
              <p className="text-sm font-semibold truncate">
                {fictional?.display_name}
              </p>
            </div>
          </div>

          <div className="flex-1" />

          {/* Countdown */}
          <div
            role="timer"
            className={`h-10 px-3 rounded-lg border flex items-center gap-2 shrink-0 ${timerClass}`}
            title="Time left to reply"
          >
            <Icon name="clock" className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-medium opacity-80">
              Time left
            </span>
            <span className="font-mono text-lg font-bold tabular-nums">
              {formatTime(remainingTime)}
            </span>
          </div>

          <button
            onClick={handleStopChatting}
            className="h-10 px-3 rounded-lg border border-amber-300/40 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20 text-sm font-medium transition flex items-center gap-2 shrink-0"
            title="Return this message to the queue"
          >
            <Icon name="pause" />
            <span className="hidden md:inline">Stop chatting</span>
          </button>
          <button
            onClick={handleLogout}
            className="h-10 px-3 rounded-lg border border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white text-sm font-medium transition flex items-center gap-2 shrink-0"
          >
            <Icon name="logout" />
            <span className="hidden md:inline">Log out</span>
          </button>
        </div>
      </header>

      {timerState === "critical" && (
        <div
          role="alert"
          className="shrink-0 bg-red-600 text-white text-sm font-medium px-4 py-2 flex items-center justify-center gap-2 text-center"
        >
          <Icon name="alert" className="w-4 h-4 shrink-0" />
          Less than a minute left. At 00:00 you are sent back to the dashboard
          and an unsent reply is lost.
        </div>
      )}

      {/* ---------- Tabs (below laptop width) ---------- */}
      <nav
        className="lg:hidden shrink-0 bg-white border-b border-gray-200 grid grid-cols-3"
        aria-label="Chat panels"
      >
        {[
          ["user", "Member", user?.display_name],
          ["chat", "Chat", `${messages.length} messages`],
          ["profile", "Profile", fictional?.display_name],
        ].map(([tab, label, sub]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMobileTab(tab)}
            aria-pressed={mobileTab === tab}
            className={`py-2 px-2 border-b-2 text-center min-w-0 transition ${
              mobileTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-[11px] truncate opacity-75">
              {sub}
            </span>
          </button>
        ))}
      </nav>

      {/* ---------- Three zones ---------- */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(250px,280px)_minmax(0,1fr)_minmax(260px,300px)] xl:grid-cols-[300px_minmax(0,1fr)_330px] lg:grid-rows-[minmax(0,1fr)] lg:gap-3 lg:p-3">
        {/* ===== LEFT: Member (real user) ===== */}
        <aside
          className={`${panelVisibility("user")} flex-col flex-1 min-h-0 overflow-y-auto bg-white lg:rounded-xl lg:border lg:border-gray-200`}
          aria-label="Member details"
        >
          <div
            className={`h-1 shrink-0 bg-gradient-to-r ${countryColors()} lg:rounded-t-xl`}
          />
          <div className="p-4 border-b border-gray-100">
            <p className="text-[10px] uppercase tracking-[0.15em] text-gray-500 font-semibold mb-2">
              Member
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveImage(user?.profile_img)}
                className="shrink-0 rounded-xl"
                aria-label="Enlarge member photo"
              >
                <img
                  src={user?.profile_img || DefaultAvatar}
                  alt={user?.display_name}
                  className="w-14 h-14 rounded-xl object-cover bg-gray-100"
                  onError={(e) => {
                    e.currentTarget.onerror = null; // prevent infinite loop
                    e.currentTarget.src = DefaultAvatar;
                  }}
                />
              </button>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-gray-900 truncate">
                  {user?.display_name || "User"}
                  {user?.age ? (
                    <span className="font-normal text-gray-500">
                      , {user.age}
                    </span>
                  ) : null}
                </h2>
                <p className="text-xs text-gray-500 flex items-center gap-1 truncate">
                  <Icon name="pin" className="w-3.5 h-3.5 shrink-0" />
                  {user?.city || "Unknown"}, {user?.state || ""}
                </p>
                <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                  <ReactCountryFlag
                    countryCode={countryCode}
                    svg
                    style={{ width: "1.1em", height: "1.1em" }}
                  />
                  <span className="font-medium">{countryLabel}</span>
                  <span className="text-gray-300">•</span>
                  <span className="font-mono tabular-nums">
                    {userLocalTime}
                  </span>
                </p>
              </div>
            </div>

            {/* Credits */}
            <div className="mt-3 flex items-center justify-between rounded-lg bg-gray-50 border border-gray-100 px-3 py-2">
              <span className="text-xs font-medium text-gray-600 flex items-center gap-1.5">
                <Icon name="coin" className="w-4 h-4 text-secondary-700" />
                Credits
              </span>
              <span
                className={`text-lg font-bold tabular-nums ${userCredits?.balance < 5 && userCredits?.balance > 0 ? "text-orange-600" : "text-gray-900"}`}
              >
                {creditsLoading ? (
                  <span className="inline-block w-8 h-4 bg-gray-200 animate-pulse rounded"></span>
                ) : (
                  (userCredits?.balance ?? 0)
                )}
              </span>
            </div>
          </div>

          <div className="p-4 space-y-5">
            {/* About */}
            <section>
              <SectionTitle
                action={
                  <button
                    type="button"
                    onClick={() => setReportTarget({ kind: "member" })}
                    className="text-[11px] font-medium text-red-600 hover:text-red-700 px-2 py-0.5 rounded border border-red-200 hover:bg-red-50"
                  >
                    Report
                  </button>
                }
              >
                About member
              </SectionTitle>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                {showFullUserBio
                  ? user?.bio || "No bio provided"
                  : truncateText(user?.bio || "No bio provided", 100)}
              </p>
              {userBioIsLong && (
                <button
                  onClick={() => setShowFullUserBio(!showFullUserBio)}
                  className="text-xs font-medium text-primary mt-1 hover:underline"
                >
                  {showFullUserBio ? "Show less" : "Show more"}
                </button>
              )}
            </section>

            <section>
              <SectionTitle>Details</SectionTitle>
              <DetailList
                rows={[
                  ["Gender", user?.gender || "Not specified"],
                  ["Relationship", user?.marital_status || "Not specified"],
                  ["Age", user?.age || "Not specified"],
                  ["Body type", user?.body_type || "Not specified"],
                  [
                    "Height",
                    user?.height ? `${user.height} cm` : "Not specified",
                  ],
                  ["Eye colour", user?.eye_color || "Not specified"],
                  ["Hair colour", user?.hair_color || "Not specified"],
                  [
                    "Smoker",
                    user?.smoker === "Yes"
                      ? "Yes"
                      : user?.smoker === "No"
                        ? "No"
                        : "Not specified",
                  ],
                ]}
              />
            </section>

            {userInterests.length > 0 && (
              <section>
                <SectionTitle>Preferences</SectionTitle>
                <Chips items={userInterests.slice(0, 6)} />
              </section>
            )}

            {userPhotos.length > 0 && (
              <section>
                <SectionTitle>
                  Photos from member ({userPhotos.length})
                </SectionTitle>
                <div className="grid grid-cols-3 gap-2">
                  {userPhotos.slice(0, 6).map((msg, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImage(msg.image_url)}
                      className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 hover:ring-2 hover:ring-primary transition-all"
                    >
                      <img
                        src={msg.image_url}
                        alt={`User photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/55 text-white text-[9px] text-center py-0.5">
                        {new Date(msg.created_at).toLocaleDateString()}
                      </div>
                    </button>
                  ))}
                </div>
                {userPhotos.length > 6 && (
                  <button
                    onClick={() => {
                      // Optionally open a modal with all photos
                      alert(
                        `Total ${userPhotos.length} photos shared in this conversation`,
                      );
                    }}
                    className="text-xs font-medium text-primary mt-2 hover:underline"
                  >
                    +{userPhotos.length - 6} more
                  </button>
                )}
              </section>
            )}

            {/* Member logbook */}
            <section>
              <SectionTitle
                action={
                  <button
                    onClick={() => {
                      setNoteType("user");
                      setShowUserNoteModal(true);
                    }}
                    className="text-xs font-semibold text-primary hover:text-primary-700 flex items-center gap-1"
                  >
                    <Icon name="note" className="w-3.5 h-3.5" />
                    Add note
                  </button>
                }
              >
                Member notes
              </SectionTitle>
              <div className="rounded-lg bg-gray-50 border border-gray-100 px-3">
                <LogbookList
                  logbook={userLogbook}
                  fields={USER_LOG_FIELDS}
                  formatTime={formatLogbookTime}
                />
              </div>
            </section>
          </div>
        </aside>

        {/* ===== CENTRE: Conversation ===== */}
        <section
          className={`${panelVisibility("chat")} flex-col flex-1 min-h-0 bg-white lg:rounded-xl lg:border lg:border-gray-200 overflow-hidden`}
          aria-label="Conversation"
        >
          {/* Conversation header */}
          <div className="shrink-0 px-4 py-2.5 border-b border-gray-100 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 truncate">
                {user?.display_name}{" "}
                <span className="text-gray-400 font-normal">with</span>{" "}
                {fictional?.display_name}
              </h3>
              <p className="text-xs text-gray-500">
                {loadingMessages
                  ? "Loading messages..."
                  : `${messages.length} message${messages.length === 1 ? "" : "s"}`}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-600 shrink-0">
              <ReactCountryFlag
                countryCode={countryCode}
                svg
                style={{ width: "1.25em", height: "1.25em" }}
              />
              <span className="font-semibold">{countryLabel}</span>
              <span className="font-mono tabular-nums text-gray-500">
                {userLocalTime}
              </span>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4 bg-[#faf7f8]">
            {loadingMessages ? (
              <div className="flex justify-center items-center h-full text-primary">
                <Spinner className="w-8 h-8" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col justify-center items-center h-full text-center">
                <Icon
                  name="chat"
                  className="w-10 h-10 mb-2 text-gray-300"
                  strokeWidth={1.5}
                />
                <p className="text-gray-600 text-sm font-medium">
                  No messages yet
                </p>
                <p className="text-gray-400 text-xs mt-1">
                  New member messages appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {messages.map((msg, i) => {
                  const isUser = msg.sender_type === "real_user";
                  const day = formatDay(msg.created_at);
                  const prevDay =
                    i > 0 ? formatDay(messages[i - 1].created_at) : null;
                  return (
                    <div key={msg.id}>
                      {day && day !== prevDay && (
                        <div className="flex items-center gap-3 my-3">
                          <div className="flex-1 h-px bg-gray-200" />
                          <span className="text-[11px] font-medium text-gray-500">
                            {day}
                          </span>
                          <div className="flex-1 h-px bg-gray-200" />
                        </div>
                      )}
                      <div
                        className={`flex ${isUser ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`max-w-[80%] xl:max-w-[70%] flex flex-col ${isUser ? "items-start" : "items-end"}`}
                        >
                          <div
                            className={`rounded-2xl overflow-hidden ${
                              isUser
                                ? "bg-white text-gray-900 border border-gray-200 rounded-bl-md"
                                : "bg-primary text-white rounded-br-md"
                            }`}
                          >
                            {msg.image_url && (
                              <button
                                type="button"
                                onClick={() => setActiveImage(msg.image_url)}
                                className="block w-full"
                                aria-label="Enlarge image"
                              >
                                {/* Fill the bubble's full width so no
                                    bubble colour shows beside the photo */}
                                <img
                                  src={msg.image_url}
                                  className="block w-full max-h-80 object-cover"
                                  alt="attachment"
                                />
                              </button>
                            )}
                            {msg.content && (
                              <div className="px-3.5 py-2 text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                                {renderMessageContent(msg)}
                              </div>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-400 mt-0.5 px-1 flex items-center gap-1.5">
                            <span className="font-medium text-gray-500">
                              {isUser
                                ? user?.display_name || "Member"
                                : fictional?.display_name || "Profile"}
                            </span>
                            <span>{formatMessageTime(msg.created_at)}</span>
                            {!isUser &&
                              msg.operator_id &&
                              msg.operator_id !== operator.id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReportTarget({
                                      kind: "message",
                                      message: msg,
                                    })
                                  }
                                  className="inline-flex items-center gap-0.5 rounded px-1 text-gray-400 hover:text-red-600 hover:bg-red-50"
                                  title="Report this message (sent by another operator)"
                                  aria-label="Report this message"
                                >
                                  <Icon name="flag" className="w-3 h-3" />
                                  <span>Report</span>
                                </button>
                              )}
                            {msg.was_masked && isUser && (
                              <span className="text-amber-700">
                                · masked for privacy
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* ---------- Composer ---------- */}
          <div className="shrink-0 border-t border-gray-200 bg-white p-3 space-y-2">
            {showPrivacyWarning && (
              <div
                role="alert"
                className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-800 flex items-start gap-2"
              >
                <Icon name="alert" className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Please avoid sharing personal contact information like phone
                  numbers or emails.
                  {warningType === "phone" &&
                    " Phone numbers will be automatically masked."}
                  {warningType === "email" &&
                    " Email addresses will be automatically masked."}
                  {warningType === "social" &&
                    " Social media handles will be automatically masked."}
                </span>
              </div>
            )}

            {/* Photo picker tray */}
            {showPhotoTray && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-semibold text-gray-600">
                    Private photos of {fictional?.display_name} · pick one
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPhotoTray(false)}
                    className="text-xs text-gray-500 hover:text-gray-800"
                  >
                    Hide
                  </button>
                </div>
                {loadingPhotos ? (
                  <div className="flex justify-center py-4 text-primary">
                    <Spinner className="w-6 h-6" />
                  </div>
                ) : privatePhotos.length === 0 ? (
                  <p className="text-center text-gray-400 text-xs py-4">
                    No private photos for this profile
                  </p>
                ) : (
                  <div className="grid grid-cols-5 sm:grid-cols-8 gap-2 max-h-40 overflow-y-auto p-1">
                    {privatePhotos.map((photo) => {
                      const isSelected = selectedPhotos.some(
                        (p) => p.id === photo.id,
                      );
                      const isSent = photo.is_sent_to_conversation;

                      return (
                        <button
                          key={photo.id}
                          onClick={() => !isSent && handleSelectPhoto(photo)}
                          disabled={isSent}
                          title={
                            isSent ? "Already sent in this chat" : "Select photo"
                          }
                          className={`relative rounded-md overflow-hidden aspect-square transition-all ${
                            isSent
                              ? "opacity-45 cursor-not-allowed"
                              : "cursor-pointer hover:ring-2 hover:ring-primary"
                          } ${isSelected ? "ring-[3px] ring-emerald-500 ring-offset-1" : ""}`}
                        >
                          <img
                            src={photo.image_url}
                            alt={photo.caption || "Private photo"}
                            className="w-full h-full object-cover"
                          />
                          {isSent && (
                            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white">
                              <Icon name="check" className="w-5 h-5" />
                              <span className="text-[9px] font-semibold">
                                Sent
                              </span>
                            </div>
                          )}
                          {isSelected && !isSent && (
                            <div className="absolute top-1 right-1 bg-emerald-500 rounded-full p-0.5 text-white">
                              <Icon name="check" className="w-3 h-3" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Selected Photos Preview */}
            {selectedPhotos.length > 0 && (
              <div className="flex items-center gap-2">
                {selectedPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="relative shrink-0 w-12 h-12 rounded-lg overflow-hidden border-2 border-emerald-500"
                  >
                    <img
                      src={photo.image_url}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() =>
                        setSelectedPhotos((prev) =>
                          prev.filter((p) => p.id !== photo.id),
                        )
                      }
                      aria-label="Remove photo"
                      className="absolute top-0 right-0 bg-red-500 text-white rounded-bl-md p-0.5"
                    >
                      <Icon name="x" className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                <p className="text-xs text-gray-600 flex-1">
                  Photo attached ({selectedPhotos.length})
                </p>
                <button
                  onClick={() => setSelectedPhotos([])}
                  className="text-xs font-medium text-red-600 hover:text-red-700"
                >
                  Clear
                </button>
              </div>
            )}

            <textarea
              value={reply}
              onChange={(e) => {
                const text = e.target.value.slice(0, 800);
                setReply(text);
                handleMessageChange(text);
              }}
              placeholder={`Write your reply as ${fictional?.display_name || "the profile"}...`}
              aria-label="Reply"
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-[15px] leading-relaxed text-gray-900 placeholder-gray-400 outline-none focus:bg-white focus:border-primary/40 focus:ring-4 focus:ring-primary/10 resize-none transition"
              rows={3}
            />

            <div className="flex items-center gap-2">
              {/* Emoji Button with Picker */}
              <div className="relative" ref={emojiPickerRef}>
                <button
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className={iconButton}
                  type="button"
                  aria-label="Insert emoji"
                  aria-expanded={showEmojiPicker}
                >
                  <Icon name="smile" className="w-5 h-5" />
                </button>

                {showEmojiPicker && (
                  <div className="absolute bottom-full mb-2 left-0 bg-white rounded-xl shadow-xl border border-gray-200 p-2 w-72 z-40">
                    <div className="grid grid-cols-7 gap-1 max-h-64 overflow-y-auto">
                      {EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleEmojiSelect(emoji)}
                          className="text-xl hover:bg-gray-100 rounded-md p-1 transition-colors"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowPhotoTray(!showPhotoTray)}
                aria-expanded={showPhotoTray}
                className={`${iconButton} ${showPhotoTray ? "border-primary/40 text-primary bg-primary-50" : ""}`}
              >
                <Icon name="photo" className="w-5 h-5" />
                <span className="hidden sm:inline">Photos</span>
                <span className="text-xs tabular-nums text-gray-400">
                  {loadingPhotos ? "…" : availablePhotoCount}
                </span>
              </button>

              <div className="flex-1 min-w-0 text-right sm:text-left">
                <p
                  className={`text-xs font-medium truncate ${counterClass}`}
                  aria-live="polite"
                >
                  {counterText}
                </p>
                <p className="text-[11px] text-gray-400 font-mono tabular-nums">
                  {reply.length}/800
                </p>
              </div>

              <button
                onClick={handleSendReply}
                disabled={!canSend}
                className={`h-11 px-5 rounded-xl text-sm font-semibold flex items-center gap-2 shrink-0 transition ${
                  canSend
                    ? "bg-brand-gradient text-white shadow-md hover:shadow-lg"
                    : "bg-gray-200 text-gray-400 cursor-not-allowed"
                }`}
              >
                {isSending ? (
                  <Spinner className="w-4 h-4" />
                ) : (
                  <Icon name="send" className="w-4 h-4 rotate-90" />
                )}
                {isSending ? "Sending..." : "Send"}
              </button>
            </div>
          </div>
        </section>

        {/* ===== RIGHT: Profile being played ===== */}
        <aside
          className={`${panelVisibility("profile")} flex-col flex-1 min-h-0 overflow-y-auto bg-white lg:rounded-xl lg:border lg:border-gray-200`}
          aria-label="Profile you are playing"
        >
          <div className="p-4 border-b border-gray-100 bg-primary-50/60 lg:rounded-t-xl">
            <p className="text-[10px] uppercase tracking-[0.15em] text-primary font-semibold mb-2">
              You are playing
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveImage(fictional?.image_url)}
                className="shrink-0 rounded-xl"
                aria-label="Enlarge profile photo"
              >
                <img
                  src={fictional?.image_url || PROFILE_PLACEHOLDER}
                  alt={fictional?.display_name}
                  className="w-16 h-16 rounded-xl object-cover bg-primary-100 border-2 border-white shadow-sm"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.onerror = null; // prevent infinite loop
                    e.currentTarget.src = PROFILE_PLACEHOLDER;
                  }}
                />
              </button>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-gray-900 truncate">
                  {fictional?.display_name}
                  {fictional?.age ? (
                    <span className="font-normal text-gray-500">
                      , {fictional.age}
                    </span>
                  ) : null}
                </h2>
                <p className="text-xs text-gray-600 truncate">
                  Name: {fictional?.name || "N/A"}
                </p>
                <p className="text-xs text-gray-500 flex items-center gap-1 truncate">
                  <Icon name="pin" className="w-3.5 h-3.5 shrink-0" />
                  {fictional?.city || "Unknown"}, {fictional?.state || ""}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-5">
            <section>
              <SectionTitle>About profile</SectionTitle>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                {showFullFictionalBio
                  ? fictionalBio
                  : truncateText(fictionalBio, 100)}
              </p>
              {fictionalBioIsLong && (
                <button
                  onClick={() => setShowFullFictionalBio(!showFullFictionalBio)}
                  className="text-xs font-medium text-primary mt-1 hover:underline"
                >
                  {showFullFictionalBio ? "Show less" : "Show more"}
                </button>
              )}
            </section>

            <section>
              <SectionTitle>Details</SectionTitle>
              <DetailList
                rows={[
                  ["Relationship", fictional?.relationship || "Not specified"],
                  ["Age", fictional?.age || "Not specified"],
                  ["Body type", fictional?.body_type || "Not specified"],
                  [
                    "Height",
                    fictional?.height
                      ? `${fictional.height} cm`
                      : "Not specified",
                  ],
                  ["Eye colour", fictional?.eye_color || "Not specified"],
                  ["Hair colour", fictional?.hair_color || "Not specified"],
                ]}
              />
            </section>

            {fictionalInterests.length > 0 && (
              <section>
                <SectionTitle>Preferences</SectionTitle>
                <Chips items={fictionalInterests.slice(0, 8)} />
              </section>
            )}

            <section>
              <SectionTitle>Private photos</SectionTitle>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 border border-gray-100 px-3 py-2">
                <p className="text-xs text-gray-600">
                  {loadingPhotos
                    ? "Loading..."
                    : `${availablePhotoCount} available · ${privatePhotos.length - availablePhotoCount} sent`}
                </p>
                <button
                  type="button"
                  onClick={openPhotoPicker}
                  className="text-xs font-semibold text-primary hover:text-primary-700 flex items-center gap-1"
                >
                  <Icon name="photo" className="w-3.5 h-3.5" />
                  Choose
                </button>
              </div>
            </section>

            <section>
              <SectionTitle
                action={
                  <button
                    onClick={() => {
                      setNoteType("fictional");
                      setShowFictionalNoteModal(true);
                    }}
                    className="text-xs font-semibold text-primary hover:text-primary-700 flex items-center gap-1"
                  >
                    <Icon name="note" className="w-3.5 h-3.5" />
                    Add note
                  </button>
                }
              >
                Profile notes
              </SectionTitle>
              <div className="rounded-lg bg-gray-50 border border-gray-100 px-3">
                <LogbookList
                  logbook={fictionalLogbook}
                  fields={FICTIONAL_LOG_FIELDS}
                  formatTime={formatLogbookTime}
                />
              </div>
            </section>
          </div>
        </aside>
      </div>

      {/* ---------- Note modals (member / profile) ---------- */}
      {(showUserNoteModal || showFictionalNoteModal) && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="note-modal-title"
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl animate-slide-up"
          >
            <p className="text-[11px] uppercase tracking-[0.15em] text-primary font-semibold">
              {showUserNoteModal ? "Member notes" : "Profile notes"}
            </p>
            <h3
              id="note-modal-title"
              className="text-lg font-semibold text-gray-900 mb-4"
            >
              {showUserNoteModal
                ? `Add information about ${user?.display_name || "the member"}`
                : `Add information about ${fictional?.display_name || "the profile"}`}
            </h3>
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-gray-600">
                  Category
                </span>
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value)}
                  className="mt-1 w-full h-11 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
                >
                  <option value="">Select category</option>
                  {(showUserNoteModal
                    ? userNoteCategories
                    : fictionalNoteCategories
                  ).map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-gray-600">
                  Information
                </span>
                <textarea
                  value={noteValue}
                  onChange={(e) => setNoteValue(e.target.value)}
                  placeholder="Enter information..."
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-primary/40 focus:ring-4 focus:ring-primary/10 resize-none"
                  rows={4}
                />
              </label>
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() =>
                    showUserNoteModal
                      ? setShowUserNoteModal(false)
                      : setShowFictionalNoteModal(false)
                  }
                  className="flex-1 h-11 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={
                    showUserNoteModal
                      ? handleSaveUserNote
                      : handleSaveFictionalNote
                  }
                  disabled={!noteCategory}
                  className="flex-1 h-11 rounded-xl bg-brand-gradient text-white text-sm font-semibold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Report member modal ---------- */}
      {reportTarget && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl animate-slide-up"
          >
            <p className="text-[11px] uppercase tracking-[0.15em] text-red-600 font-semibold">
              {reportTarget.kind === "message"
                ? "Report operator message"
                : "Report member"}
            </p>
            <h3
              id="report-modal-title"
              className="text-lg font-semibold text-gray-900 mb-1"
            >
              {reportTarget.kind === "message"
                ? "Report this message"
                : `Report ${user?.display_name || "this member"}`}
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Managers will review it on the Security Alerts page.
            </p>
            {reportTarget.kind === "message" && (
              <div className="mb-4 rounded-xl bg-gray-50 border border-gray-200 px-3 py-2 text-sm text-gray-700 break-words max-h-28 overflow-y-auto">
                {reportTarget.message.content ||
                  (reportTarget.message.image_url ? "[Photo]" : "")}
              </div>
            )}

            {reportStatus === "sent" ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                  <Icon name="check" className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>Report sent. Thank you.</span>
                </div>
                <button
                  onClick={closeReportModal}
                  className="w-full h-11 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-gray-600">
                    What happened?
                  </span>
                  <textarea
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder={
                      reportTarget.kind === "message"
                        ? "e.g. shared contact details, rude to the member, broke the rules..."
                        : "e.g. abusive messages, asking for contact details, underage..."
                    }
                    maxLength={1000}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-red-300 focus:ring-4 focus:ring-red-100 resize-none"
                    rows={4}
                  />
                </label>

                {reportStatus && reportStatus !== "sending" && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                  >
                    <Icon name="alert" className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{reportStatus}</span>
                  </div>
                )}

                <div className="flex gap-3 pt-1">
                  <button
                    onClick={closeReportModal}
                    className="flex-1 h-11 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleReportUser}
                    disabled={
                      reportReason.trim().length < 5 ||
                      reportStatus === "sending"
                    }
                    className="flex-1 h-11 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {reportStatus === "sending" ? (
                      <>
                        <Spinner className="h-4 w-4" />
                        Sending...
                      </>
                    ) : (
                      "Send report"
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeImage && (
        <div
          className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4"
          onClick={() => setActiveImage(null)}
        >
          <button
            type="button"
            aria-label="Close image"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
          <img
            src={activeImage}
            alt="preview"
            className="max-w-[90vw] max-h-[90vh] rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
