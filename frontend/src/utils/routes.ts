export interface NavLinkItem {
  label: string;
  to: string;
  matchPath: string | null;
}

export function isAuthRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/login' || normalized === '/register';
}

export function shouldShowFooter(pathname: string): boolean {
  if (isAuthRoute(pathname)) return false;
  if (pathname.startsWith('/counter')) return false;
  return true;
}

export function getVisibleNavItems({
  pathname,
  isAuthenticated,
  isStaffMember,
}: {
  pathname: string;
  isAuthenticated: boolean;
  isStaffMember: boolean;
}): NavLinkItem[] {
  if (isAuthRoute(pathname)) {
    return [];
  }

  const items: NavLinkItem[] = [
    { label: 'Home', to: '/services#hero', matchPath: null },
    { label: 'Services', to: '/services', matchPath: '/services' },
  ];

  if (isAuthenticated) {
    items.push({ label: 'My Bookings', to: '/bookings', matchPath: '/bookings' });
  }

  if (isStaffMember) {
    items.push({ label: 'Counter Dashboard', to: '/counter', matchPath: '/counter' });
  }

  return items;
}
