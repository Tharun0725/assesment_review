const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.success) {
    const message = payload?.error?.message || `Request failed (${response.status})`;
    const details = payload?.error?.details || null;
    throw new ApiError(message, response.status, details);
  }

  return payload.data;
}

export const api = {
  getHealth: () => request('/health'),

  getStats: () => request('/incidents/stats'),

  listIncidents: (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        searchParams.set(key, String(value));
      }
    });
    const qs = searchParams.toString();
    return request(`/incidents${qs ? `?${qs}` : ''}`);
  },

  getIncident: (id) => request(`/incidents/${id}`),

  createIncident: (body) =>
    request('/incidents', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateIncident: (id, body) =>
    request(`/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  addTimelineEntry: (id, body) =>
    request(`/incidents/${id}/timeline`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  toggleChecklistItem: (incidentId, itemId, body) =>
    request(`/incidents/${incidentId}/checklist/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteIncident: (id) =>
    request(`/incidents/${id}`, {
      method: 'DELETE',
    }),

  listServices: (params = {}) => {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        searchParams.set(key, String(value));
      }
    });
    const qs = searchParams.toString();
    return request(`/services${qs ? `?${qs}` : ''}`);
  },

  createService: (body) =>
    request('/services', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateService: (id, body) =>
    request(`/services/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteService: (id) =>
    request(`/services/${id}`, {
      method: 'DELETE',
    }),
};
