import { reddit } from '@devvit/web/server';

export interface ResolvedRunner {
  username: string;
  isGuest: boolean;
}

const GUEST_PREFIX = 'Guest_';
const GUEST_BODY_REGEX = /^[A-Za-z0-9_-]{3,24}$/;

function sanitizeGuestId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withoutPrefix = /^guest_/i.test(trimmed)
    ? trimmed.slice(6)
    : trimmed;
  const cleanedBody = withoutPrefix
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 24);

  if (!GUEST_BODY_REGEX.test(cleanedBody)) return null;
  return `${GUEST_PREFIX}${cleanedBody}`;
}

export async function resolveRunnerIdentity(
  headerGuestId?: string | string[] | null
): Promise<ResolvedRunner> {
  try {
    const currentUser = await reddit.getCurrentUsername();
    if (currentUser && currentUser.trim().length > 0) {
      return {
        username: currentUser.trim(),
        isGuest: false,
      };
    }
  } catch {
    // Unsigned or non-authenticated request context; fall back to guest ID
  }

  const singleHeader = Array.isArray(headerGuestId)
    ? headerGuestId[0]
    : headerGuestId;
  const sanitized = sanitizeGuestId(singleHeader);

  if (sanitized) {
    return {
      username: sanitized,
      isGuest: true,
    };
  }

  // Deterministic fallback when no valid header is provided so repeat calls
  // without a header don't jump across random guest identities.
  return {
    username: 'Guest_0000',
    isGuest: true,
  };
}