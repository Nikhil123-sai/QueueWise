// JWT credentials belong to the current browser tab, not the whole origin.
const ACCESS = 'qw_access_token';
const REFRESH = 'qw_refresh_token';
export function getAccessToken(): string | null { return sessionStorage.getItem(ACCESS); }
export function getRefreshToken(): string | null { return sessionStorage.getItem(REFRESH); }
export function saveTokens(access: string, refresh?: string): void {
  sessionStorage.setItem(ACCESS, access);
  if (refresh) sessionStorage.setItem(REFRESH, refresh);
}
export function clearTokens(): void {
  sessionStorage.removeItem(ACCESS);
  sessionStorage.removeItem(REFRESH);
}
