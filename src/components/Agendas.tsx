import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Calendar,
  Clock,
  MapPin,
  Edit2,
  Trash2,
  CheckSquare,
  Bell,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface CoachEvent {
  id: string;
  coach_id?: string | null;
  title: string;
  type?: string | null;
  date_label?: string | null;
  time_label?: string | null;
  location?: string | null;
  description?: string | null;
  notify_parents?: boolean;
  is_published?: boolean;
  coaches?: { name: string } | null;
}

interface CoachTask {
  id: string;
  coach_id?: string | null;
  title: string;
  description?: string | null;
  deadline?: string | null;
  type?: string | null;
  status?: string | null;
  coaches?: { name: string } | null;
}

export function Agendas() {
  const [section, setSection] = useState<'eventos' | 'tareas'>('eventos');
  const [events, setEvents] = useState<CoachEvent[]>([]);
  const [tasks, setTasks] = useState<CoachTask[]>([]);
  const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);
  const [rsvpCounts, setRsvpCounts] = useState<Record<string, { confirmed: number; declined: number; pending: number }>>({});
  const [taskAssignCounts, setTaskAssignCounts] = useState<Record<string, number>>({});

  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('Todos');
  const [searchTerm, setSearchTerm] = useState('');

  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CoachEvent | null>(null);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<CoachTask | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [evRes, taskRes, coachRes, rsvpRes, taRes] = await Promise.all([
        supabase.from('coach_events').select('*, coaches(name)').order('created_at', { ascending: false }),
        supabase.from('coach_tasks').select('*, coaches(name)').order('created_at', { ascending: false }),
        supabase.from('coaches').select('id, name').order('name', { ascending: true }),
        supabase.from('event_confirmations').select('event_id, status'),
        supabase.from('task_assignments').select('task_id, status'),
      ]);

      if (evRes.error) throw evRes.error;
      setEvents((evRes.data as any[]) || []);
      if (!taskRes.error) setTasks((taskRes.data as any[]) || []);
      if (!coachRes.error) setCoaches((coachRes.data as any[]) || []);

      const rMap: Record<string, { confirmed: number; declined: number; pending: number }> = {};
      (rsvpRes.data || []).forEach((r: any) => {
        if (!rMap[r.event_id]) rMap[r.event_id] = { confirmed: 0, declined: 0, pending: 0 };
        if (r.status === 'confirmed') rMap[r.event_id].confirmed += 1;
        else if (r.status === 'declined') rMap[r.event_id].declined += 1;
        else rMap[r.event_id].pending += 1;
      });
      setRsvpCounts(rMap);

      const tMap: Record<string, number> = {};
      (taRes.data || []).forEach((t: any) => {
        tMap[t.task_id] = (tMap[t.task_id] || 0) + 1;
      });
      setTaskAssignCounts(tMap);
    } catch (err: any) {
      showToast('error', `Error al cargar agendas: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const eventTypes = useMemo(() => {
    const set = new Set<string>(['Entrenamiento', 'Partido', 'Torneo', 'Entrenador', 'Club', 'Colegio']);
    events.forEach((e) => {
      if (e.type) set.add(e.type);
    });
    return ['Todos', ...Array.from(set)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((e) => {
      const matchesType = typeFilter === 'Todos' || e.type === typeFilter;
      const matchesSearch =
        !q ||
        (e.title || '').toLowerCase().includes(q) ||
        (e.location || '').toLowerCase().includes(q) ||
        (e.coaches?.name || '').toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [events, typeFilter, searchTerm]);

  const filteredTasks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.coaches?.name || '').toLowerCase().includes(q)
    );
  }, [tasks, searchTerm]);

  const handleSaveEvent = async (payload: Partial<CoachEvent>) => {
    try {
      if (editingEvent) {
        const { data, error } = await supabase
          .from('coach_events')
          .update(payload)
          .eq('id', editingEvent.id)
          .select('*, coaches(name)')
          .single();
        if (error) throw error;
        setEvents((prev) => prev.map((e) => (e.id === editingEvent.id ? (data as any) : e)));
        showToast('success', 'Evento actualizado.');
      } else {
        const { data, error } = await supabase
          .from('coach_events')
          .insert([{ ...payload, created_at: new Date().toISOString() }])
          .select('*, coaches(name)')
          .single();
        if (error) throw error;
        setEvents((prev) => [data as any, ...prev]);
        showToast('success', 'Evento creado.');
      }
      setShowEventModal(false);
      setEditingEvent(null);
    } catch (err: any) {
      showToast('error', `Error al guardar evento: ${err.message}`);
    }
  };

  const handleDeleteEvent = async (ev: CoachEvent) => {
    if (!window.confirm(`¿Eliminar el evento "${ev.title}"?`)) return;
    try {
      const { error } = await supabase.from('coach_events').delete().eq('id', ev.id);
      if (error) throw error;
      setEvents((prev) => prev.filter((e) => e.id !== ev.id));
      showToast('success', 'Evento eliminado.');
    } catch (err: any) {
      showToast('error', `Error al eliminar evento: ${err.message}`);
    }
  };

  const handleSaveTask = async (payload: Partial<CoachTask>) => {
    try {
      if (editingTask) {
        const { data, error } = await supabase
          .from('coach_tasks')
          .update(payload)
          .eq('id', editingTask.id)
          .select('*, coaches(name)')
          .single();
        if (error) throw error;
        setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? (data as any) : t)));
        showToast('success', 'Tarea actualizada.');
      } else {
        const { data, error } = await supabase
          .from('coach_tasks')
          .insert([{ ...payload, created_at: new Date().toISOString() }])
          .select('*, coaches(name)')
          .single();
        if (error) throw error;
        setTasks((prev) => [data as any, ...prev]);
        showToast('success', 'Tarea creada.');
      }
      setShowTaskModal(false);
      setEditingTask(null);
    } catch (err: any) {
      showToast('error', `Error al guardar tarea: ${err.message}`);
    }
  };

  const handleDeleteTask = async (task: CoachTask) => {
    if (!window.confirm(`¿Eliminar la tarea "${task.title}"?`)) return;
    try {
      const { error } = await supabase.from('coach_tasks').delete().eq('id', task.id);
      if (error) throw error;
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      showToast('success', 'Tarea eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar tarea: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Agendas y Tareas</h2>
          <p className="text-sm text-gray-500 mt-1">
            Eventos deportivos con confirmaciones RSVP (`coach_events`) y tareas de entrenamiento (`coach_tasks`).
          </p>
        </div>
        {section === 'eventos' ? (
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setShowEventModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
          >
            <Plus className="w-4 h-4" /> Nuevo Evento
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setShowTaskModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
          >
            <Plus className="w-4 h-4" /> Nueva Tarea
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setSection('eventos')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                  section === 'eventos' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <Calendar className="w-4 h-4" /> Eventos ({events.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('tareas')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                  section === 'tareas' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <CheckSquare className="w-4 h-4" /> Tareas ({tasks.length})
              </button>
            </div>

            {section === 'eventos' && (
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              >
                {eventTypes.map((t) => (
                  <option key={t} value={t}>
                    Tipo: {t}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Cargando...</div>
        ) : section === 'eventos' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Evento</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Fecha / Hora</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Ubicación / Coach</th>
                  <th className="py-3 px-4">RSVP / Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredEvents.map((ev) => {
                  const rsvp = rsvpCounts[ev.id] || { confirmed: 0, declined: 0, pending: 0 };
                  return (
                    <tr key={ev.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900">{ev.title}</div>
                        {ev.notify_parents && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 mt-0.5">
                            <Bell className="w-3 h-3" /> Notifica padres
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                          {ev.type || 'Evento'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" /> {ev.date_label || '-'}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Clock className="w-3.5 h-3.5 text-gray-400" /> {ev.time_label || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-gray-600">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{ev.location || '-'}</span>
                        </div>
                        <div className="text-gray-400 mt-0.5">{ev.coaches?.name || 'Sin coach'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full font-medium ${
                              ev.is_published !== false
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {ev.is_published !== false ? 'Publicado' : 'Oculto'}
                          </span>
                          {(rsvp.confirmed > 0 || rsvp.declined > 0 || rsvp.pending > 0) && (
                            <span className="text-gray-500">
                              ✓{rsvp.confirmed} · ✕{rsvp.declined} · ?{rsvp.pending}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar"
                            onClick={() => {
                              setEditingEvent(ev);
                              setShowEventModal(true);
                            }}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Eliminar"
                            onClick={() => handleDeleteEvent(ev)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEvents.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No hay eventos registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Tarea</th>
                  <th className="py-3 px-4">Entrenador</th>
                  <th className="py-3 px-4">Fecha Límite</th>
                  <th className="py-3 px-4">Asignados</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredTasks.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{t.title}</div>
                      {t.description && (
                        <div className="text-xs text-gray-500 truncate max-w-[260px]">{t.description}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-gray-600">{t.coaches?.name || '-'}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">{t.deadline || '-'}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-gray-400" /> {taskAssignCounts[t.id] || 0}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          t.status === 'active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {t.status || 'active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingTask(t);
                            setShowTaskModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteTask(t)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredTasks.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No hay tareas registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showEventModal && (
        <EventFormModal
          initialData={editingEvent}
          coaches={coaches}
          onClose={() => {
            setShowEventModal(false);
            setEditingEvent(null);
          }}
          onSave={handleSaveEvent}
        />
      )}

      {showTaskModal && (
        <TaskFormModal
          initialData={editingTask}
          coaches={coaches}
          onClose={() => {
            setShowTaskModal(false);
            setEditingTask(null);
          }}
          onSave={handleSaveTask}
        />
      )}
    </div>
  );
}

function EventFormModal({
  initialData,
  coaches,
  onClose,
  onSave,
}: {
  initialData: CoachEvent | null;
  coaches: { id: string; name: string }[];
  onClose: () => void;
  onSave: (payload: Partial<CoachEvent>) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [type, setType] = useState(initialData?.type || 'Entrenamiento');
  const [coachId, setCoachId] = useState(initialData?.coach_id || '');
  const [dateLabel, setDateLabel] = useState(initialData?.date_label || '');
  const [timeLabel, setTimeLabel] = useState(initialData?.time_label || '');
  const [location, setLocation] = useState(initialData?.location || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [notifyParents, setNotifyParents] = useState(initialData?.notify_parents !== false);
  const [isPublished, setIsPublished] = useState(initialData?.is_published !== false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    await onSave({
      title: title.trim(),
      type,
      coach_id: coachId || null,
      date_label: dateLabel.trim() || null,
      time_label: timeLabel.trim() || null,
      location: location.trim() || null,
      description: description.trim() || null,
      notify_parents: notifyParents,
      is_published: isPublished,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Evento' : 'Nuevo Evento'}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="event-form"
            disabled={saving || !title.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="event-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Título del Evento *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="Entrenamiento">Entrenamiento</option>
              <option value="Partido">Partido</option>
              <option value="Torneo">Torneo</option>
              <option value="Reunión">Reunión</option>
              <option value="Entrenador">Entrenador</option>
              <option value="Club">Club</option>
              <option value="Colegio">Colegio</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha (texto o YYYY-MM-DD)</label>
            <input
              type="text"
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              placeholder="2026-05-20 o Sábado 18"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Hora</label>
            <input
              type="text"
              value={timeLabel}
              onChange={(e) => setTimeLabel(e.target.value)}
              placeholder="16:00"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Entrenador</label>
            <select
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Sin asignar</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="rounded text-indigo-600"
            />
            Publicado en la app
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyParents}
              onChange={(e) => setNotifyParents(e.target.checked)}
              className="rounded text-indigo-600"
            />
            Notificar a padres
          </label>
        </div>
      </form>
    </Modal>
  );
}

function TaskFormModal({
  initialData,
  coaches,
  onClose,
  onSave,
}: {
  initialData: CoachTask | null;
  coaches: { id: string; name: string }[];
  onClose: () => void;
  onSave: (payload: Partial<CoachTask>) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [deadline, setDeadline] = useState(initialData?.deadline || '');
  const [type, setType] = useState(initialData?.type || 'entrenamiento');
  const [status, setStatus] = useState(initialData?.status || 'active');
  const [coachId, setCoachId] = useState(initialData?.coach_id || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    await onSave({
      title: title.trim(),
      description: description.trim() || null,
      deadline: deadline.trim() || null,
      type,
      status,
      coach_id: coachId || null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Tarea' : 'Nueva Tarea'}
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="task-form"
            disabled={saving || !title.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Entrenador</label>
            <select
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Sin asignar</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="active">Activa</option>
              <option value="completed">Completada</option>
              <option value="archived">Archivada</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha Límite</label>
            <input
              type="text"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              placeholder="2026-06-01"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
            <input
              type="text"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
