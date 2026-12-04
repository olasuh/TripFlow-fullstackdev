import { api, initializeCsrfCookie } from '../../../shared/api/client';
export async function getTrips(params = {}, signal) {
    const response = await api.get('/api/v1/trips', {
        params: { ...params, upcoming: params.upcoming ? 1 : undefined }, signal,
    });
    return response.data;
}
export async function getTrip(id, signal) {
    const { data } = await api.get(`/api/v1/trips/${id}`, { signal });
    return data.data;
}
export async function createTrip(payload) {
    await initializeCsrfCookie();
    const { data } = await api.post('/api/v1/trips', payload);
    return data.data;
}
/** Separate owner-only endpoint. Never return codes in list/detail TripResource. */
export async function getInvitationCode(id) {
    const { data } = await api.get(`/api/v1/trips/${id}/invitation`);
    return data.data.code;
}
/** UC-07: only a code is sent; the backend picks the authenticated member and trip. */
export async function joinTrip(invitationCode) {
    await initializeCsrfCookie();
    const { data } = await api.post('/api/v1/trips/join', { invitation_code: invitationCode });
    return data.data;
}
/** Owner-only mutations. Server enforces membership, policy, and active status. */
export async function updateTrip(id, payload) {
    await initializeCsrfCookie();
    const { data } = await api.patch(`/api/v1/trips/${id}`, payload);
    return data.data;
}
export async function endTrip(id) {
    await initializeCsrfCookie();
    const { data } = await api.post(`/api/v1/trips/${id}/end`);
    return data.data;
}
