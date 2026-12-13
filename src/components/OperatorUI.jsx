// Shared look for the operator screens: icons, header, spinner.
// Purely presentational: no data fetching or state here.

const ICON_PATHS = {
  chat: "M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  clock: "M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z",
  logout:
    "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  lock: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z",
  send: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
  smile:
    "M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  photo:
    "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
  check: "M5 13l4 4L19 7",
  flag: "M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z",
  x: "M6 18L18 6M6 6l12 12",
  pause: "M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z",
  arrowLeft: "M10 19l-7-7m0 0l7-7m-7 7h18",
  arrowRight: "M13 7l5 5m0 0l-5 5m5-5H6",
  note: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  alert:
    "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
  pin: "M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z",
  coin: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  inbox:
    "M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4",
  chart:
    "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  refresh:
    "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  mail: "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
  chevronDown: "M19 9l-7 7-7-7",
  chevronRight: "M9 5l7 7-7 7",
  plus: "M12 4v16m8-8H4",
  upload:
    "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12",
  trash:
    "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
  eye: "M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
  sparkles:
    "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z",
  heart:
    "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
  home: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
};

export function Icon({ name, className = "w-4 h-4", strokeWidth = 2 }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        d={ICON_PATHS[name]}
      />
    </svg>
  );
}

export function Spinner({ className = "w-5 h-5" }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export function FullPageSpinner({ label }) {
  return (
    <div className="min-h-screen bg-[#f7f3f5] flex flex-col items-center justify-center gap-3 text-primary">
      <Spinner className="w-10 h-10" />
      {label && <p className="text-sm text-gray-500">{label}</p>}
    </div>
  );
}

// `onLight` switches to dark text for light backgrounds (e.g. the login page)
export function Brand({ compact = false, onLight = false }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold shrink-0"
        style={{
          backgroundImage: "linear-gradient(135deg, #7d3f61, #d4a574)",
        }}
      >
        O
      </div>
      {!compact && (
        <div className="leading-tight min-w-0">
          <p
            className={`font-serif text-base font-semibold truncate ${
              onLight ? "text-gray-900" : "text-white"
            }`}
          >
            Operator Portal
          </p>
          <p
            className={`text-[10px] uppercase tracking-[0.2em] font-semibold ${
              onLight ? "text-[#8b4b6b]" : "text-[#f2d0a9]"
            }`}
          >
            Workspace
          </p>
        </div>
      )}
    </div>
  );
}

const TYPE_LABELS = {
  regular: "Regular",
  stopped: "Stopped",
  poke: "Poke",
  outreach: "Outreach",
  creator: "Creator",
};

export function OperatorBadge({ operator }) {
  const type = operator?.operator_type || "regular";
  return (
    <div className="flex items-center gap-2 min-w-0">
      <div className="w-8 h-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-[#f2d0a9] shrink-0">
        <Icon name="user" className="w-4 h-4" />
      </div>
      <div className="leading-tight min-w-0">
        <p className="text-sm font-semibold text-white truncate">
          {operator?.username || "Operator"}
        </p>
        <p className="text-[11px] text-white/60">
          {TYPE_LABELS[type] || type} operator
        </p>
      </div>
    </div>
  );
}

// Dark plum top bar. `children` goes in the middle (status), `actions` on the right.
export function AppHeader({ operator, onLogout, actions, children }) {
  return (
    <header className="bg-ink text-white border-b border-white/10 shrink-0 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-4">
        <Brand />
        <div className="hidden sm:block h-8 w-px bg-white/10" />
        <div className="hidden sm:block">
          <OperatorBadge operator={operator} />
        </div>
        <div className="flex-1 min-w-0 flex justify-center">{children}</div>
        <div className="flex items-center gap-2 shrink-0">
          {actions}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-3 rounded-lg border border-white/15 bg-white/5 text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white transition flex items-center gap-2"
            >
              <Icon name="logout" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

// Calm notice shown when a supervisor has paused new work for this operator.
// `message` is the supervisor's text from the API; `note` is an optional
// extra line (e.g. "Checking again automatically").
export function QueuePausedBanner({ message, note, className = "" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left flex items-start gap-3 ${className}`}
    >
      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
        <Icon name="pause" className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#5a2d45]">
          Queue paused by a supervisor
        </p>
        {message && (
          <p className="text-sm text-amber-900/80 mt-0.5 break-words">
            {message}
          </p>
        )}
        {note && <p className="text-xs text-amber-800/70 mt-1">{note}</p>}
      </div>
    </div>
  );
}
