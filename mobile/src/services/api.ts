export type MeadUser = { id: string; name: string };
export type MeadSession = { token: string; user: MeadUser };
export type PendingEmailVerification = { verificationRequired: true; email: string };
export const PRIVACY_POLICY_VERSION = '2026-11-26';
export type RemoteAlarm = {
  id: string; title: string; time: string; type: 'PERSONAL' | 'FRIEND' | 'COMMUNITY';
  status: string; version: number; acceptedVersion?: number | null; timezone: string; recurrence: string; ownerId?: string; ownerName?: string; myResponse?: string;
};
export type MeadFriend = { id: string; name: string };
export type MeadCommunity = { id: string; name: string; role: 'OWNER' | 'ADMIN' | 'MEMBER'; memberCount: number };

const API_URL = process.env.EXPO_PUBLIC_MEAD_API_URL?.replace(/\/$/, '');

export function isApiConfigured() { return Boolean(API_URL); }

export class MeadApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = 'MeadApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  if (!API_URL) throw new Error('حدّد EXPO_PUBLIC_MEAD_API_URL لتوصيل التطبيق بالخادم.');
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new MeadApiError(body.message || 'تعذر الاتصال بالخادم. حاول مرة أخرى.', response.status, body.error || 'REQUEST_FAILED');
  return body as T;
}

export async function authenticate(mode: 'login', input: { email: string; password: string }): Promise<MeadSession>;
export async function authenticate(mode: 'register', input: { name: string; email: string; password: string; privacyPolicyVersion: string }): Promise<PendingEmailVerification>;
export async function authenticate(mode: 'login' | 'register', input: { name?: string; email: string; password: string }): Promise<MeadSession | PendingEmailVerification> {
  return request<MeadSession | PendingEmailVerification>(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify(input) });
}

export async function deleteAccount(token: string) {
  return request<{ deleted: boolean }>('/api/account', { method: 'DELETE' }, token);
}

export async function verifyEmail(email: string, code: string) {
  return request<MeadSession>('/api/auth/verify-email', { method: 'POST', body: JSON.stringify({ email, code }) });
}

export async function resendVerificationEmail(email: string) {
  return request<{ message: string }>('/api/auth/resend-verification', { method: 'POST', body: JSON.stringify({ email }) });
}

export async function getAlarms(token: string) {
  const result = await request<{ alarms: RemoteAlarm[] }>('/api/alarms', {}, token);
  return result.alarms;
}

export async function createPersonalAlarm(token: string, alarm: { title: string; time: string; timezone: string; recurrence: string; enabled: boolean }) {
  return request<{ alarm: RemoteAlarm }>('/api/alarms', {
    method: 'POST',
    body: JSON.stringify({ ...alarm, type: 'PERSONAL' }),
  }, token);
}

export async function updateAlarm(token: string, alarmId: string, patch: { title: string; time: string; timezone: string; recurrence: string }) {
  return request<{ alarm: { version: number; title: string; time: string; timezone: string; recurrence: string; soundId: string; message: string | null; renewedConsentRequired: boolean } }>(`/api/alarms/${encodeURIComponent(alarmId)}`, {
    method: 'PATCH', body: JSON.stringify(patch),
  }, token);
}

export async function cancelAlarm(token: string, alarmId: string) {
  return request<{ cancelled: boolean }>(`/api/alarms/${encodeURIComponent(alarmId)}/cancel`, { method: 'POST' }, token);
}

export async function setAlarmEnabled(token: string, alarmId: string, enabled: boolean) {
  return request<{ status: string; localRescheduleRequired: boolean }>(`/api/alarms/${encodeURIComponent(alarmId)}/enabled`, {
    method: 'PATCH', body: JSON.stringify({ enabled }),
  }, token);
}

export async function createFriendInvitation(token: string) {
  return request<{ invitation: string; expiresAt: string; uses: number }>('/api/friends/invitations', { method: 'POST', body: JSON.stringify({ validHours: 48 }) }, token);
}

export async function getFriends(token: string) {
  const result = await request<{ friends: MeadFriend[] }>('/api/friends', {}, token);
  return result.friends;
}

export async function acceptFriendInvitation(token: string, invitationToken: string) {
  return request<{ friendship: { userA: string; userB: string } }>(`/api/friends/invitations/${encodeURIComponent(invitationToken)}/accept`, { method: 'POST' }, token);
}

export async function createCommunity(token: string, name: string) {
  return request<{ community: { id: string; name: string; role: string } }>('/api/communities', { method: 'POST', body: JSON.stringify({ name }) }, token);
}

export async function getCommunities(token: string) {
  const result = await request<{ communities: MeadCommunity[] }>('/api/communities', {}, token);
  return result.communities;
}

export async function createCommunityInvitation(token: string, communityId: string) {
  return request<{ invitation: string; expiresAt: string; uses: number }>(`/api/communities/${encodeURIComponent(communityId)}/invitations`, { method: 'POST', body: JSON.stringify({ validHours: 48 }) }, token);
}

export async function acceptCommunityInvitation(token: string, invitationToken: string) {
  return request<{ membership: { id: string; name: string; role: string } }>(`/api/community-invitations/${encodeURIComponent(invitationToken)}/accept`, { method: 'POST' }, token);
}

export async function createSocialAlarm(token: string, input: { type: 'FRIEND' | 'COMMUNITY'; title: string; time: string; timezone: string; recurrence: string; message?: string; participantIds?: string[]; communityId?: string }) {
  return request<{ alarm: RemoteAlarm }>('/api/alarms', { method: 'POST', body: JSON.stringify(input) }, token);
}

export async function respondToAlarm(token: string, alarmId: string, version: number, response: 'ACCEPTED' | 'REJECTED') {
  return request<{ participant: { response: string; acceptedVersion: number | null }; localScheduleEligible: boolean }>(`/api/alarms/${encodeURIComponent(alarmId)}/respond`, {
    method: 'POST', body: JSON.stringify({ version, response }),
  }, token);
}

export async function recordOccurrenceEvent(token: string, event: { alarmId: string; occurrenceId: string; eventType: 'DISMISSED' | 'SNOOZED' | 'CONFIRMED'; eventKey: string }) {
  return request<{ event: { alarmId: string; occurrenceId: string; eventType: string; recorded: boolean } }>(`/api/alarms/${encodeURIComponent(event.alarmId)}/events`, {
    method: 'POST',
    headers: { 'Idempotency-Key': event.eventKey },
    body: JSON.stringify({ occurrenceId: event.occurrenceId, eventType: event.eventType }),
  }, token);
}
