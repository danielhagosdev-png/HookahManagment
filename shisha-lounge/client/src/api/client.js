// Thin fetch wrapper. Reads the JWT from a getter so the AuthContext owns
// token state (no globals, no localStorage soup).

let tokenGetter = () => null;
let onAuthError = () => {};

export function configureApi({ getToken, onUnauthorized }) {
  if (getToken) tokenGetter = getToken;
  if (onUnauthorized) onAuthError = onUnauthorized;
}

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenGetter();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    onAuthError();
    const data = await safeJson(res);
    throw new ApiError(401, data.error || 'Unauthorized', data.details);
  }

  if (!res.ok) {
    const data = await safeJson(res);
    throw new ApiError(res.status, data.message || data.error || `Request failed (${res.status})`, data.details, data.error);
  }

  if (res.status === 204) return null;
  return res.json();
}

async function safeJson(res) {
  try { return await res.json(); } catch { return {}; }
}

export class ApiError extends Error {
  constructor(status, message, details, code) {
    super(message);
    this.status  = status;
    this.details = details;
    this.code    = code || null;   // e.g. 'NOT_IN_LOUNGE'
  }
}

/**
 * Returns a user-friendly message for lounge-restriction errors.
 * Use this in catch blocks wherever localOnly-protected endpoints are called.
 */
export function loungeErrorMessage(err) {
  if (err instanceof ApiError) {
    if (err.code === 'NOT_IN_LOUNGE') {
      return 'This action is only available on the lounge WiFi. Please connect to the lounge network and try again.';
    }
    if (err.code === 'NOT_CLOCKED_IN') {
      return 'You must clock in before taking this action.';
    }
    // Return the actual server message for any other error.
    return err.message || `Request failed (${err.status})`;
  }
  if (err instanceof TypeError && err.message === 'Failed to fetch') {
    return 'Cannot connect to lounge server. Make sure you are on the lounge WiFi.';
  }
  return err.message || 'An unexpected error occurred.';
}

export const api = {
  get:    (p)        => request('GET',    p),
  post:   (p, body)  => request('POST',   p, body),
  patch:  (p, body)  => request('PATCH',  p, body),
  put:    (p, body)  => request('PUT',    p, body),
  del:    (p, body)  => request('DELETE', p, body),
  delete: (p, body)  => request('DELETE', p, body),
};
