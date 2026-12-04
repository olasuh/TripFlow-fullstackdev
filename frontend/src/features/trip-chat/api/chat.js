import { api, initializeCsrfCookie } from '../../../shared/api/client';

const path = id => `/api/v1/trips/${id}/chat`;
export async function chatStatus(id, signal) {
  return (await api.get(`${path(id)}/status`, { signal })).data.data;
}
export async function chatMessages(id, params, signal) {
  return (await api.get(`${path(id)}/messages`, { params, signal })).data.data;
}
export async function sendChatMessage(id, payload, signal) {
  await initializeCsrfCookie();
  return (await api.post(`${path(id)}/messages`, payload, { signal })).data.data;
}
export async function markChatRead(id, messageId, signal) {
  // A group chat may be the first mutating action since opening a new tab.
  await initializeCsrfCookie();
  return (await api.post(`${path(id)}/read`, { message_id: messageId }, { signal })).data.data;
}

export async function chatGroups(page = 1, signal) {
  return (await api.get('/api/v1/chat/groups', { params: { page }, signal })).data.data;
}
