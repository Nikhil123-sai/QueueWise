import test from 'node:test';
import assert from 'node:assert/strict';
import { getLocalDateString, addLocalDays, isPastLocalDate } from './date';
import { formatINR, formatDuration, normalizeService, resolveServicesReturnPath, toNumber } from './format';
import { evaluatePasswordStrength, validatePhone, normalizeSlotStatus, validateServiceRating } from './validation';
import { getStatusMeta, ALL_BOOKING_STATUSES, getQueueStageProgress } from './status';
import { getVisibleNavItems, isAuthRoute, shouldShowFooter } from './routes';

test('getLocalDateString uses local calendar components', () => {
  const dt = new Date(2026, 11, 6, 23, 55, 0); // Dec 6, 2026 23:55 local
  assert.equal(getLocalDateString(dt), '2026-12-06');
  assert.equal(addLocalDays('2026-12-06', 1), '2026-12-07');
  assert.equal(addLocalDays('2026-12-06', -1), '2026-12-05');
  assert.equal(isPastLocalDate('2026-12-05', '2026-12-06'), true);
  assert.equal(isPastLocalDate('2026-12-06', '2026-12-06'), false);
});

test('normalizeService respects imageUrl for public and image_url for staff', () => {
  const pub = normalizeService(
    {
      id: 1,
      name: 'Birth Certificate',
      fee: '150.00',
      rating: '4.8',
      imageUrl: '',
      department: 'Civil Registration',
      category: 'Certificates',
      duration_minutes: 20,
      capacity_per_slot: 5,
      service_mode: 'In-Person',
      is_priority: false,
    },
    'public'
  );
  assert.equal(pub.fee, 150);
  assert.equal(pub.rating, 4.8);
  assert.equal(pub.image, '');

  const staff = normalizeService(
    {
      id: 2,
      name: 'Passport Verification',
      fee: '500.00',
      rating: '4.9',
      image_url: 'https://example.invalid/pass.png',
      department: { id: 1, name: 'Civil Registration' },
      category: 'Certificates',
    },
    'staff'
  );
  assert.equal(staff.department, 'Civil Registration');
  assert.equal(staff.image, 'https://example.invalid/pass.png');
});

test('numeric & INR formatting handles decimal strings', () => {
  assert.equal(toNumber('250.50'), 250.5);
  assert.equal(formatINR('150.00'), '₹150');
  assert.equal(formatDuration(75), '1h 15m');
});

test('validation and slot status logic', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('Secret@123').score, 4);
  assert.equal(validatePhone('9876543210'), true);
  assert.equal(validatePhone('123'), false);
  assert.equal(normalizeSlotStatus(0, 6), 'full');
  assert.equal(normalizeSlotStatus(2, 6), 'limited');
  assert.equal(normalizeSlotStatus(5, 6), 'available');
  assert.equal(validateServiceRating('4.8'), true);
  assert.equal(validateServiceRating('1.0'), true);
  assert.equal(validateServiceRating('5.0'), true);
  assert.equal(validateServiceRating('0.5'), false);
  assert.equal(validateServiceRating('5.5'), false);
  assert.equal(validateServiceRating('abc'), false);
});

test('status design system covers all 6 statuses and queue stage progress', () => {
  assert.equal(ALL_BOOKING_STATUSES.length, 6);
  assert.equal(getStatusMeta('checked_in').label, 'Checked In');
  assert.equal(getStatusMeta('no_show').label, 'No Show');

  assert.equal(getQueueStageProgress('booked').activeIndex, 0);
  assert.equal(getQueueStageProgress('checked_in').activeIndex, 1);
  assert.equal(getQueueStageProgress('serving').activeIndex, 2);
  assert.equal(getQueueStageProgress('served').progressRatio, 1);
  assert.equal(getQueueStageProgress('cancelled').isHalted, true);
});

test('resolveServicesReturnPath restores query parameters across navigation', () => {
  assert.equal(resolveServicesReturnPath('?category=Licences&page=2', ''), '/services?category=Licences&page=2');
  assert.equal(resolveServicesReturnPath('', 'search=birth&ordering=-fee'), '/services?search=birth&ordering=-fee');
  assert.equal(resolveServicesReturnPath('', ''), '/services');
});

test('auth routes hide Home/Services nav items and footer', () => {
  assert.equal(isAuthRoute('/login'), true);
  assert.equal(isAuthRoute('/register'), true);
  assert.equal(isAuthRoute('/login/'), true);
  assert.equal(isAuthRoute('/services'), false);

  assert.deepEqual(
    getVisibleNavItems({ pathname: '/login', isAuthenticated: false, isStaffMember: false }),
    []
  );
  assert.deepEqual(
    getVisibleNavItems({ pathname: '/register', isAuthenticated: true, isStaffMember: true }),
    []
  );

  const serviceNav = getVisibleNavItems({
    pathname: '/services',
    isAuthenticated: true,
    isStaffMember: true,
  });
  assert.deepEqual(
    serviceNav.map((n) => n.label),
    ['Home', 'Services', 'My Bookings', 'Counter Dashboard']
  );

  assert.equal(shouldShowFooter('/login'), false);
  assert.equal(shouldShowFooter('/register'), false);
  assert.equal(shouldShowFooter('/counter/queue'), false);
  assert.equal(shouldShowFooter('/services'), true);
});



import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from './tabSession';
test('independent tab storage retains separate credentials and logout', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const tab = () => {
    const values = new Map<string, string>();
    return { getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key) };
  };
  const a = tab(), b = tab();
  const select = (storage: ReturnType<typeof tab>) => Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage });
  try {
    select(a); saveTokens('citizen-access', 'citizen-refresh');
    select(b); assert.equal(getAccessToken(), null); saveTokens('staff-access', 'staff-refresh');
    select(a); assert.equal(getAccessToken(), 'citizen-access');
    saveTokens('citizen-renewed'); assert.equal(getRefreshToken(), 'citizen-refresh');
    clearTokens(); assert.equal(getAccessToken(), null); assert.equal(getRefreshToken(), null);
    select(b); assert.equal(getAccessToken(), 'staff-access'); assert.equal(getRefreshToken(), 'staff-refresh');
  } finally {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
