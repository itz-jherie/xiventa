/**
 * Types from the Xiventa Backend API spec (OpenAPI 3.1, v2.0.0, https://xiventa-api.fly.dev/docs/openapi.yaml).
 * Only the component schemas the spec defines are typed exactly. Money is in kobo (int64).
 * Bodies and responses the spec leaves undefined are typed as loose records in endpoints.ts; see
 * claude/xiventa-api-integration.md for that list.
 */

export type Uuid = string;
export type IsoDate = string;
export type Side = "Island" | "Mainland";

export interface ErrorResponse {
  error: string;
  request_id?: string;
}

export interface PhoneSession {
  access_token: string;
  refresh_token: string;
  user_id: Uuid;
  phone: string;
  full_name: string;
  is_returning: boolean;
}

export interface UserProfile {
  id: Uuid;
  phone: string;
  email: string;
  full_name: string;
  avatar_url: string;
  home_area: string;
  home_side: "" | Side;
  interests: string[];
  auth_providers: string[];
  ask_when_somewhere_new: boolean;
  created_at: IsoDate;
}

export interface SavedArea {
  id: Uuid;
  label: "Home" | "Work" | "Family" | "Gym" | "Other";
  area: string;
  side: Side;
}

export type ProfileType = "Person" | "Business" | "Institution" | "Corporate" | "Government" | "Community";
export type HostTier = "Host" | "Trusted Host" | "Headliner";

export interface HostProfile {
  id: Uuid;
  owner_user_id: Uuid;
  display_name: string;
  profile_type: ProfileType;
  tier: HostTier;
  person_verified: boolean;
  verified_full_name: string;
  type_check_status: "none" | "pending" | "approved" | "rejected";
  selfie_verified: boolean;
  is_private: boolean;
}

export interface PublicHostProfile {
  id: Uuid;
  display_name: string;
  profile_type: ProfileType;
  verified: boolean;
  /** Left out by the live API while show_rating is false */
  average_rating?: number;
  ratings_count?: number;
  show_rating: boolean;
}

export interface HostWallet {
  id: Uuid;
  host_profile_id: Uuid;
  bank_code: string;
  account_number: string;
  account_name: string;
  available_balance_kobo: number;
  held_reserve_kobo: number;
  early_payout_enabled: boolean;
}

export type EntryType = "paid_xiventa" | "instagram_listing" | "free_going" | "free_ticket" | "free_limited" | "request_to_join" | "invite_only";
export type EventFormat = "in_person" | "virtual" | "live" | "hybrid";
export type EventStatus = "draft" | "in_review" | "live" | "hidden" | "cancelled" | "ended";

export interface ApiEvent {
  id: Uuid;
  host_profile_id: Uuid;
  host_display_name: string;
  title: string;
  category: string;
  entry_type: EntryType;
  format: EventFormat;
  visibility: "public" | "link_only" | "invite_only";
  status: EventStatus;
  area: string;
  side: Side;
  venue_name: string;
  venue_address: string;
  online_platform: "" | "zoom" | "google_meet" | "instagram_live" | "tiktok_live" | "youtube_live";
  online_join_url: string;
  starts_at: IsoDate;
  ends_at: IsoDate;
  /** Returned by the live API, not yet in the spec */
  description?: string;
  flyer_url?: string;
  event_date_id?: Uuid;
  hide_location_until_rsvp?: boolean;
  /** Event detail only (GET /v1/events/{id}) */
  ticket_types?: ApiTicketType[];
}

/** Returned inside GET /v1/events/{id}; not yet in the spec. */
export interface ApiTicketType {
  id: Uuid;
  event_date_id: Uuid;
  name: string;
  attendance_mode: "in_person" | "online";
  base_price_kobo: number;
  current_price_kobo: number;
  total_quantity: number;
  sold_quantity: number;
  held_quantity: number;
  available_quantity: number;
  max_per_order: number;
  is_table: boolean;
  seats_per_table: number;
}

