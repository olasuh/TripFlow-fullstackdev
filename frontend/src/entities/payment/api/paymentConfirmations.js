import { api, initializeCsrfCookie } from '../../../shared/api/client';

const base = (tripId) => `/api/v1/trips/${tripId}/payments/incoming`;

export async function listIncomingPayments(tripId, page = 1, signal) {
  const { data } = await api.get(base(tripId), { params: { page }, signal });
  return data.data;
}

export async function getIncomingPayment(tripId, submissionId, signal) {
  const { data } = await api.get(`${base(tripId)}/${submissionId}`, { signal });
  return data.data;
}

export async function decideIncomingPayment(tripId, submissionId, action, rejectionReason = '') {
  if (action !== 'approve' && action !== 'reject') throw new Error('Tindakan pembayaran tidak valid.');
  await initializeCsrfCookie();
  const payload = action === 'reject' ? { rejection_reason: rejectionReason } : {};
  const { data } = await api.post(`${base(tripId)}/${submissionId}/${action}`, payload);
  return data.data;
}
