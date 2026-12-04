import { api, initializeCsrfCookie } from '../../../shared/api/client';

const base = '/api/v1/admin/users';

export async function listAccounts(search = '', page = 1, signal) {
  const { data } = await api.get(base, { params: { search, page }, signal });
  return data;
}

export async function getAccount(id, signal) {
  const { data } = await api.get(`${base}/${encodeURIComponent(id)}`, { signal });
  return data.data;
}

export async function updateAccount(id, payload) {
  await initializeCsrfCookie();
  const { data } = await api.patch(`${base}/${encodeURIComponent(id)}`, payload);
  return data.data;
}
