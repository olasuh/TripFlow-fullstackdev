import { api, initializeCsrfCookie } from '../../../shared/api/client';

const url = (tripId) => `/api/v1/trips/${tripId}/payments`;

/** The server returns only bills belonging to the authenticated debtor. */
export async function listMyBills(tripId, page = 1, signal) {
  const { data } = await api.get(`${url(tripId)}/bills`, { params: { page }, signal });
  return data.data;
}

/** Upload with a single multipart request; proof is mandatory. */
export async function submitBillPayment(tripId, billId, fields) {
  await initializeCsrfCookie();
  const body = new FormData();
  body.append('amount_idr', fields.amount_idr);
  body.append('payment_date', fields.payment_date);
  body.append('payment_method', fields.payment_method);
  if (fields.reference_number?.trim()) body.append('reference_number', fields.reference_number.trim());
  if (fields.note?.trim()) body.append('note', fields.note.trim());
  body.append('proof', fields.proof);
  const { data } = await api.post(`${url(tripId)}/bills/${billId}`, body, { timeout: 30000 });
  return data.data;
}

/** Never use a public /storage URL. Always fetch with Sanctum credentials. */
export async function downloadPaymentProof(tripId, submissionId) {
  const response = await api.get(`${url(tripId)}/submissions/${submissionId}/proof`, {
    responseType: 'blob', timeout: 30000,
  });
  const type = response.headers?.['content-type'] || 'application/octet-stream';
  return new Blob([response.data], { type });
}
