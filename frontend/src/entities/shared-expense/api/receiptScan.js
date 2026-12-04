import { api, initializeCsrfCookie } from '../../../shared/api/client';

export async function scanReceipt(tripId, image, signal) {
  await initializeCsrfCookie();
  const body = new FormData();
  body.append('image', image);
  const { data } = await api.post(`/api/v1/trips/${tripId}/shared-expenses/scan`, body, { signal, timeout: 75000 });
  return data.data;
}
