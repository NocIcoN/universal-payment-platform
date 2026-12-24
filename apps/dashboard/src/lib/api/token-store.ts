/**
 * The access token lives only in this module's memory. It is deliberately not
 * written to localStorage, sessionStorage, IndexedDB, cookies, or React state
 * that could be serialised: a page reload discards it and the session is
 * restored through the HttpOnly refresh cookie instead.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}
