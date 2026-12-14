// src/Pages/ProfileStudio.jsx
// Profile Studio for creator operators: build fictional profiles, submit them
// for review, fix rejected ones and see which went live.
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOutOperator } from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { AppHeader, Icon, Spinner } from "../components/OperatorUI";
import StudioEditor from "../components/StudioEditor";
import { STUDIO_CARD as CARD, formatDate, studioGet } from "../lib/studio";

const TABS = [
  { key: "new", label: "New profile", icon: "plus" },
  { key: "pending", label: "Waiting for review", icon: "clock" },
  { key: "rejected", label: "Needs changes", icon: "alert" },
  { key: "approved", label: "Approved", icon: "check" },
];

const EMPTY_TEXT = {
  pending: "Nothing is waiting for review.",
  rejected: "No profiles need changes. Nice work.",
  approved: "No approved profiles yet.",
};

const STATUS_BADGE = {
  pending: "bg-secondary-50 text-secondary-700 border-secondary-200",
  rejected: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const STATUS_LABEL = {
  pending: "Waiting for review",
  rejected: "Needs changes",
  approved: "Live",
};

function readStoredOperator() {
  try {
    return JSON.parse(localStorage.getItem("operator") || "null");
  } catch {
    return null;
  }
}

function DraftPhoto({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return (
      <div className="w-full h-full bg-primary-100 text-primary text-2xl font-semibold flex items-center justify-center">
        {(name || "?").charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      className="w-full h-full object-cover"
      onError={() => setFailedSrc(src)}
    />
  );
}

function DraftCard({ draft, onOpen }) {
  const d = draft.data || {};
  const name = draft.display_name || d.display_name || "Untitled";
  const place = [d.city, d.state, d.country].filter(Boolean).join(", ");
  const status = draft.status;

  return (
    <article className={`${CARD} overflow-hidden flex flex-col min-w-0`}>
      <div className="flex gap-4 p-4">
        <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden shrink-0 border border-gray-100">
          <DraftPhoto src={d.image_url} name={name} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-base font-semibold text-gray-900 truncate">
              {name}
              {d.age ? (
                <span className="font-normal text-gray-500">, {d.age}</span>
              ) : null}
            </p>
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${STATUS_BADGE[status] || "bg-gray-50 text-gray-600 border-gray-200"}`}
            >
              {STATUS_LABEL[status] || status}
            </span>
          </div>
          <p className="text-xs text-gray-500 flex items-center gap-1 mt-1 min-w-0">
            <Icon name="pin" className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{place || "No location"}</span>
          </p>
          {d.bio && (
            <p className="text-sm text-gray-600 mt-2 line-clamp-2 break-words">
              {d.bio}
            </p>
          )}
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-500">
            <div className="flex gap-1">
              <dt>Submitted</dt>
              <dd className="font-medium text-gray-700">
                {formatDate(draft.submitted_at || draft.updated_at)}
              </dd>
            </div>
            <div className="flex gap-1">
              <dt>Revision</dt>
              <dd className="font-medium text-gray-700">
                {draft.revision || 1}
              </dd>
            </div>
            {status !== "pending" && draft.reviewed_at && (
              <div className="flex gap-1">
                <dt>Reviewed</dt>
                <dd className="font-medium text-gray-700">
                  {formatDate(draft.reviewed_at)}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {status === "rejected" && (
        <div className="mx-4 mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 flex gap-2.5">
          <Icon name="alert" className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-900">
              Supervisor note
            </p>
            <p className="text-sm text-amber-900/90 whitespace-pre-wrap break-words mt-0.5">
              {draft.review_note || "No note was left. Check the profile and resubmit."}
            </p>
          </div>
        </div>
      )}

      <div className="mt-auto border-t border-gray-100 px-4 py-3 flex justify-end">
        {status === "rejected" ? (
          <button
            type="button"
            onClick={() => onOpen(draft)}
            className="h-9 px-4 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition flex items-center gap-2"
          >
            <Icon name="note" />
            Edit and resubmit
          </button>
        ) : status === "pending" ? (
          <button
            type="button"
            onClick={() => onOpen(draft)}
            className="h-9 px-4 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition flex items-center gap-2"
          >
            <Icon name="eye" />
            View
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpen(draft)}
            className="h-9 px-4 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 transition flex items-center gap-2"
          >
            <Icon name="eye" />
            View
          </button>
        )}
      </div>
    </article>
  );
}

export default function ProfileStudio({ verifiedCreator = false }) {
  const navigate = useNavigate();
  const [operator] = useState(readStoredOperator);
  const allowed =
    !!operator && (verifiedCreator || operator.operator_type === "creator");

  const [tab, setTab] = useState("new");
  const [drafts, setDrafts] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(null); // draft being edited/viewed
  const [newFormKey, setNewFormKey] = useState(0);
  const [toast, setToast] = useState(null);
  const dirtyRef = useRef(false);
  const toastTimer = useRef(null);

  // Only creators may use the studio
  useEffect(() => {
    if (!operator) navigate("/login", { replace: true });
    else if (!allowed) navigate("/dashboard", { replace: true });
  }, [operator, allowed, navigate]);

  // Resolves to { list } or { error }; never throws
  const loadDrafts = useCallback(
    () =>
      studioGet("/drafts", "Could not load your profiles.").then(
        (body) => {
          const list = Array.isArray(body.drafts) ? body.drafts : [];
          list.sort(
            (x, y) =>
              new Date(y.updated_at || y.submitted_at || 0) -
              new Date(x.updated_at || x.submitted_at || 0),
          );
          return { list };
        },
        (err) => ({ error: err.message }),
      ),
    [],
  );

  const applyDrafts = useCallback((result) => {
    if (result.list) {
      setDrafts(result.list);
      setLoadError("");
    } else {
      setLoadError(result.error);
      setDrafts((prev) => prev || []);
    }
  }, []);

  const fetchDrafts = useCallback(
    () => loadDrafts().then(applyDrafts),
    [loadDrafts, applyDrafts],
  );

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    loadDrafts().then((result) => {
      if (!cancelled) applyDrafts(result);
    });
    return () => {
      cancelled = true;
    };
  }, [allowed, loadDrafts, applyDrafts]);

  // Keep the list up to date without reloading: check every 20 seconds
  // while the page is in front, and straight away when it comes back.
  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      loadDrafts().then((result) => {
        if (!cancelled && result.list) applyDrafts(result);
      });
    };
    const timer = setInterval(refresh, 20000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [allowed, loadDrafts, applyDrafts]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const showToast = (message, type = "success") => {
    clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };

  const confirmLeave = () => {
    if (!dirtyRef.current) return true;
    const ok = window.confirm("Discard your unsaved changes?");
    if (ok) dirtyRef.current = false;
    return ok;
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDrafts();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    if (!confirmLeave()) return;
    try {
      signOutOperator();
      localStorage.removeItem("operator_device_id");
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Logout error:", err);
    }
    navigate("/login");
  };

  const selectTab = (key) => {
    if (key === tab && !editing) return;
    if (!confirmLeave()) return;
    setEditing(null);
    setTab(key);
    if (key === "new") setNewFormKey((k) => k + 1);
  };

  const openDraft = (draft) => {
    dirtyRef.current = false;
    setEditing(draft);
    window.scrollTo({ top: 0 });
  };

  const closeEditor = () => {
    if (!confirmLeave()) return;
    setEditing(null);
  };

  const handleSaved = (saved, wasEdit) => {
    dirtyRef.current = false;
    if (saved?.id) {
      setDrafts((prev) => [
        saved,
        ...(prev || []).filter((d) => d.id !== saved.id),
      ]);
    }
    setEditing(null);
    setTab(
      TABS.some((t) => t.key === saved?.status) ? saved.status : "pending",
    );
    setNewFormKey((k) => k + 1);
    window.scrollTo({ top: 0 });
    showToast(
      wasEdit
        ? "Profile resubmitted for review."
        : "Profile submitted for review.",
    );
    fetchDrafts();
  };

  if (!allowed) return null;

  const counts = { pending: 0, rejected: 0, approved: 0 };
  for (const d of drafts || []) {
    if (counts[d.status] !== undefined) counts[d.status] += 1;
  }
  const listed = (drafts || []).filter((d) => d.status === tab);
  // A profile opened while waiting for review switches to its newest state
  // if it is reviewed meanwhile (the note and edit form after a send-back).
  const shown =
    editing?.status === "pending"
      ? (drafts || []).find((d) => d.id === editing.id) || editing
      : editing;

  return (
    <div className="min-h-screen bg-[#f7f3f5] overflow-x-hidden">
      <AppHeader
        operator={operator}
        onLogout={handleLogout}
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh"
            className="h-9 w-9 rounded-lg border border-white/15 bg-white/5 text-white/85 hover:bg-white/10 hover:text-white transition flex items-center justify-center disabled:opacity-60"
          >
            {refreshing ? <Spinner className="w-4 h-4" /> : <Icon name="refresh" />}
          </button>
        }
      >
        <span className="hidden md:inline-flex items-center gap-2 rounded-full bg-white/5 border border-white/15 px-3 py-1 text-xs font-semibold text-white/85">
          <Icon name="sparkles" className="w-3.5 h-3.5 text-[#f2d0a9]" />
          Profile studio
        </span>
      </AppHeader>

      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-slide-up px-4 w-full max-w-md">
          <div
            role="status"
            className={`px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2 text-sm font-medium ${
              toast.type === "error"
                ? "bg-red-50 border-red-200 text-red-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-700"
            }`}
          >
            <Icon
              name={toast.type === "error" ? "alert" : "check"}
              className="w-4 h-4 shrink-0"
            />
            <p>{toast.message}</p>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Tabs */}
        <nav
          aria-label="Profile studio sections"
          className={`${CARD} p-1.5 grid grid-cols-2 md:grid-cols-4 gap-1.5`}
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            const count = counts[t.key];
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => selectTab(t.key)}
                aria-current={active ? "page" : undefined}
                className={`h-11 px-3 rounded-xl text-sm font-medium transition flex items-center justify-center gap-2 min-w-0 ${
                  active
                    ? "bg-primary text-white shadow-sm"
                    : "text-gray-600 hover:bg-primary-50 hover:text-primary"
                }`}
              >
                <Icon name={t.icon} className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.label}</span>
                {count !== undefined && (
                  <span
                    className={`min-w-[1.5rem] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0 ${
                      active
                        ? "bg-white/20 text-white"
                        : t.key === "rejected" && count > 0
                          ? "bg-amber-100 text-amber-800"
                          : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {drafts ? count : "-"}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {shown ? (
          <StudioEditor
            key={`${shown.id}-${shown.status}`}
            draft={shown}
            readOnly={shown.status !== "rejected"}
            onCancel={closeEditor}
            onSaved={handleSaved}
            onDirtyChange={(dirty) => {
              dirtyRef.current = dirty;
            }}
          />
        ) : tab === "new" ? (
          <StudioEditor
            key={`new-${newFormKey}`}
            draft={null}
            readOnly={false}
            onSaved={handleSaved}
            onDirtyChange={(dirty) => {
              dirtyRef.current = dirty;
            }}
          />
        ) : (
          <section className="space-y-4">
            {loadError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
                <Icon name="alert" className="w-4 h-4 shrink-0" />
                <span className="flex-1 min-w-0">{loadError}</span>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="text-sm font-semibold underline shrink-0"
                >
                  Try again
                </button>
              </div>
            )}

            {drafts === null ? (
              <div className={`${CARD} p-10 flex flex-col items-center gap-3 text-primary`}>
                <Spinner className="w-8 h-8" />
                <p className="text-sm text-gray-500">Loading your profiles...</p>
              </div>
            ) : listed.length === 0 ? (
              <div className={`${CARD} p-10 text-center`}>
                <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary flex items-center justify-center mx-auto">
                  <Icon name="inbox" className="w-6 h-6" />
                </div>
                <p className="mt-3 text-sm font-medium text-gray-700">
                  {EMPTY_TEXT[tab]}
                </p>
                <button
                  type="button"
                  onClick={() => selectTab("new")}
                  className="mt-4 h-10 px-4 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-600 transition inline-flex items-center gap-2"
                >
                  <Icon name="plus" />
                  Create a profile
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {listed.map((draft) => (
                  <DraftCard key={draft.id} draft={draft} onOpen={openDraft} />
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
