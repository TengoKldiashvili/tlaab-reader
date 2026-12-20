export type StudioAuthState = 'none' | 'authenticated';

export type StudioNavigationDecision =
  | { type: 'next' }
  | { type: 'redirect'; destination: string };

const LOGIN_PATH = '/studio/login';
const STUDIO_PATH = '/studio';
const RESET_PATH = '/studio/auth/reset';

export function decideStudioNavigation(
  pathname: string,
  state: StudioAuthState,
  method = 'GET'
): StudioNavigationDecision {
  if (method !== 'GET' && method !== 'HEAD') return { type: 'next' };
  if (pathname === RESET_PATH) return { type: 'next' };

  if (state === 'none') {
    return pathname === LOGIN_PATH
      ? { type: 'next' }
      : { type: 'redirect', destination: LOGIN_PATH };
  }

  if (pathname === LOGIN_PATH) {
    return { type: 'redirect', destination: STUDIO_PATH };
  }

  return { type: 'next' };
}

export function performStudioRedirect(
  destination: string,
  redirectImplementation: (path: string) => never
): never {
  return redirectImplementation(destination);
}

