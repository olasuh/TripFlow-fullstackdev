import { api } from '../../../shared/api/client';

/** Scope is derived exclusively from the authenticated session on the server. */
export async function getDashboard(signal) {
  const { data } = await api.get('/api/v1/dashboard', { signal });
  return data.data;
}

/** Read-only, paginated details scoped by the authenticated session. */
export async function getFinanceDetails(category, page, signal) {
  const { data } = await api.get(`/api/v1/dashboard/finance/${category}`, { params: { page }, signal });
  return data.data;
}
