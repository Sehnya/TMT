export interface Tag {
  id: number;
  name: string;
  color: string;
  userId?: number | null;
}

export interface Event {
  id: number;
  name: string;
  type: string; // birthday, holiday, travel, off-day, other
  color: string;
  date: string;
  endDate: string | null;
  isRecurring: boolean;
  userId?: number | null;
}

export interface User {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface Todo {
  id: number;
  title: string;
  content: string;
  tagId: number | null;
  tag: Tag | null;
  eventId: number | null;
  event: Event | null;
  isComplete: boolean;
  isStarred: boolean;
  priority: number; // 0=none, 1=low, 2=medium, 3=high
  recurrence: string | null; // daily, weekly, monthly, yearly
  recurrenceGroupId: string | null; // Groups recurring task instances
  dueDate: string | null;
  startTime: string | null;
  duration: number;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  parentId: number | null;
  subtasks: Todo[];
  userId?: number | null;
  createdAt: string;
}

export const DEFAULT_COLORS = [
  '#F6C744', '#F5A572', '#C5E17A', '#C4A8E0', '#5DD3E8', '#F87171', '#60A5FA', '#34D399',
  '#FB923C', '#A78BFA', '#2DD4BF', '#F472B6', '#FACC15', '#4ADE80', '#38BDF8', '#E879F9',
  '#94A3B8', '#78716C', '#DC2626', '#059669', '#7C3AED', '#0891B2', '#BE185D', '#CA8A04'
];
export const PRIORITIES = [
  { value: 0, label: 'None', color: '#9ca3af' },
  { value: 1, label: 'Low', color: '#60a5fa' },
  { value: 2, label: 'Medium', color: '#fbbf24' },
  { value: 3, label: 'High', color: '#ef4444' },
];
export const RECURRENCES = ['daily', 'weekly', 'monthly', 'yearly'];
export const EVENT_TYPES = [
  { value: 'birthday', label: 'Birthday', icon: 'cake', color: '#F472B6' },
  { value: 'holiday', label: 'Holiday', icon: 'star', color: '#34D399' },
  { value: 'travel', label: 'Travel', icon: 'plane', color: '#60A5FA' },
  { value: 'off-day', label: 'Off Day', icon: 'sun', color: '#FACC15' },
  { value: 'other', label: 'Other', icon: 'calendar', color: '#94A3B8' },
];

// SVG Icons as inline components
export const Icons = {
  cake: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/></svg>`,
  star: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  plane: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`,
  sun: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  calendar: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  repeat: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
  mapPin: (size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
};
