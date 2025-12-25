import { Todo, Tag, Event, User } from './types';

const API = 'http://localhost:5001/api';

// Token management
let accessToken: string | null = localStorage.getItem('accessToken');
let refreshToken: string | null = localStorage.getItem('refreshToken');

const setTokens = (access: string, refresh: string) => {
  accessToken = access;
  refreshToken = refresh;
  localStorage.setItem('accessToken', access);
  localStorage.setItem('refreshToken', refresh);
};

const clearTokens = () => {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
};

const authHeaders = () => ({
  'Content-Type': 'application/json',
  ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
});

const handle = async (r: Response) => {
  if (r.status === 401 && refreshToken) {
    const refreshed = await tryRefresh();
    if (!refreshed) throw new Error('Session expired');
    throw new Error('RETRY');
  }
  if (!r.ok) throw new Error(await r.text());
  if (r.status === 204) return null; // No content (DELETE responses)
  return r.json();
};

const tryRefresh = async (): Promise<boolean> => {
  if (!refreshToken) return false;
  try {
    const r = await fetch(`${API}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!r.ok) { clearTokens(); return false; }
    const data = await r.json();
    setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch { clearTokens(); return false; }
};

const fetchWithRetry = async (url: string, options: RequestInit): Promise<any> => {
  try {
    return await handle(await fetch(url, { ...options, headers: authHeaders() }));
  } catch (e) {
    if (e instanceof Error && e.message === 'RETRY') {
      return await handle(await fetch(url, { ...options, headers: authHeaders() }));
    }
    throw e;
  }
};

export interface AuthResponse extends User {
  accessToken: string;
  refreshToken: string;
}

export const api = {
  // Auth
  register: async (email: string, password: string, name: string): Promise<AuthResponse> => {
    const r = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, passwordHash: password, name }),
    });
    if (!r.ok) throw new Error(await r.text());
    const data = await r.json();
    setTokens(data.accessToken, data.refreshToken);
    return data;
  },

  login: async (email: string, password: string): Promise<AuthResponse> => {
    const r = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, passwordHash: password }),
    });
    if (!r.ok) throw new Error(await r.text());
    const data = await r.json();
    setTokens(data.accessToken, data.refreshToken);
    return data;
  },

  logout: async (): Promise<void> => {
    if (refreshToken) {
      await fetch(`${API}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {});
    }
    clearTokens();
  },

  getUser: (id: number): Promise<User> => fetch(`${API}/auth/user/${id}`).then(r => r.json()),

  // Todos
  getAll: (): Promise<Todo[]> => fetchWithRetry(`${API}/todos`, { method: 'GET' }),
  get: (id: number): Promise<Todo> => fetchWithRetry(`${API}/todos/${id}`, { method: 'GET' }),
  create: (data: Partial<Todo>): Promise<Todo> =>
    fetchWithRetry(`${API}/todos`, {
      method: 'POST',
      body: JSON.stringify({ title: '', content: '', tagId: null, eventId: null, isComplete: false, isStarred: false, priority: 0, recurrence: null, dueDate: null, startTime: null, duration: 30, location: null, latitude: null, longitude: null, ...data }),
    }),
  update: (todo: Todo): Promise<Todo> =>
    fetchWithRetry(`${API}/todos/${todo.id}`, { method: 'PUT', body: JSON.stringify(todo) }),
  remove: (id: number): Promise<void> =>
    fetchWithRetry(`${API}/todos/${id}`, { method: 'DELETE' }).then(() => {}),
  removeGroup: (groupId: string): Promise<void> =>
    fetchWithRetry(`${API}/todos/group/${encodeURIComponent(groupId)}`, { method: 'DELETE' }).then(() => {}),

  // Tags
  getTags: (): Promise<Tag[]> => fetchWithRetry(`${API}/tags`, { method: 'GET' }),
  createTag: (data: Partial<Tag>): Promise<Tag> =>
    fetchWithRetry(`${API}/tags`, { method: 'POST', body: JSON.stringify({ name: '', color: '#F6C744', ...data }) }),
  updateTag: (tag: Tag): Promise<Tag> =>
    fetchWithRetry(`${API}/tags/${tag.id}`, { method: 'PUT', body: JSON.stringify(tag) }),
  removeTag: (id: number): Promise<void> =>
    fetchWithRetry(`${API}/tags/${id}`, { method: 'DELETE' }).then(() => {}),

  // Events
  getEvents: (): Promise<Event[]> => fetchWithRetry(`${API}/events`, { method: 'GET' }),
  createEvent: (data: Partial<Event>): Promise<Event> =>
    fetchWithRetry(`${API}/events`, { method: 'POST', body: JSON.stringify({ name: '', type: 'other', color: '#60A5FA', date: null, endDate: null, isRecurring: false, ...data }) }),
  updateEvent: (event: Event): Promise<Event> =>
    fetchWithRetry(`${API}/events/${event.id}`, { method: 'PUT', body: JSON.stringify(event) }),
  removeEvent: (id: number): Promise<void> =>
    fetchWithRetry(`${API}/events/${id}`, { method: 'DELETE' }).then(() => {}),
};
