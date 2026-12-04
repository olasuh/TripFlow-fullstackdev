import { api, initializeCsrfCookie } from '../../../shared/api/client';

const root = (tripId) => `/api/v1/trips/${tripId}/itinerary-items`;

export async function getItinerary(tripId, date, signal) {
  const { data } = await api.get(root(tripId), { params: { date }, signal });
  return data.data;
}

/** Small monthly summary: dates and counts only, no unrelated trip data. */
export async function getItineraryCalendar(tripId, month, signal) {
  const { data } = await api.get(`${root(tripId)}/calendar`, { params: { month }, signal });
  return data;
}

export async function addItineraryItem(tripId, payload) {
  await initializeCsrfCookie();
  const { data } = await api.post(root(tripId), payload);
  return data.data;
}

export async function editItineraryItem(tripId, itemId, payload) {
  await initializeCsrfCookie();
  const { data } = await api.patch(`${root(tripId)}/${itemId}`, payload);
  return data.data;
}

export async function setItineraryCompletion(tripId, itemId, completed) {
  await initializeCsrfCookie();
  const { data } = await api.patch(`${root(tripId)}/${itemId}/completion`, { is_completed: completed });
  return data.data;
}

export async function removeItineraryItem(tripId, itemId) {
  await initializeCsrfCookie();
  await api.delete(`${root(tripId)}/${itemId}`);
}

export async function orderItineraryItems(tripId, date, ids) {
  await initializeCsrfCookie();
  const { data } = await api.patch(`${root(tripId)}/order`, {
    activity_date: date,
    item_ids: ids,
  });
  return data.data;
}
