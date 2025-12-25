import { useState, useEffect } from 'react';
import { DndContext, DragOverlay, useDraggable, useDroppable, closestCenter, DragStartEvent, DragEndEvent, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Todo, Tag, Event, User, DEFAULT_COLORS, PRIORITIES, RECURRENCES, EVENT_TYPES, Icons } from './types';
import { api } from './api';
import Editor from './Editor';
import './styles.css';

const toDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const parseLocalDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const getMonthDays = (year: number, month: number) => {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const days: (Date | null)[] = [];
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  for (let i = 1; i <= last.getDate(); i++) days.push(new Date(year, month, i));
  return days;
};
const to12Hour = (time: string) => {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${period}`;
};
const getNextDate = (date: string, recurrence: string) => {
  const d = parseLocalDate(date);
  if (recurrence === 'daily') d.setDate(d.getDate() + 1);
  else if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
  else if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (recurrence === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return toDateStr(d);
};

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [authError, setAuthError] = useState('');
  const [userMenu, setUserMenu] = useState(false);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [filter, setFilter] = useState<number | null>(null);
  const [modal, setModal] = useState<{ open: boolean; todo?: Todo; date?: string }>({ open: false });
  const [tagModal, setTagModal] = useState<{ open: boolean; tag?: Tag }>({ open: false });
  const [eventModal, setEventModal] = useState<{ open: boolean; event?: Event }>({ open: false });
  const [form, setForm] = useState({ title: '', content: '', tagId: null as number | null, eventId: null as number | null, dueDate: '', startTime: '', duration: 30, priority: 0, recurrence: '', location: '', latitude: null as number | null, longitude: null as number | null });
  const [tagForm, setTagForm] = useState({ name: '', color: DEFAULT_COLORS[0] });
  const [eventForm, setEventForm] = useState({ name: '', type: 'other', color: '#60A5FA', date: '', endDate: '', isRecurring: false });
  const [subtasks, setSubtasks] = useState<Todo[]>([]);
  const [pendingSubtasks, setPendingSubtasks] = useState<string[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [activeTask, setActiveTask] = useState<Todo | null>(null);
  const [view, setView] = useState<'days' | 'calendar' | 'schedule'>('days');
  const [calMonth, setCalMonth] = useState(() => { const d = new Date(); return { year: d.getFullYear(), month: d.getMonth() }; });
  const [scheduleDate, setScheduleDate] = useState(() => toDateStr(new Date()));
  const [loading, setLoading] = useState(true);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  useEffect(() => { document.body.style.background = darkMode ? '#1a1a1a' : '#fafafa'; localStorage.setItem('darkMode', String(darkMode)); }, [darkMode]);
  useEffect(() => { 
    if (!user) { setLoading(false); return; }
    Promise.all([api.getAll().then(setTodos), api.getTags().then(setTags), api.getEvents().then(setEvents)])
      .catch(() => { setUser(null); localStorage.removeItem('user'); })
      .finally(() => setLoading(false)); 
  }, [user]);

  const handleAuth = async (mode: 'login' | 'register') => {
    setAuthError('');
    try {
      const u = mode === 'login' 
        ? await api.login(authForm.email, authForm.password)
        : await api.register(authForm.email, authForm.password, authForm.name);
      setUser(u);
      localStorage.setItem('user', JSON.stringify(u));
      setAuthModal(null);
      setAuthForm({ email: '', password: '', name: '' });
    } catch (e) { 
      setAuthError(e instanceof Error ? e.message : 'Error'); 
    }
  };

  const logout = async () => { 
    await api.logout(); 
    setUser(null); 
    setTodos([]); 
    setTags([]); 
    setEvents([]); 
    setUserMenu(false); 
  };

  const filtered = filter ? todos.filter(t => t.tagId === filter) : todos;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i);
    return { date: toDateStr(d), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), isToday: i === 0 };
  });

  const getTasksForDay = (date: string) => filtered.filter(t => t.dueDate?.split('T')[0] === date);
  const unscheduled = filtered.filter(t => !t.dueDate);
  const getTag = (id: number | null) => tags.find(t => t.id === id);
  const getEvent = (id: number | null) => events.find(e => e.id === id);

  const openNew = (date?: string, time?: string) => { setForm({ title: '', content: '', tagId: null, eventId: null, dueDate: date || '', startTime: time || '', duration: 30, priority: 0, recurrence: '', location: '', latitude: null, longitude: null }); setSubtasks([]); setPendingSubtasks([]); setModal({ open: true, date }); };
  const openEdit = (todo: Todo) => { setForm({ title: todo.title, content: todo.content, tagId: todo.tagId, eventId: todo.eventId, dueDate: todo.dueDate?.split('T')[0] || '', startTime: todo.startTime || '', duration: todo.duration || 30, priority: todo.priority || 0, recurrence: todo.recurrence || '', location: todo.location || '', latitude: todo.latitude, longitude: todo.longitude }); setSubtasks(todo.subtasks || []); setPendingSubtasks([]); setModal({ open: true, todo }); };

  const getRecurringDates = (startDate: string, recurrence: string, count: number) => {
    const dates: string[] = [startDate];
    let current = startDate;
    for (let i = 1; i < count; i++) {
      current = getNextDate(current, recurrence);
      dates.push(current);
    }
    return dates;
  };

  const save = async () => {
    if (!form.title.trim()) return;
    if (modal.todo) {
      const data = { ...form, dueDate: form.dueDate ? `${form.dueDate}T00:00:00Z` : null, startTime: form.startTime || null, recurrence: form.recurrence || null, location: form.location || null };
      const updated = await api.update({ ...modal.todo, ...data });
      setTodos(todos.map(t => t.id === updated.id ? { ...updated, subtasks, tag: getTag(updated.tagId) || null, event: getEvent(updated.eventId) || null } : t));
    } else if (form.recurrence && form.dueDate) {
      // Auto-populate recurring tasks with different dates
      const baseData = { title: form.title, content: form.content, tagId: form.tagId, eventId: form.eventId, startTime: form.startTime || null, duration: form.duration, priority: form.priority, recurrence: form.recurrence, location: form.location || null, latitude: form.latitude, longitude: form.longitude };
      const groupId = crypto.randomUUID();
      const dates = getRecurringDates(form.dueDate, form.recurrence, 10);
      const newTodos: Todo[] = [];
      for (const date of dates) {
        const created = await api.create({ ...baseData, dueDate: `${date}T00:00:00Z`, recurrenceGroupId: groupId });
        newTodos.push({ ...created, subtasks: [], tag: getTag(created.tagId) || null, event: getEvent(created.eventId) || null });
      }
      setTodos([...todos, ...newTodos]);
    } else {
      const data = { ...form, dueDate: form.dueDate ? `${form.dueDate}T00:00:00Z` : null, startTime: form.startTime || null, recurrence: form.recurrence || null, location: form.location || null };
      const created = await api.create(data);
      const createdSubtasks: Todo[] = [];
      for (const title of pendingSubtasks) {
        const sub = await api.create({ title, parentId: created.id, tagId: form.tagId });
        createdSubtasks.push(sub);
      }
      setTodos([...todos, { ...created, subtasks: createdSubtasks, tag: getTag(created.tagId) || null, event: getEvent(created.eventId) || null }]);
    }
    setModal({ open: false });
  };

  const [deleteModal, setDeleteModal] = useState<{ open: boolean; todo?: Todo }>({ open: false });

  const confirmDelete = (todo: Todo) => {
    if (todo.recurrenceGroupId) {
      setDeleteModal({ open: true, todo });
    } else {
      remove(todo.id);
    }
  };

  const remove = async (id: number) => { await api.remove(id); setTodos(todos.filter(t => t.id !== id)); setModal({ open: false }); setDeleteModal({ open: false }); };

  const removeAllRecurring = async (groupId: string) => {
    await api.removeGroup(groupId);
    setTodos(todos.filter(t => t.recurrenceGroupId !== groupId));
    setModal({ open: false });
    setDeleteModal({ open: false });
  };

  // Event management
  const openEventModal = (event?: Event) => { setEventForm(event ? { name: event.name, type: event.type, color: event.color, date: event.date?.split('T')[0] || '', endDate: event.endDate?.split('T')[0] || '', isRecurring: event.isRecurring } : { name: '', type: 'other', color: '#60A5FA', date: '', endDate: '', isRecurring: false }); setEventModal({ open: true, event }); };
  const saveEvent = async () => {
    if (!eventForm.name.trim() || !eventForm.date) return;
    const data = { ...eventForm, date: `${eventForm.date}T00:00:00Z`, endDate: eventForm.endDate ? `${eventForm.endDate}T00:00:00Z` : null };
    if (eventModal.event) {
      const updated = await api.updateEvent({ ...eventModal.event, ...data });
      setEvents(events.map(e => e.id === updated.id ? updated : e));
    } else {
      const created = await api.createEvent(data);
      setEvents([...events, created]);
    }
    setEventModal({ open: false });
  };
  const removeEvent = async (id: number) => { await api.removeEvent(id); setEvents(events.filter(e => e.id !== id)); setEventModal({ open: false }); };

  const addSubtask = async () => {
    if (!newSubtask.trim()) return;
    if (modal.todo) {
      // Editing existing task - create subtask immediately
      const sub = await api.create({ title: newSubtask, parentId: modal.todo.id, tagId: form.tagId });
      setSubtasks([...subtasks, sub]);
      setTodos(todos.map(t => t.id === modal.todo!.id ? { ...t, subtasks: [...t.subtasks, sub] } : t));
    } else {
      // Creating new task - store subtask locally
      setPendingSubtasks([...pendingSubtasks, newSubtask]);
    }
    setNewSubtask('');
  };

  const removePendingSubtask = (index: number) => {
    setPendingSubtasks(pendingSubtasks.filter((_, i) => i !== index));
  };

  const toggleSubtask = async (sub: Todo) => {
    const updated = await api.update({ ...sub, isComplete: !sub.isComplete });
    setSubtasks(subtasks.map(s => s.id === updated.id ? updated : s));
    setTodos(todos.map(t => t.id === modal.todo?.id ? { ...t, subtasks: t.subtasks.map(s => s.id === updated.id ? updated : s) } : t));
  };

  const removeSubtask = async (id: number) => { await api.remove(id); setSubtasks(subtasks.filter(s => s.id !== id)); setTodos(todos.map(t => t.id === modal.todo?.id ? { ...t, subtasks: t.subtasks.filter(s => s.id !== id) } : t)); };

  const toggleComplete = async (todo: Todo, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = await api.update({ ...todo, isComplete: !todo.isComplete });
    setTodos(todos.map(t => t.id === updated.id ? { ...updated, subtasks: t.subtasks, tag: t.tag } : t));
  };

  const handleDragStart = (event: DragStartEvent) => {
    const id = Number(event.active.id);
    setActiveTask(todos.find(t => t.id === id) || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;
    const todoId = Number(active.id);
    const overId = String(over.id);
    const todo = todos.find(t => t.id === todoId);
    if (!todo) return;
    
    // Handle schedule view drops (format: "date|time")
    if (overId.includes('|')) {
      const [targetDate, targetTime] = overId.split('|');
      const updated = await api.update({ ...todo, dueDate: `${targetDate}T00:00:00Z`, startTime: targetTime });
      setTodos(todos.map(t => t.id === updated.id ? { ...updated, subtasks: t.subtasks || [], tag: t.tag } : t));
      return;
    }
    
    const targetDate = overId === 'unscheduled' ? null : overId;
    const currentDate = todo.dueDate?.split('T')[0] || null;
    if (currentDate === targetDate) return;
    const updated = await api.update({ ...todo, dueDate: targetDate ? `${targetDate}T00:00:00Z` : null });
    setTodos(todos.map(t => t.id === updated.id ? { ...updated, subtasks: t.subtasks || [], tag: t.tag } : t));
  };

  // Tag management
  const openTagModal = (tag?: Tag) => { setTagForm(tag ? { name: tag.name, color: tag.color } : { name: '', color: DEFAULT_COLORS[0] }); setTagModal({ open: true, tag }); };
  const saveTag = async () => {
    if (!tagForm.name.trim()) return;
    if (tagModal.tag) {
      const updated = await api.updateTag({ ...tagModal.tag, ...tagForm });
      setTags(tags.map(t => t.id === updated.id ? updated : t));
    } else {
      const created = await api.createTag({ ...tagForm });
      setTags([...tags, created]);
      // Auto-select the new tag if task modal is open
      if (modal.open) setForm(f => ({ ...f, tagId: created.id }));
    }
    setTagModal({ open: false });
  };
  const removeTag = async (id: number) => { await api.removeTag(id); setTags(tags.filter(t => t.id !== id)); if (filter === id) setFilter(null); setTagModal({ open: false }); };

  const Badge = ({ tag }: { tag: Tag | null | undefined }) => tag ? (
    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 6, background: tag.color, color: '#000', textTransform: 'uppercase', letterSpacing: 0.5 }}>{tag.name}</span>
  ) : null;

  const toggleSubtaskFromCard = async (todo: Todo, sub: Todo, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = await api.update({ ...sub, isComplete: !sub.isComplete });
    setTodos(todos.map(t => t.id === todo.id ? { ...t, subtasks: t.subtasks.map(s => s.id === updated.id ? updated : s) } : t));
  };

  const DraggableTaskCard = ({ todo }: { todo: Todo }) => {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: todo.id });
    const style = { transform: CSS.Transform.toString(transform), opacity: isDragging ? 0 : 1, transition: isDragging ? 'none' : 'transform 0.2s, box-shadow 0.2s, opacity 0.15s' };
    const completedCount = todo.subtasks?.filter(s => s.isComplete).length || 0;
    const totalCount = todo.subtasks?.length || 0;
    const tag = todo.tag || getTag(todo.tagId);
    const priority = PRIORITIES.find(p => p.value === todo.priority);
    return (
      <div ref={setNodeRef} style={{ ...style, background: cardBg, borderRadius: 14, padding: 16, marginBottom: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.08)', border: `1px solid ${borderColor}`, position: 'relative', borderLeft: todo.priority > 0 ? `4px solid ${priority?.color}` : undefined }}>
        {tag && <div style={{ position: 'absolute', top: 0, left: todo.priority > 0 ? 12 : 16, right: 16, height: 3, background: tag.color, borderRadius: '0 0 3px 3px', zIndex: 1 }} />}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, paddingTop: tag ? 4 : 0 }}>
          <div onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()} style={{ position: 'relative', zIndex: 20 }}>
            <button onClick={(e) => { e.stopPropagation(); toggleComplete(todo, e); }} style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${tag?.color || '#ddd'}`, background: todo.isComplete ? (tag?.color || '#111') : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s', pointerEvents: 'auto' }}>
              {todo.isComplete && <span style={{ color: '#fff', fontSize: 12, fontWeight: 700 }}>✓</span>}
            </button>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ cursor: 'grab' }} {...listeners} {...attributes} onClick={() => !isDragging && openEdit(todo)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                {tag && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: tag.color, color: '#000', textTransform: 'uppercase', letterSpacing: 0.3 }}>{tag.name}</span>}
                {todo.priority > 0 && <span style={{ fontSize: 9, fontWeight: 600, padding: '2px 5px', borderRadius: 4, background: priority?.color, color: '#fff' }}>{priority?.label}</span>}
                {todo.recurrence && <span style={{ fontSize: 9, padding: '2px 5px', borderRadius: 4, background: '#e0e7ff', color: '#4338ca', display: 'flex', alignItems: 'center', gap: 3 }}><span dangerouslySetInnerHTML={{ __html: Icons.repeat(10) }} /> {todo.recurrence}</span>}
                {todo.location && <span style={{ fontSize: 9, padding: '2px 5px', borderRadius: 4, background: '#dcfce7', color: '#166534', display: 'flex', alignItems: 'center', gap: 3 }}><span dangerouslySetInnerHTML={{ __html: Icons.mapPin(10) }} /> {todo.location.length > 20 ? todo.location.slice(0, 20) + '...' : todo.location}</span>}
              </div>
              <span style={{ fontSize: 15, fontWeight: 600, color: textColor, textDecoration: todo.isComplete ? 'line-through' : 'none', opacity: todo.isComplete ? 0.5 : 1, lineHeight: 1.4 }}>{todo.title}</span>
              {todo.location && (
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(todo.location)}`} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 10, borderRadius: 8, overflow: 'hidden', border: `1px solid ${borderColor}` }}>
                  <img
                    src={`https://maps.googleapis.com/maps/api/staticmap?center=${encodeURIComponent(todo.location)}&zoom=14&size=300x80&scale=2&markers=color:red%7C${encodeURIComponent(todo.location)}&key=${import.meta.env.VITE_GOOGLE_MAPS_KEY || ''}`}
                    alt={todo.location}
                    style={{ width: '100%', height: 80, objectFit: 'cover', display: 'block' }}
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                  <div style={{ padding: '6px 10px', background: darkMode ? '#333' : '#f8f9fa', fontSize: 11, color: mutedColor, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span dangerouslySetInnerHTML={{ __html: Icons.mapPin(12) }} />
                    {todo.location}
                  </div>
                </a>
              )}
            </div>
            {totalCount > 0 && (
              <div style={{ marginTop: 12, background: darkMode ? '#333' : '#f8f9fa', borderRadius: 8, padding: 10 }}>
                <div style={{ fontSize: 11, color: mutedColor, marginBottom: 8, fontWeight: 600 }}>{completedCount}/{totalCount} subtasks</div>
                {todo.subtasks.map(sub => (
                  <div key={sub.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div onPointerDown={e => e.stopPropagation()} style={{ position: 'relative', zIndex: 10 }}>
                      <button onClick={(e) => toggleSubtaskFromCard(todo, sub, e)} style={{ width: 16, height: 16, borderRadius: '50%', border: `1.5px solid ${sub.isComplete ? '#10b981' : '#ccc'}`, background: sub.isComplete ? '#10b981' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                        {sub.isComplete && <span style={{ color: '#fff', fontSize: 9, fontWeight: 700 }}>✓</span>}
                      </button>
                    </div>
                    <span style={{ fontSize: 13, color: sub.isComplete ? '#999' : (darkMode ? '#bbb' : '#444'), textDecoration: sub.isComplete ? 'line-through' : 'none' }}>{sub.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const DragOverlayCard = ({ todo }: { todo: Todo }) => {
    const tag = todo.tag || getTag(todo.tagId);
    return (
      <div style={{ background: '#fff', borderRadius: 14, padding: 16, boxShadow: '0 20px 40px rgba(0,0,0,0.25)', border: '1px solid rgba(0,0,0,0.04)', position: 'relative', width: 260, transform: 'rotate(3deg)' }}>
        {tag && <div style={{ position: 'absolute', top: 0, left: 16, right: 16, height: 3, background: tag.color, borderRadius: '0 0 3px 3px' }} />}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, paddingTop: tag ? 4 : 0 }}>
          <div style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${tag?.color || '#ddd'}`, background: todo.isComplete ? (tag?.color || '#111') : 'transparent', flexShrink: 0 }} />
          <div>
            {tag && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: tag.color, color: '#000', textTransform: 'uppercase' }}>{tag.name}</span>}
            <div style={{ fontSize: 15, fontWeight: 600, color: '#1a1a1a', marginTop: 4 }}>{todo.title}</div>
          </div>
        </div>
      </div>
    );
  };

  const ProgressRing = ({ completed, total }: { completed: number; total: number }) => {
    const pct = total > 0 ? (completed / total) * 100 : 0;
    const r = 10, c = 2 * Math.PI * r;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <svg width="24" height="24" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="12" cy="12" r={r} fill="none" stroke="#e5e7eb" strokeWidth="3" />
          <circle cx="12" cy="12" r={r} fill="none" stroke={pct === 100 ? '#10b981' : '#3b82f6'} strokeWidth="3" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} strokeLinecap="round" />
        </svg>
        <span style={{ fontSize: 12, color: '#666', fontWeight: 500 }}>{completed}/{total}</span>
      </div>
    );
  };

  const DayColumn = ({ date, label, isToday }: { date: string; label: string; isToday: boolean }) => {
    const tasks = getTasksForDay(date);
    const completed = tasks.filter(t => t.isComplete).length;
    const { setNodeRef, isOver } = useDroppable({ id: date });
    return (
      <div ref={setNodeRef} style={{ minWidth: 280, background: isOver ? '#e0f2fe' : isToday ? '#fff' : '#fafafa', borderRadius: 16, padding: 16, border: isOver ? '2px dashed #3b82f6' : isToday ? '2px solid #111' : '1px solid #eee', transition: 'all 0.2s ease' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600 }}>{label}</h3>
            {tasks.length > 0 && <ProgressRing completed={completed} total={tasks.length} />}
          </div>
          <button onClick={() => openNew(date)} style={{ width: 28, height: 28, borderRadius: '50%', background: '#f3f4f6', border: 'none', cursor: 'pointer', fontSize: 18 }}>+</button>
        </div>
        {tasks.map(t => <DraggableTaskCard key={t.id} todo={t} />)}
        {!tasks.length && <div style={{ color: '#aaa', fontSize: 13, textAlign: 'center', padding: 20 }}>No tasks</div>}
      </div>
    );
  };

  const UnscheduledColumn = () => {
    const { setNodeRef, isOver } = useDroppable({ id: 'unscheduled' });
    return (
      <div ref={setNodeRef} style={{ minWidth: 280, background: isOver ? '#fef3c7' : '#f5f5f5', borderRadius: 16, padding: 16, border: isOver ? '2px dashed #f59e0b' : '1px solid #eee', transition: 'all 0.2s ease' }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16, color: '#666' }}>Unscheduled</h3>
        {unscheduled.map(t => <DraggableTaskCard key={t.id} todo={t} />)}
        {!unscheduled.length && <div style={{ color: '#aaa', fontSize: 13, textAlign: 'center', padding: 20 }}>Drop here</div>}
      </div>
    );
  };

  const CalendarView = () => {
    const monthDays = getMonthDays(calMonth.year, calMonth.month);
    const monthName = new Date(calMonth.year, calMonth.month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const todayStr = toDateStr(new Date());
    const prevMonth = () => setCalMonth(m => m.month === 0 ? { year: m.year - 1, month: 11 } : { ...m, month: m.month - 1 });
    const nextMonth = () => setCalMonth(m => m.month === 11 ? { year: m.year + 1, month: 0 } : { ...m, month: m.month + 1 });

    const CalendarCell = ({ day, dateStr }: { day: Date; dateStr: string }) => {
      const { setNodeRef, isOver } = useDroppable({ id: dateStr });
      const dayTasks = getTasksForDay(dateStr);
      const isToday = dateStr === todayStr;
      return (
        <div ref={setNodeRef} style={{ background: isOver ? '#e0f2fe' : isToday ? '#fffbeb' : '#fff', minHeight: 100, padding: 6, position: 'relative', transition: 'background 0.2s' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: isToday ? 700 : 500, color: isToday ? '#111' : '#666', background: isToday ? '#fbbf24' : 'transparent', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{day.getDate()}</span>
            <button onClick={() => openNew(dateStr)} style={{ width: 18, height: 18, borderRadius: '50%', background: '#f3f4f6', border: 'none', cursor: 'pointer', fontSize: 12, opacity: 0.6 }}>+</button>
          </div>
          <div style={{ maxHeight: 70, overflow: 'auto' }}>
            {dayTasks.slice(0, 3).map(t => <CalendarTaskPill key={t.id} todo={t} />)}
            {dayTasks.length > 3 && <div style={{ fontSize: 10, color: '#999', paddingLeft: 6 }}>+{dayTasks.length - 3} more</div>}
          </div>
        </div>
      );
    };

    const CalendarTaskPill = ({ todo }: { todo: Todo }) => {
      const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: todo.id });
      const tag = todo.tag || getTag(todo.tagId);
      return (
        <div ref={setNodeRef} {...listeners} {...attributes}
          style={{ fontSize: 11, padding: '3px 6px', marginBottom: 2, borderRadius: 4, background: tag?.color || '#f3f4f6', cursor: 'grab', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: isDragging ? 0.3 : 1, textDecoration: todo.isComplete ? 'line-through' : 'none', transform: CSS.Transform.toString(transform), transition: isDragging ? 'none' : 'transform 0.15s' }}
          onClick={() => !isDragging && openEdit(todo)}>
          {todo.title}
        </div>
      );
    };

    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          <button onClick={prevMonth} style={{ background: '#f3f4f6', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 16 }}>←</button>
          <h2 style={{ fontSize: 18, fontWeight: 600, minWidth: 180, textAlign: 'center' }}>{monthName}</h2>
          <button onClick={nextMonth} style={{ background: '#f3f4f6', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 16 }}>→</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 1, background: '#eee', borderRadius: 12, overflow: 'hidden' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} style={{ background: '#f9fafb', padding: '10px 8px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: '#666' }}>{d}</div>
          ))}
          {monthDays.map((day, i) => {
            if (!day) return <div key={i} style={{ background: '#fafafa', minHeight: 100 }} />;
            return <CalendarCell key={i} day={day} dateStr={toDateStr(day)} />;
          })}
        </div>
      </div>
    );
  };

  const ScheduleView = () => {
    const timeSlots = Array.from({ length: 24 * 4 }, (_, i) => {
      const h = Math.floor(i / 4);
      const m = (i % 4) * 15;
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    });
    const scheduleDays = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(parseLocalDate(scheduleDate), i);
      return { date: toDateStr(d), label: d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }), isToday: toDateStr(d) === toDateStr(new Date()) };
    });
    const prevWeek = () => setScheduleDate(toDateStr(addDays(parseLocalDate(scheduleDate), -7)));
    const nextWeek = () => setScheduleDate(toDateStr(addDays(parseLocalDate(scheduleDate), 7)));
    const goToday = () => setScheduleDate(toDateStr(new Date()));

    const getTasksAtTime = (date: string, time: string) => filtered.filter(t => t.dueDate?.split('T')[0] === date && t.startTime === time);
    const getTaskHeight = (duration: number) => Math.max(duration / 15 * 20, 20);

    const TimeSlotCell = ({ date, time }: { date: string; time: string }) => {
      const { setNodeRef, isOver } = useDroppable({ id: `${date}|${time}` });
      const tasks = getTasksAtTime(date, time);
      return (
        <div ref={setNodeRef} onClick={() => openNew(date, time)} style={{ height: 20, borderBottom: time.endsWith(':00') ? '1px solid #e5e7eb' : '1px solid #f3f4f6', background: isOver ? '#e0f2fe' : 'transparent', cursor: 'pointer', position: 'relative', transition: 'background 0.15s' }}>
          {tasks.map(t => {
            const tag = t.tag || getTag(t.tagId);
            return (
              <ScheduleTaskBlock key={t.id} todo={t} tag={tag} height={getTaskHeight(t.duration)} />
            );
          })}
        </div>
      );
    };

    const ScheduleTaskBlock = ({ todo, tag, height }: { todo: Todo; tag: Tag | null | undefined; height: number }) => {
      const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: todo.id });
      return (
        <div ref={setNodeRef} {...listeners} {...attributes} onClick={e => { e.stopPropagation(); if (!isDragging) openEdit(todo); }}
          style={{ position: 'absolute', left: 2, right: 2, top: 0, height, background: tag?.color || '#e5e7eb', borderRadius: 4, padding: '2px 6px', fontSize: 11, fontWeight: 500, overflow: 'hidden', cursor: 'grab', zIndex: 10, opacity: isDragging ? 0 : 1, boxShadow: '0 1px 3px rgba(0,0,0,0.1)', transform: CSS.Transform.toString(transform), transition: isDragging ? 'none' : 'transform 0.15s' }}>
          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{todo.title}</div>
          {height > 30 && <div style={{ fontSize: 10, opacity: 0.7 }}>{to12Hour(todo.startTime || '')} · {todo.duration}m</div>}
        </div>
      );
    };

    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <button onClick={prevWeek} style={{ background: '#f3f4f6', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 16 }}>←</button>
          <button onClick={goToday} style={{ background: '#f3f4f6', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 13, fontWeight: 500 }}>Today</button>
          <button onClick={nextWeek} style={{ background: '#f3f4f6', border: 'none', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 16 }}>→</button>
          <span style={{ fontSize: 16, fontWeight: 600, marginLeft: 8 }}>{parseLocalDate(scheduleDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '60px repeat(7, 1fr)', background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', overflow: 'hidden' }}>
          <div style={{ background: '#f9fafb' }} />
          {scheduleDays.map(d => (
            <div key={d.date} style={{ padding: '12px 8px', textAlign: 'center', background: d.isToday ? '#fef3c7' : '#f9fafb', borderLeft: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 12, color: '#666' }}>{d.label.split(' ')[0]}</div>
              <div style={{ fontSize: 18, fontWeight: d.isToday ? 700 : 500, color: d.isToday ? '#111' : '#333' }}>{d.label.split(' ')[1]}</div>
            </div>
          ))}
          {/* All-day tasks row */}
          <div style={{ fontSize: 10, color: '#999', padding: '4px 8px', textAlign: 'right', background: '#fafafa', borderBottom: '1px solid #e5e7eb' }}>All day</div>
          {scheduleDays.map(d => {
            const allDayTasks = filtered.filter(t => t.dueDate?.split('T')[0] === d.date && !t.startTime);
            return (
              <div key={`allday-${d.date}`} style={{ background: '#fafafa', borderLeft: '1px solid #e5e7eb', borderBottom: '1px solid #e5e7eb', padding: 4, minHeight: 28 }}>
                {allDayTasks.map(t => {
                  const tag = t.tag || getTag(t.tagId);
                  return (
                    <div key={t.id} onClick={() => openEdit(t)} style={{ fontSize: 11, padding: '2px 6px', marginBottom: 2, borderRadius: 4, background: tag?.color || '#e5e7eb', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
                  );
                })}
              </div>
            );
          })}
          <div style={{ maxHeight: 600, overflow: 'auto', display: 'contents' }}>
            {timeSlots.filter((_, i) => i >= 24 && i < 84).map(time => (
              <div key={time} style={{ display: 'contents' }}>
                <div style={{ fontSize: 11, color: '#999', padding: '0 8px', textAlign: 'right', height: 20, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', borderTop: time.endsWith(':00') ? '1px solid #e5e7eb' : 'none' }}>
                  {time.endsWith(':00') && to12Hour(time)}
                </div>
                {scheduleDays.map(d => <TimeSlotCell key={`${d.date}-${time}`} date={d.date} time={time} />)}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const selectedTag = getTag(form.tagId);
  const bg = darkMode ? '#1a1a1a' : '#fafafa';
  const cardBg = darkMode ? '#262626' : '#fff';
  const borderColor = darkMode ? '#333' : '#eee';
  const textColor = darkMode ? '#e5e5e5' : '#1a1a1a';
  const mutedColor = darkMode ? '#888' : '#666';

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: bg }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 40, height: 40, border: '3px solid #e5e7eb', borderTopColor: '#111', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
          <div style={{ fontSize: 15, color: mutedColor, fontWeight: 500 }}>Loading tasks...</div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: bg }}>
      {/* Navbar */}
      <nav style={{ background: '#111', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ color: '#fff', fontSize: 20, fontWeight: 700, letterSpacing: -0.5 }}>TMT</div>
        <div style={{ position: 'relative' }}>
          {user ? (
            <>
              <button onClick={() => setUserMenu(!userMenu)} style={{ width: 36, height: 36, borderRadius: '50%', background: user.avatarUrl ? `url(${user.avatarUrl}) center/cover` : '#3b82f6', border: 'none', cursor: 'pointer', color: '#fff', fontWeight: 600, fontSize: 14 }}>
                {!user.avatarUrl && user.name.charAt(0).toUpperCase()}
              </button>
              {userMenu && (
                <div style={{ position: 'absolute', right: 0, top: 44, background: cardBg, borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.15)', minWidth: 200, overflow: 'hidden', border: `1px solid ${borderColor}` }}>
                  <div style={{ padding: '16px', borderBottom: `1px solid ${borderColor}` }}>
                    <div style={{ fontWeight: 600, color: textColor }}>{user.name}</div>
                    <div style={{ fontSize: 13, color: mutedColor }}>{user.email}</div>
                  </div>
                  <button onClick={() => setDarkMode(!darkMode)} style={{ width: '100%', padding: '12px 16px', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: textColor }}>
                    <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                    <span style={{ fontSize: 18 }}>{darkMode ? '☀️' : '🌙'}</span>
                  </button>
                  <button onClick={logout} style={{ width: '100%', padding: '12px 16px', background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: '#ef4444' }}>Logout</button>
                </div>
              )}
            </>
          ) : (
            <button onClick={() => setAuthModal('login')} style={{ padding: '8px 16px', background: '#fff', color: '#111', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 500 }}>Sign In</button>
          )}
        </div>
      </nav>

      <div style={{ display: 'flex', minHeight: 'calc(100vh - 60px)' }}>
      {/* Sidebar */}
      <div style={{ width: 220, background: cardBg, borderRight: `1px solid ${borderColor}`, padding: 20, display: 'flex', flexDirection: 'column' }}>
        <button onClick={() => openNew()} style={{ width: '100%', padding: '12px 16px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 600, marginBottom: 24 }}>+ New Task</button>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: mutedColor }}>TAGS</span>
          <button onClick={() => openTagModal()} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: mutedColor }}>+</button>
        </div>
        
        <button onClick={() => setFilter(null)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: !filter ? (darkMode ? '#333' : '#f3f4f6') : 'transparent', border: 'none', borderRadius: 8, cursor: 'pointer', width: '100%', textAlign: 'left', marginBottom: 4 }}>
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'linear-gradient(135deg, #F6C744, #F5A572, #C5E17A, #C4A8E0, #5DD3E8)' }} />
          <span style={{ fontSize: 14, fontWeight: filter === null ? 600 : 400, color: textColor }}>All Tasks</span>
        </button>
        
        {tags.map(tag => (
          <div key={tag.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button onClick={() => setFilter(filter === tag.id ? null : tag.id)}
              style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: filter === tag.id ? '#f3f4f6' : 'transparent', border: 'none', borderRadius: 8, cursor: 'pointer', textAlign: 'left' }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: tag.color }} />
              <span style={{ fontSize: 14, fontWeight: filter === tag.id ? 600 : 400 }}>{tag.name}</span>
            </button>
            <button onClick={() => openTagModal(tag)} style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.4, fontSize: 12 }}>✎</button>
          </div>
        ))}
        
        {tags.length === 0 && <div style={{ fontSize: 13, color: '#999', padding: 12, textAlign: 'center' }}>No tags yet. Click + to create one.</div>}
      </div>

      {/* Main */}
      <div style={{ flex: 1, padding: 32, overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h1 style={{ fontSize: 28, fontWeight: 700 }}>Tasks</h1>
          <div style={{ display: 'flex', gap: 4, background: '#f3f4f6', borderRadius: 8, padding: 4 }}>
            <button onClick={() => setView('days')} style={{ padding: '8px 14px', background: view === 'days' ? '#fff' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: view === 'days' ? 600 : 400, fontSize: 13, boxShadow: view === 'days' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}>Days</button>
            <button onClick={() => setView('schedule')} style={{ padding: '8px 14px', background: view === 'schedule' ? '#fff' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: view === 'schedule' ? 600 : 400, fontSize: 13, boxShadow: view === 'schedule' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}>Schedule</button>
            <button onClick={() => setView('calendar')} style={{ padding: '8px 14px', background: view === 'calendar' ? '#fff' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: view === 'calendar' ? 600 : 400, fontSize: 13, boxShadow: view === 'calendar' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}>Calendar</button>
          </div>
        </div>
        {filter && <div style={{ marginBottom: 24 }}><Badge tag={getTag(filter)} /></div>}
        
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          {view === 'days' ? (
            <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 16 }}>
              {days.map(d => <DayColumn key={d.date} {...d} />)}
              <UnscheduledColumn />
            </div>
          ) : view === 'schedule' ? (
            <ScheduleView />
          ) : (
            <CalendarView />
          )}
          <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
            {activeTask ? <DragOverlayCard todo={activeTask} /> : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Task Modal */}
      {modal.open && (
        <div className="modal-overlay" onClick={() => setModal({ open: false })}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ background: selectedTag?.color || '#f5f5f5', maxWidth: 720, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Badge tag={selectedTag} />
              <button onClick={() => setModal({ open: false })} style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(0,0,0,0.1)', border: 'none', cursor: 'pointer', fontSize: 18 }}>×</button>
            </div>

            <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="What needs to be done?" autoFocus
              style={{ width: '100%', fontSize: 24, fontWeight: 700, border: 'none', outline: 'none', background: 'transparent', marginBottom: 16 }} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 12, marginBottom: 16 }}>
              <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)' }}>TAG</span>
                  <button onClick={() => openTagModal()} style={{ background: 'rgba(0,0,0,0.1)', border: 'none', borderRadius: 4, width: 20, height: 20, cursor: 'pointer', fontSize: 14, lineHeight: 1 }}>+</button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button onClick={() => setForm({ ...form, tagId: null })} style={{ padding: '6px 10px', background: form.tagId === null ? 'rgba(0,0,0,0.1)' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}>None</button>
                  {tags.map(tag => (
                    <button key={tag.id} onClick={() => setForm({ ...form, tagId: tag.id })}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', background: form.tagId === tag.id ? 'rgba(0,0,0,0.1)' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: tag.color }} />
                      <span style={{ fontSize: 13, fontWeight: form.tagId === tag.id ? 600 : 400 }}>{tag.name}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px', minWidth: 140 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)', marginBottom: 8 }}>DUE DATE</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} style={{ border: 'none', background: 'transparent', fontSize: 14, outline: 'none', width: '100%' }} />
                  {form.dueDate && <button onClick={() => setForm({ ...form, dueDate: '' })} style={{ background: 'none', border: 'none', cursor: 'pointer', opacity: 0.5 }}>×</button>}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px', minWidth: 180 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)', marginBottom: 8 }}>TIME & DURATION</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <select value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} style={{ border: 'none', background: 'transparent', fontSize: 13, outline: 'none', cursor: 'pointer' }}>
                    <option value="">No time</option>
                    {Array.from({ length: 24 * 4 }, (_, i) => { const h = Math.floor(i / 4); const m = (i % 4) * 15; const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`; return { value: time, label: to12Hour(time) }; }).map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <select value={form.duration} onChange={e => setForm({ ...form, duration: Number(e.target.value) })} style={{ border: 'none', background: 'transparent', fontSize: 13, outline: 'none', cursor: 'pointer' }}>
                    {[15, 30, 45, 60, 90, 120, 180, 240].map(d => <option key={d} value={d}>{d}m</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span dangerouslySetInnerHTML={{ __html: Icons.mapPin(14) }} style={{ opacity: 0.5 }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)' }}>LOCATION</span>
              </div>
              <input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Add location (e.g. Coffee Shop, 123 Main St)"
                style={{ width: '100%', padding: '10px 12px', border: 'none', borderRadius: 8, fontSize: 14, background: 'rgba(255,255,255,0.8)' }} />
              {form.location && (
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(form.location)}`} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8, fontSize: 12, color: '#3b82f6', textDecoration: 'none' }}>
                  <span dangerouslySetInnerHTML={{ __html: Icons.mapPin(12) }} /> View on Google Maps
                </a>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)', marginBottom: 8 }}>PRIORITY</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {PRIORITIES.map(p => (
                    <button key={p.value} onClick={() => setForm({ ...form, priority: p.value })}
                      style={{ flex: 1, padding: '8px 4px', background: form.priority === p.value ? p.color : 'rgba(0,0,0,0.05)', color: form.priority === p.value ? '#fff' : '#666', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)', marginBottom: 8 }}>REPEAT</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => setForm({ ...form, recurrence: '' })}
                    style={{ padding: '8px 10px', background: !form.recurrence ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.05)', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 11, fontWeight: form.recurrence ? 400 : 600 }}>None</button>
                  {RECURRENCES.map(r => (
                    <button key={r} onClick={() => setForm({ ...form, recurrence: r })}
                      style={{ padding: '8px 10px', background: form.recurrence === r ? '#4338ca' : 'rgba(0,0,0,0.05)', color: form.recurrence === r ? '#fff' : '#666', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 11, fontWeight: form.recurrence === r ? 600 : 400, textTransform: 'capitalize' }}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 10, padding: '12px 14px', marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'rgba(0,0,0,0.5)' }}>EVENT</span>
                <button onClick={() => openEventModal()} style={{ background: 'rgba(0,0,0,0.1)', border: 'none', borderRadius: 4, width: 20, height: 20, cursor: 'pointer', fontSize: 14, lineHeight: 1 }}>+</button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button onClick={() => setForm({ ...form, eventId: null })} style={{ padding: '6px 10px', background: form.eventId === null ? 'rgba(0,0,0,0.1)' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}>None</button>
                {events.map(ev => {
                  const evType = EVENT_TYPES.find(t => t.value === ev.type);
                  return (
                    <button key={ev.id} onClick={() => setForm({ ...form, eventId: ev.id })}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', background: form.eventId === ev.id ? 'rgba(0,0,0,0.1)' : 'transparent', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
                      <span dangerouslySetInnerHTML={{ __html: Icons[evType?.icon as keyof typeof Icons]?.(14) || '' }} />
                      <span style={{ fontSize: 13, fontWeight: form.eventId === ev.id ? 600 : 400 }}>{ev.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.6)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <Editor content={form.content} onChange={content => setForm({ ...form, content })} placeholder="Add description, notes, links..." />
            </div>

            <div style={{ background: 'rgba(255,255,255,0.5)', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>Subtasks</span>
                {(subtasks.length + pendingSubtasks.length) > 0 && (
                  <span style={{ fontSize: 12, opacity: 0.6 }}>
                    {modal.todo ? `${subtasks.filter(s => s.isComplete).length}/${subtasks.length}` : `${pendingSubtasks.length} pending`}
                  </span>
                )}
              </div>
              {/* Existing subtasks (when editing) */}
              {subtasks.map(s => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                  <button onClick={() => toggleSubtask(s)} style={{ width: 18, height: 18, borderRadius: '50%', border: '2px solid rgba(0,0,0,0.3)', background: s.isComplete ? '#111' : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {s.isComplete && <span style={{ color: '#fff', fontSize: 10 }}>✓</span>}
                  </button>
                  <span style={{ flex: 1, fontSize: 14, textDecoration: s.isComplete ? 'line-through' : 'none', opacity: s.isComplete ? 0.5 : 1 }}>{s.title}</span>
                  <button onClick={() => removeSubtask(s.id)} style={{ border: 'none', background: 'none', opacity: 0.4, cursor: 'pointer', fontSize: 16 }}>×</button>
                </div>
              ))}
              {/* Pending subtasks (when creating) */}
              {pendingSubtasks.map((title, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                  <span style={{ width: 18, height: 18, borderRadius: '50%', border: '2px solid rgba(0,0,0,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
                  <span style={{ flex: 1, fontSize: 14 }}>{title}</span>
                  <button onClick={() => removePendingSubtask(i)} style={{ border: 'none', background: 'none', opacity: 0.4, cursor: 'pointer', fontSize: 16 }}>×</button>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8, marginTop: subtasks.length || pendingSubtasks.length ? 12 : 0 }}>
                <input value={newSubtask} onChange={e => setNewSubtask(e.target.value)} onKeyDown={e => e.key === 'Enter' && addSubtask()}
                  placeholder="Add a subtask..." style={{ flex: 1, padding: '10px 12px', border: 'none', borderRadius: 8, fontSize: 14, background: 'rgba(255,255,255,0.8)' }} />
                <button onClick={addSubtask} style={{ padding: '10px 16px', background: 'rgba(0,0,0,0.1)', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 500 }}>Add</button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
              <div>{modal.todo && <button onClick={() => confirmDelete(modal.todo!)} style={{ padding: '12px 20px', background: 'rgba(220,38,38,0.1)', color: '#dc2626', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Delete</button>}</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setModal({ open: false })} style={{ padding: '12px 24px', background: 'rgba(0,0,0,0.1)', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Cancel</button>
                <button onClick={save} style={{ padding: '12px 24px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>{modal.todo ? 'Save Changes' : 'Create Task'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tag Modal */}
      {tagModal.open && (
        <div className="modal-overlay" onClick={() => setTagModal({ open: false })}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>{tagModal.tag ? 'Edit Tag' : 'New Tag'}</h2>
            
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>NAME</label>
              <input value={tagForm.name} onChange={e => setTagForm({ ...tagForm, name: e.target.value })} placeholder="e.g. Work, Home, School..."
                style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} autoFocus />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>COLOR</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {DEFAULT_COLORS.map(color => (
                  <button key={color} onClick={() => setTagForm({ ...tagForm, color })}
                    style={{ width: 36, height: 36, borderRadius: 8, background: color, border: tagForm.color === color ? '3px solid #111' : '3px solid transparent', cursor: 'pointer' }} />
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
              <div>{tagModal.tag && <button onClick={() => removeTag(tagModal.tag!.id)} style={{ padding: '12px 20px', background: '#fee', color: '#c00', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Delete</button>}</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setTagModal({ open: false })} style={{ padding: '12px 24px', background: '#f3f4f6', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Cancel</button>
                <button onClick={saveTag} style={{ padding: '12px 24px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Event Modal */}
      {eventModal.open && (
        <div className="modal-overlay" onClick={() => setEventModal({ open: false })}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>{eventModal.event ? 'Edit Event' : 'New Event'}</h2>
            
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>NAME</label>
              <input value={eventForm.name} onChange={e => setEventForm({ ...eventForm, name: e.target.value })} placeholder="e.g. Mom's Birthday, Christmas..."
                style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} autoFocus />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>TYPE</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {EVENT_TYPES.map(t => (
                  <button key={t.value} onClick={() => setEventForm({ ...eventForm, type: t.value, color: t.color })}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', background: eventForm.type === t.value ? t.color : '#f3f4f6', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13, fontWeight: eventForm.type === t.value ? 600 : 400 }}>
                    <span dangerouslySetInnerHTML={{ __html: Icons[t.icon as keyof typeof Icons](14) }} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>DATE</label>
                <input type="date" value={eventForm.date} onChange={e => setEventForm({ ...eventForm, date: e.target.value })}
                  style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>END DATE (optional)</label>
                <input type="date" value={eventForm.endDate} onChange={e => setEventForm({ ...eventForm, endDate: e.target.value })}
                  style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} />
              </div>
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input type="checkbox" checked={eventForm.isRecurring} onChange={e => setEventForm({ ...eventForm, isRecurring: e.target.checked })} style={{ width: 18, height: 18 }} />
                <span style={{ fontSize: 14 }}>Repeats annually (e.g. birthdays, holidays)</span>
              </label>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
              <div>{eventModal.event && <button onClick={() => removeEvent(eventModal.event!.id)} style={{ padding: '12px 20px', background: '#fee', color: '#c00', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Delete</button>}</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setEventModal({ open: false })} style={{ padding: '12px 24px', background: '#f3f4f6', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Cancel</button>
                <button onClick={saveEvent} style={{ padding: '12px 24px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {authModal && (
        <div className="modal-overlay" onClick={() => setAuthModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>{authModal === 'login' ? 'Welcome back' : 'Create account'}</h2>
            <p style={{ color: '#666', marginBottom: 24 }}>{authModal === 'login' ? 'Sign in to your account' : 'Get started with TMT'}</p>
            
            {authError && <div style={{ background: '#fee', color: '#c00', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>{authError}</div>}
            
            {authModal === 'register' && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>NAME</label>
                <input value={authForm.name} onChange={e => setAuthForm({ ...authForm, name: e.target.value })} placeholder="Your name"
                  style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} />
              </div>
            )}
            
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>EMAIL</label>
              <input type="email" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} placeholder="you@example.com"
                style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} autoFocus />
            </div>
            
            <div style={{ marginBottom: 24 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#666', display: 'block', marginBottom: 6 }}>PASSWORD</label>
              <input type="password" value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} placeholder="••••••••"
                style={{ width: '100%', padding: '12px 14px', border: '1px solid #ddd', borderRadius: 8, fontSize: 14 }} />
            </div>
            
            <button onClick={() => handleAuth(authModal)} style={{ width: '100%', padding: '14px', background: '#111', color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 600, fontSize: 15, marginBottom: 16 }}>
              {authModal === 'login' ? 'Sign In' : 'Create Account'}
            </button>
            
            <div style={{ textAlign: 'center', fontSize: 14, color: '#666' }}>
              {authModal === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button onClick={() => { setAuthModal(authModal === 'login' ? 'register' : 'login'); setAuthError(''); }} style={{ background: 'none', border: 'none', color: '#3b82f6', cursor: 'pointer', fontWeight: 500 }}>
                {authModal === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Recurring Task Modal */}
      {deleteModal.open && deleteModal.todo && (
        <div className="modal-overlay" onClick={() => setDeleteModal({ open: false })}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Delete Recurring Task</h2>
            <p style={{ color: '#666', marginBottom: 24 }}>This task is part of a recurring series. What would you like to delete?</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button onClick={() => remove(deleteModal.todo!.id)} style={{ padding: '14px', background: '#f3f4f6', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500, textAlign: 'left' }}>
                <div style={{ fontWeight: 600 }}>Only this task</div>
                <div style={{ fontSize: 13, color: '#666' }}>Delete just this occurrence</div>
              </button>
              <button onClick={() => removeAllRecurring(deleteModal.todo!.recurrenceGroupId!)} style={{ padding: '14px', background: '#fee2e2', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 500, textAlign: 'left' }}>
                <div style={{ fontWeight: 600, color: '#dc2626' }}>All recurring tasks</div>
                <div style={{ fontSize: 13, color: '#666' }}>Delete all tasks in this series</div>
              </button>
              <button onClick={() => setDeleteModal({ open: false })} style={{ padding: '12px', background: 'none', border: '1px solid #ddd', borderRadius: 10, cursor: 'pointer', fontWeight: 500 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
