import { headers } from 'next/headers';

/**
 * Shared same-origin verification and Fetch Metadata protection.
 * Rejects requests that fail same-origin or same-site constraints.
 */
export async function verifySameOrigin() {
  const headersList = await headers();
  const origin = headersList.get('origin');
  const host = headersList.get('host');
  const referer = headersList.get('referer');
  const secFetchSite = headersList.get('sec-fetch-site');

  // 1. Same-Origin Check
  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== host) {
        throw new Error('CSRF Error: Same-origin validation failed (Origin mismatch)');
      }
    } catch {
      throw new Error('CSRF Error: Same-origin validation failed (Invalid Origin)');
    }
  } else if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (refererUrl.host !== host) {
        throw new Error('CSRF Error: Same-origin validation failed (Referer mismatch)');
      }
    } catch {
      throw new Error('CSRF Error: Same-origin validation failed (Invalid Referer)');
    }
  }

  // 2. Fetch Metadata Check (Sec-Fetch-Site)
  // Rejects requests if they originate from cross-site origins
  if (secFetchSite === 'cross-site') {
    throw new Error('CSRF Error: Fetch Metadata validation failed (Cross-Site origin blocked)');
  }
}
