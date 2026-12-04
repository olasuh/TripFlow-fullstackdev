import { api, initializeCsrfCookie } from '../../../shared/api/client';

const base = (tripId) => `/api/v1/trips/${tripId}/shared-expenses`;

export async function listSharedExpenses(tripId, page = 1, signal) {
  const { data } = await api.get(base(tripId), { params: { page }, signal });
  return data.data;
}

export async function getSharedExpense(tripId, expenseId, signal) {
  const { data } = await api.get(`${base(tripId)}/${expenseId}`, { signal });
  return data.data;
}

/** Server calculator is the only authoritative source for split previews. */
export async function previewSharedExpense(tripId, payload, signal) {
  await initializeCsrfCookie();
  const { data } = await api.post(`${base(tripId)}/preview`, payload, { signal });
  return data.data;
}

export async function createSharedExpense(tripId, payload) {
  await initializeCsrfCookie();
  const { data } = await api.post(base(tripId), payload);
  return data.data;
}

/** Full replacement; Laravel re-calculates all allocations and bills atomically. */
export async function updateSharedExpense(tripId, expenseId, payload) {
  await initializeCsrfCookie();
  const { data } = await api.put(`${base(tripId)}/${expenseId}`, payload);
  return data.data;
}

export async function deleteSharedExpense(tripId, expenseId) {
  await initializeCsrfCookie();
  const { data } = await api.delete(`${base(tripId)}/${expenseId}`);
  return data;
}
