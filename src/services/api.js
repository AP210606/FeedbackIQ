import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'FeedbackIQ',
  },
});

export function extractApiError(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;
  const res = err.response?.data;
  if (res?.message) return res.message;
  if (err.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (err.message === 'Network Error') return 'Unable to reach the FeedbackIQ server.';
  return fallback;
}

export function extractFieldErrors(err) {
  const list = err?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  const map = {};
  for (const item of list) {
    if (item?.field && item?.message && !map[item.field]) {
      map[item.field] = item.message;
    }
  }
  return map;
}
