import { api, initializeCsrfCookie } from '../../../shared/api/client';

const root = (tripId) => `/api/v1/trips/${tripId}/personal-finance`;

export async function getPersonalFinance(tripId, signal) {
  const { data } = await api.get(root(tripId), { signal });
  return data.data;
}

export async function savePersonalBudget(tripId, amountIdr) {
  await initializeCsrfCookie();
  const { data } = await api.put(`${root(tripId)}/budget`, { amount_idr: String(amountIdr) });
  return data.data;
}

export async function addPersonalExpense(tripId, payload) {
  await initializeCsrfCookie();
  const { data } = await api.post(`${root(tripId)}/expenses`, payload);
  return data.data;
}

export async function editPersonalExpense(tripId, expenseId, payload) {
  await initializeCsrfCookie();
  const { data } = await api.patch(`${root(tripId)}/expenses/${expenseId}`, payload);
  return data.data;
}

export async function removePersonalExpense(tripId, expenseId) {
  await initializeCsrfCookie();
  await api.delete(`${root(tripId)}/expenses/${expenseId}`);
}