export interface TicketHold {
  id: Uuid;
  ticket_type_id: Uuid;
  quantity: number;
  locked_unit_price_kobo: number;
  status: "active" | "converted" | "released" | "expired";
  expires_at: IsoDate;
}

export interface Order {
  id: Uuid;
  order_ref: string;
  event_date_id: Uuid;
  buyer_name: string;
  buyer_email: string;
  subtotal_kobo: number;
  service_fee_kobo: number;
  total_kobo: number;
  status: "pending" | "paid" | "refunded" | "partially_refunded" | "cancelled";
}

export interface Ticket {
  id: Uuid;
  order_id: Uuid;
  ticket_code: string;
  qr_payload: string;
  seat_label: string;
  guest_name: string;
  status: "valid" | "checked_in" | "refunded" | "cancelled";
  scan_conflict_flagged: boolean;
}

export interface CheckInResult {
  ticket_code: string;
  success: boolean;
  already_scanned: boolean;
  conflict: boolean;
  first_gate: string;
  first_scanned_at: IsoDate;
  seat_label: string;
}

export interface ApiPlace {
  id: Uuid;
  name: string;
  category: string;
  address: string;
  area: string;
  side: Side;
  claim_status: "unclaimed" | "pending" | "claimed";
  approval_status: "pending" | "approved" | "rejected";
  latitude: number;
  longitude: number;
  /** Returned by the live API, not yet in the spec */
  about?: string;
  phone?: string;
  instagram?: string;
  created_at?: IsoDate;
  updated_at?: IsoDate;
}

export interface RatingSummary {
  average_stars: number;
  total_reviews: number;
  visible: boolean;
}

export interface HomeFeed {
  area?: string;
  side?: Side;
  /** Empty sections are left out (rule 13), so every list is optional. */
  featured_events?: ApiEvent[];
  popular_places?: ApiPlace[];
  your_kind_of_place?: ApiPlace[];
}

/** Live shapes for responses the spec leaves undefined. */
export interface SearchResult {
  events?: ApiEvent[];
  places?: ApiPlace[];
}
export interface PlaceDetailResponse {
  place: ApiPlace;
  rating: RatingSummary;
}
export interface AreasResponse {
  areas: { name: string; side: Side }[];
}
export interface CategoriesResponse {
  categories: string[];
}
export interface SpotlightResponse {
  clips: (SpotlightClip & { created_at?: IsoDate })[];
}

export interface SpotlightClip {
  id: Uuid;
  host_profile_id: Uuid;
  event_id: Uuid;
  r2_object_key: string;
  playback_url: string;
  caption: string;
  duration_seconds: number;
  is_pinned: boolean;
  status: "pending" | "approved" | "rejected" | "removed";
}

export interface UploadTarget {
  object_key: string;
  upload_url: string;
  playback_url: string;
  expires_at: IsoDate;
  signed: boolean;
}

export interface AdminStaffSession {
  id: Uuid;
  work_email: string;
  full_name: string;
  role_id: string;
  actions: Record<string, boolean>;
  idle_mins: number;
}

export interface FeatureSwitch {
  key: string;
  enabled: boolean;
  reason: string;
  updated_by: string;
  updated_at: IsoDate;
}

export interface AdminDashboard {
  pending_approvals: number;
  feature_switches: FeatureSwitch[];
  connection_health: Record<string, string>;
}

export interface ApprovalRequest {
  id: Uuid;
  action: string;
  target_type: string;
  target_id: string;
  requested_by: string;
  approved_by: string;
  status: "pending" | "approved" | "rejected";
  created_at: IsoDate;
}

export interface AuditEntry {
  id: Uuid;
  actor_id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  created_at: IsoDate;
}

/** ₦ from kobo, for display. */
export const fromKobo = (kobo: number) => Math.round(kobo) / 100;
export const toKobo = (naira: number) => Math.round(naira * 100);
