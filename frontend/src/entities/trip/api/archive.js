import { api, initializeCsrfCookie } from '../../../shared/api/client';

export async function deleteEndedTrip(id) {
  await initializeCsrfCookie();
  await api.delete(`/api/v1/trips/${id}`);
}

export async function setTripHidden(id, hidden) {
  await initializeCsrfCookie();
  const { data } = await api.patch(`/api/v1/trips/${id}/visibility`, { hidden });
  return data.data;
}
