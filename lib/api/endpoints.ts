/**
 * Every operation in the Xiventa Backend API spec (v2.0.0), one function each, grouped by tag.
 * The spec defines request bodies only for the OTP and OAuth collision calls; every other body is
 * typed `Body` (a loose record) until the backend documents it. Responses without a schema are typed
 * `unknown`. Keep this file in step with the spec; see claude/xiventa-api-integration.md.
 */

import { api } from "./client";
import type {
  AdminDashboard,
  AdminStaffSession,
  ApiEvent,
  ApiPlace,
  ApprovalRequest,
  AuditEntry,
  CheckInResult,
  FeatureSwitch,
  HomeFeed,
  HostProfile,
  HostWallet,
  Order,
  PhoneSession,
  PublicHostProfile,
  RatingSummary,
  SavedArea,
  Side,
  SpotlightClip,
  Ticket,
  TicketHold,
  UploadTarget,
  UserProfile,
} from "./types";

/** A request body the spec does not define yet. */
export type Body = Record<string, unknown>;
const enc = encodeURIComponent;

/* Health */
export const health = () => api<unknown>("/health", { auth: false });

/* Auth & Account */
export const sendOtp = (phone: string) => api<unknown>("/v1/auth/phone/send-otp", { method: "POST", body: { phone }, auth: false });
export const verifyOtp = (phone: string, code: string) => api<PhoneSession>("/v1/auth/phone/verify-otp", { method: "POST", body: { phone, code }, auth: false });
export const checkOAuthCollision = (email: string) => api<unknown>("/v1/auth/oauth/check-collision", { method: "POST", body: { email }, auth: false });
export const getMe = () => api<UserProfile>("/v1/me");
export const updateMe = (patch: Partial<Pick<UserProfile, "full_name" | "home_area" | "home_side" | "interests" | "ask_when_somewhere_new">>) => api<UserProfile>("/v1/me", { method: "PATCH", body: patch });
export const deleteMe = () => api<unknown>("/v1/me", { method: "DELETE" });
export const listMyLocations = () => api<SavedArea[]>("/v1/me/locations");
export const addMyLocation = (area: Omit<SavedArea, "id">) => api<SavedArea>("/v1/me/locations", { method: "POST", body: area });
export const deleteMyLocation = (id: string) => api<unknown>(`/v1/me/locations/${enc(id)}`, { method: "DELETE" });
export const unlinkAuthProvider = (provider: string) => api<unknown>(`/v1/me/auth-providers/${enc(provider)}`, { method: "DELETE" });
export const myEvents = (tab?: "upcoming" | "saved" | "past") => api<unknown>("/v1/me/events", { query: { tab } });
export const myPlaces = (tab?: "saved" | "planned" | "been_here") => api<unknown>("/v1/me/places", { query: { tab } });

/* Hosts */
export const hostVerifyStart = (body: Body, key: string | true = true) => api<unknown>("/v1/hosts/verify/start", { method: "POST", body, idempotencyKey: key });
export const hostVerifyComplete = (body: Body) => api<unknown>("/v1/hosts/verify/complete", { method: "POST", body });
export const hostVerifySelfie = (body: Body) => api<unknown>("/v1/hosts/verify/selfie", { method: "POST", body });
export const getHost = (id: string) => api<PublicHostProfile>(`/v1/hosts/${enc(id)}`, { auth: false });
export const myHostProfiles = () => api<HostProfile[]>("/v1/me/host-profiles");
export const createHostProfile = (body: Body) => api<HostProfile>("/v1/hosts/profiles", { method: "POST", body });
export const getHostWallet = (id: string) => api<HostWallet>(`/v1/hosts/${enc(id)}/wallet`);
export const enableEarlyPayouts = (id: string) => api<unknown>(`/v1/hosts/${enc(id)}/wallet/early-payouts`, { method: "POST" });
export const changePayoutAccount = (id: string, body: Body) => api<unknown>(`/v1/hosts/${enc(id)}/wallet/payout-account`, { method: "PATCH", body });
export const inviteHostTeam = (id: string, body: Body) => api<unknown>(`/v1/hosts/${enc(id)}/team`, { method: "POST", body });

