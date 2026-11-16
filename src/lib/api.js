// Authenticated calls to operator-api.
// The login response (stored as localStorage "operator") includes a signed,
// expiring token. Every request sends it as a Bearer token; the server takes
// the operator's identity from the token, not from request bodies.

export const API_BASE = "https://operator-api-production-de23.up.railway.app";

export function getOperatorToken() {
  try {
    return JSON.parse(localStorage.getItem("operator") || "null")?.token || null;
  } catch {
    return null;
  }
}

// Explicit logout: tell the API to free this device's hold on any
// conversation (so another device can reply), then clear the session.
export function signOutOperator() {
  const token = getOperatorToken();
  const deviceId = localStorage.getItem("operator_device_id");
  if (token && deviceId) {
    fetch(`${API_BASE}/operator/release-device`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ device_id: deviceId }),
    }).catch(() => {});
  }
  localStorage.removeItem("operator");
}

let loggingOut = false;

export function logoutOperator() {
  localStorage.removeItem("operator");
  if (!loggingOut && !window.location.pathname.startsWith("/login")) {
    loggingOut = true;
    window.location.assign("/login");
  }
}

export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getOperatorToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(url, { ...options, headers });

  // Missing, expired or revoked session (or deactivated account)
  if (res.status === 401) logoutOperator();

  return res;
}
