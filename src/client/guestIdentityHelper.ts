const GUEST_STORAGE_KEY = 'relay_route_guest_id';
const GUEST_REGEX = /^Guest_[A-Za-z0-9_-]{3,16}$/;
let memoryGuestId: string | null = null;

function isValidGuestId(value: string | null | undefined): value is string {
  return typeof value === 'string' && GUEST_REGEX.test(value.trim());
}

function generateGuestId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `Guest_${num}`;
}

function readFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('guestId');
    if (isValidGuestId(q)) return q.trim();

    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      const hParams = new URLSearchParams(hash);
      const h = hParams.get('guestId');
      if (isValidGuestId(h)) return h.trim();
    }
  } catch {
    // ignore URL parse errors
  }
  return null;
}

function readFromCookie(): string | null {
  try {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${GUEST_STORAGE_KEY}=`));
    if (!match) return null;
    const val = decodeURIComponent(match.split('=').slice(1).join('='));
    return isValidGuestId(val) ? val.trim() : null;
  } catch {
    return null;
  }
}

function persistGuestId(id: string): void {
  memoryGuestId = id;
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, id);
  } catch {
    // ignore localStorage errors
  }
  try {
    window.sessionStorage.setItem(GUEST_STORAGE_KEY, id);
  } catch {
    // ignore sessionStorage errors
  }
  try {
    document.cookie = `${GUEST_STORAGE_KEY}=${encodeURIComponent(id)}; Path=/; Max-Age=2592000; SameSite=None; Secure`;
  } catch {
    // ignore cookie errors
  }
}

export function getOrCreateGuestId(): string {
  if (isValidGuestId(memoryGuestId)) {
    return memoryGuestId;
  }

  const fromUrl = readFromUrl();
  if (fromUrl) {
    persistGuestId(fromUrl);
    return fromUrl;
  }

  try {
    const fromLocal = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (isValidGuestId(fromLocal)) {
      persistGuestId(fromLocal.trim());
      return fromLocal.trim();
    }
  } catch {
    // ignore localStorage errors
  }

  try {
    const fromSession = window.sessionStorage.getItem(GUEST_STORAGE_KEY);
    if (isValidGuestId(fromSession)) {
      persistGuestId(fromSession.trim());
      return fromSession.trim();
    }
  } catch {
    // ignore sessionStorage errors
  }

  const fromCookie = readFromCookie();
  if (fromCookie) {
    persistGuestId(fromCookie);
    return fromCookie;
  }

  const fresh = generateGuestId();
  persistGuestId(fresh);
  return fresh;
}

export function withGuestHeaders(
  headers: HeadersInit = {},
  explicitGuestId?: string
): Headers {
  const next = new Headers(headers);
  const resolvedId = isValidGuestId(explicitGuestId)
    ? explicitGuestId.trim()
    : getOrCreateGuestId();
  if (!next.has('X-Guest-Id')) {
    next.set('X-Guest-Id', resolvedId);
  }
  return next;
}

export function formatRunnerHandle(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Guest_0000';
  if (trimmed.startsWith('u/')) return trimmed;
  if (/^Guest_/i.test(trimmed)) return trimmed;
  return `u/${trimmed}`;
}