/* Events & Listings */
export const duplicateCheck = (body: Body) => api<unknown>("/v1/events/duplicate-check", { method: "POST", body });
export const createEvent = (body: Body) => api<ApiEvent>("/v1/events", { method: "POST", body });
export const getEvent = (id: string) => api<ApiEvent>(`/v1/events/${enc(id)}`);
export const publishEvent = (id: string) => api<unknown>(`/v1/events/${enc(id)}/publish`, { method: "POST" });
export const cancelEvent = (id: string, body?: Body) => api<unknown>(`/v1/events/${enc(id)}/cancel`, { method: "POST", body });
export const postponeEvent = (id: string, body: Body) => api<unknown>(`/v1/events/${enc(id)}/postpone`, { method: "POST", body });
export const duplicateEvent = (id: string) => api<unknown>(`/v1/events/${enc(id)}/duplicate`, { method: "POST" });
export const rsvpEvent = (id: string, body?: Body) => api<unknown>(`/v1/events/${enc(id)}/rsvp`, { method: "POST", body });
export const saveEvent = (id: string) => api<unknown>(`/v1/events/${enc(id)}/save`, { method: "PUT" });
export const unsaveEvent = (id: string) => api<unknown>(`/v1/events/${enc(id)}/save`, { method: "DELETE" });
export const requestToJoin = (id: string, body?: Body) => api<unknown>(`/v1/events/${enc(id)}/join-requests`, { method: "POST", body });
export const decideJoinRequest = (reqId: string, body: Body) => api<unknown>(`/v1/join-requests/${enc(reqId)}/decision`, { method: "POST", body });
export const connectInstagram = (body: Body) => api<unknown>("/v1/integrations/instagram/connect", { method: "POST", body });
export const disconnectInstagram = () => api<unknown>("/v1/integrations/instagram", { method: "DELETE" });
export const listPromoters = (id: string) => api<unknown>(`/v1/events/${enc(id)}/promoters`);
export const createPromoter = (id: string, body: Body) => api<unknown>(`/v1/events/${enc(id)}/promoters`, { method: "POST", body });
export const rateEvent = (id: string, body: Body) => api<unknown>(`/v1/events/${enc(id)}/ratings`, { method: "POST", body });

/* Tickets & Checkout */
export const createHold = (body: Body, key: string | true = true) => api<TicketHold>("/v1/tickets/holds", { method: "POST", body, idempotencyKey: key });
export const releaseHold = (id: string) => api<unknown>(`/v1/tickets/holds/${enc(id)}`, { method: "DELETE" });
export const checkoutInit = (body: Body, key: string | true = true) => api<Order>("/v1/checkout/init", { method: "POST", body, idempotencyKey: key });
export const checkoutConfirmFree = (body: Body, key: string | true = true) => api<unknown>("/v1/checkout/confirm", { method: "POST", body, idempotencyKey: key });
export const orderStatus = (id: string) => api<unknown>(`/v1/orders/${enc(id)}/status`);
export const claimOrder = (body: Body) => api<unknown>("/v1/orders/claim", { method: "POST", body });
export const listOrderRequests = (id: string) => api<unknown>(`/v1/orders/${enc(id)}/requests`);
export const createOrderRequest = (id: string, body: Body) => api<unknown>(`/v1/orders/${enc(id)}/requests`, { method: "POST", body });
export const decideOrderRequest = (id: string, body: Body) => api<unknown>(`/v1/order-requests/${enc(id)}/decision`, { method: "POST", body });
export const joinWaitlist = (ticketTypeId: string, body?: Body) => api<unknown>(`/v1/ticket-types/${enc(ticketTypeId)}/waitlist`, { method: "POST", body });
export const setGuestName = (code: string, guest_name: string) => api<Ticket>(`/v1/tickets/${enc(code)}/guest-name`, { method: "PATCH", body: { guest_name } });
export const transferTicket = (code: string, body: Body) => api<unknown>(`/v1/tickets/${enc(code)}/transfer`, { method: "POST", body });
export const listAttendees = (eventDateId: string, q?: string) => api<unknown>(`/v1/events/${enc(eventDateId)}/attendees`, { query: { q } });
export const attendeesCsvUrl = (eventDateId: string) => `/v1/events/${enc(eventDateId)}/attendees/export`;
export const exportAttendees = (eventDateId: string) => api<string>(attendeesCsvUrl(eventDateId));
export const checkinStats = (eventDateId: string) => api<unknown>(`/v1/events/${enc(eventDateId)}/checkin-stats`);
export const checkIn = (body: Body) => api<CheckInResult>("/v1/tickets/checkin", { method: "POST", body });
export const syncCheckIns = (body: Body) => api<unknown>("/v1/tickets/checkin/sync", { method: "POST", body });

