import { reddit } from '@devvit/web/server';

export interface ResolvedRunner {
  username: string;
  isGuest: boolean;
}

function sanitizeGuestId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20);
  if (!cleaned) return null;
  return cleaned.startsWith('Guest_') ? cleaned : `Guest_${cleaned}`;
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

  const fallbackNum = Math.floor(1000 + Math.random() * 9000);
  return {
    username: `Guest_${fallbackNum}`,
    isGuest: true,
  };
}