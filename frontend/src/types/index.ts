export type BookingStatus =
  | 'booked'
  | 'checked_in'
  | 'serving'
  | 'served'
  | 'cancelled'
  | 'no_show';

export type ServiceCategory =
  | 'Certificates'
  | 'Licences'
  | 'Property & Tax'
  | 'Health Services'
  | 'Pension Services';

export type ServiceMode = 'In-Person' | 'Online' | 'Hybrid';

export interface UserProfile {
  is_superuser?: boolean;
  branch?: string;
  staff_request?: string;
  id: number;
  username: string;
  email: string;
  is_staff_member: boolean;
  counter_name: string | null;
  department: string | null;
}

export interface Department {
  id: number;
  name: string;
  description?: string;
}

export interface ServiceItem {
  id: number;
  name: string;
  description: string;
  department: string;
  department_id?: number;
  category: ServiceCategory | string;
  fee: number;
  fee_raw: string;
  rating: number;
  duration_minutes: number;
  capacity_per_slot: number;
  service_mode: ServiceMode | string;
  is_priority: boolean;
  image: string;
  counter_name?: string | null;
  is_active?: boolean;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AvailabilitySlot {
  expired?: boolean;
  time_slot: string;
  remaining_seats: number;
  capacity: number;
  booked_count: number;
  is_available: boolean;
}

export interface Booking {
  approval?: string;
  reason?: string;
  id: number;
  token_number: string;
  service: number;
  service_name: string;
  department_name: string;
  appointment_date: string;
  time_slot: string;
  fee_charged: string;
  status: BookingStatus;
  can_cancel: boolean;
  visitor_name: string;
  visitor_phone: string;
  notes: string;
  created_at: string;
}

export interface LiveQueueDetails extends Booking {
  queue_position: number | null;
  people_ahead: number;
  now_serving_token: string | null;
  estimated_wait_minutes: number;
  last_updated: string;
  counter_name?: string | null;
}

export interface StaffQueueItem {
  approval?: string;
  reason?: string;
  id: number;
  token_number: string;
  visitor_name: string;
  visitor_phone?: string;
  service_name: string;
  appointment_time: string;
  status: BookingStatus;
  next_status: BookingStatus | null;
  allowed_actions?: BookingStatus[];
  notes?: string;
}

export interface DashboardKPIs {
  total_bookings: number;
  today_bookings: number;
  waiting_count: number;
  serving_count: number;
  served_count: number;
  total_revenue: string;
  avg_wait_minutes: number;
}

export interface WeeklyTrendPoint {
  date: string;
  label: string;
  booked: number;
  served: number;
}

export interface StatusBreakdownItem {
  status: BookingStatus;
  count: number;
}

export interface BusiestSlotItem {
  time_slot: string;
  count: number;
}

export interface BusiestServiceItem {
  service_id: number;
  service_name: string;
  count: number;
  revenue: string;
}

export interface StaffDashboardData {
  counter_name: string;
  department: string;
  kpis: DashboardKPIs;
  weekly_trend: WeeklyTrendPoint[];
  status_breakdown: StatusBreakdownItem[];
  busiest_slots: BusiestSlotItem[];
  busiest_services: BusiestServiceItem[];
}