/* Places & Reviews */
export const getPlace = (id: string) => api<ApiPlace>(`/v1/places/${enc(id)}`, { auth: false });
export const addPlace = (body: Body) => api<unknown>("/v1/places", { method: "POST", body });
export const claimPlace = (id: string, body: Body) => api<unknown>(`/v1/places/${enc(id)}/claim`, { method: "POST", body });
export const suggestPlace = (body: Body) => api<unknown>("/v1/places/suggestions", { method: "POST", body });
export const bookmarkPlace = (id: string, body: Body) => api<unknown>(`/v1/places/${enc(id)}/bookmark`, { method: "PUT", body });
export const didYouGo = (id: string, body: Body) => api<unknown>(`/v1/places/${enc(id)}/did-you-go`, { method: "POST", body });
export const reviewPlace = (id: string, body: Body) => api<unknown>(`/v1/places/${enc(id)}/reviews`, { method: "POST", body });
export const placeRating = (id: string) => api<RatingSummary>(`/v1/places/${enc(id)}/rating`, { auth: false });
export const decideVenueRequest = (id: string, body: Body) => api<unknown>(`/v1/venue-requests/${enc(id)}/decision`, { method: "POST", body });

/* Discovery & Spotlight */
export const getHome = (q: { area?: string; side?: Side } = {}) => api<HomeFeed>("/v1/home", { query: q });
export const search = (q: { q?: string; type?: "events" | "places"; area?: string; side?: Side; category?: string; format?: string }) => api<unknown>("/v1/search", { query: q });
export const listAreas = () => api<unknown>("/v1/areas", { auth: false });
export const listCategories = () => api<unknown>("/v1/categories", { auth: false });
export const listSpotlight = () => api<unknown>("/v1/spotlight");
export const registerClip = (body: Body) => api<SpotlightClip>("/v1/spotlight", { method: "POST", body });
export const clipUploadTarget = (body: Body) => api<UploadTarget>("/v1/spotlight/upload", { method: "POST", body });
export const mediaUploadTarget = (body: Body) => api<UploadTarget>("/v1/media/upload", { method: "POST", body });
export const fileReport = (body: Body) => api<unknown>("/v1/reports", { method: "POST", body });

/** Upload a file to a presigned R2 PUT URL from mediaUploadTarget / clipUploadTarget. */
export async function putToR2(target: UploadTarget, file: Blob) {
  const res = await fetch(target.upload_url, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return target.playback_url || target.object_key;
}

/* Admin */
export const adminMe = () => api<AdminStaffSession>("/v1/admin/me");
export const adminDashboard = () => api<AdminDashboard>("/v1/admin/dashboard");
export const adminListStaff = () => api<unknown>("/v1/admin/staff");
export const adminInviteStaff = (body: Body) => api<unknown>("/v1/admin/staff", { method: "POST", body });
export const adminStaffStatus = (id: string, body: Body) => api<unknown>(`/v1/admin/staff/${enc(id)}/status`, { method: "PATCH", body });
export const adminRoles = () => api<unknown>("/v1/admin/roles");
export const adminQueueDecision = (queue: string, id: string, body: Body) => api<unknown>(`/v1/admin/queues/${enc(queue)}/${enc(id)}/decision`, { method: "POST", body });
export const adminSetHostTier = (id: string, body: Body) => api<unknown>(`/v1/admin/hosts/${enc(id)}/tier`, { method: "PATCH", body });
export const adminRefund = (body: Body) => api<unknown>("/v1/admin/refunds", { method: "POST", body });
export const adminSettings = () => api<unknown>("/v1/admin/settings");
export const adminUpdateSetting = (key: string, body: Body) => api<unknown>(`/v1/admin/settings/${enc(key)}`, { method: "PATCH", body });
export const adminRequestApproval = (body: Body) => api<ApprovalRequest>("/v1/admin/approvals", { method: "POST", body });
export const adminDecideApproval = (id: string, body: Body) => api<unknown>(`/v1/admin/approvals/${enc(id)}/decision`, { method: "POST", body });
export const adminAuditLogs = () => api<AuditEntry[]>("/v1/admin/audit-logs");
export const adminSetFeatureSwitch = (key: string, body: Body) => api<FeatureSwitch>(`/v1/admin/feature-switches/${enc(key)}`, { method: "PATCH", body });
