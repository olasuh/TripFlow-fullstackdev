import { api } from '../../../shared/api/client';

const base = (tripId) => `/api/v1/trips/${tripId}/payments/status`;

/** Status summary is visible only to authenticated trip members. */
export async function listPaymentStatuses(tripId, status = 'all', page = 1, signal) {
  const { data } = await api.get(base(tripId), { params: { status, page }, signal });
  return data.data;
}

/** Historical payment attempts are visible only to their debtor/creditor. */
export async function getPaymentStatusDetail(tripId, billId, signal) {
  const { data } = await api.get(`${base(tripId)}/bills/${billId}`, { signal });
  return data.data;
}
