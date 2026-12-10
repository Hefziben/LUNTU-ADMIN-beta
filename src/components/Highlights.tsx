import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Play,
  Edit2,
  Trash2,
  Eye,
  Heart,
  Globe,
  CheckCircle,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Highlight {
  id: string;
  athlete_id?: string | null;
  title?: string | null;
  url: string;
  description?: string | null;
  views?: string | null;
  likes?: string | null;
  date_label?: string | null;
  is_public?: boolean;
  status?: string | null;
  athletes?: { name: string; disciplines?: { label: string } | null } | null;
}

export function Highlights() {
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [athletes, setAthletes] = useState<{ id: string; name: string }[]>([]);
  const [supportsCount, setSupportsCount] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending' | 'rejected'>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingHighlight, setEditingHighlight] = useState<Highlight | null>(null);
  const [previewVideo, setPreviewVideo] = useState<Highlight | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [vidRes, athRes, supRes] = await Promise.all([
        supabase
          .from('athlete_videos')
          .select('*, athletes(name, disciplines(label))')
          .order('created_at', { ascending: false }),
        supabase.from('athletes').select('id, name').order('name', { ascending: true }),
        supabase.from('video_supports').select('video_id'),
      ]);
      if (vidRes.error) throw vidRes.error;
      setHighlights((vidRes.data as any[]) || []);
      if (!athRes.error) setAthletes((athRes.data as any[]) || []);
      const sMap: Record<string, number> = {};
      (supRes.data || []).forEach((s: any) => {
        sMap[s.video_id] = (sMap[s.video_id] || 0) + 1;
      });
      setSupportsCount(sMap);
    } catch (err: any) {
      showToast('error', `Error al cargar highlights: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async (payload: Partial<Highlight>) => {
    try {
      if (editingHighlight) {
        const { data, error } = await supabase
          .from('athlete_videos')
          .update(payload)
          .eq('id', editingHighlight.id)
          .select('*, athletes(name, disciplines(label))')
          .single();
        if (error) throw error;
        setHighlights((prev) => prev.map((h) => (h.id === editingHighlight.id ? (data as any) : h)));
        showToast('success', 'Highlight actualizado.');
      } else {
        const { data, error } = await supabase
          .from('athlete_videos')
          .insert([payload])
          .select('*, athletes(name, disciplines(label))')
          .single();
        if (error) throw error;
        setHighlights((prev) => [data as any, ...prev]);
        showToast('success', 'Highlight creado.');
      }
      setShowModal(false);
      setEditingHighlight(null);
    } catch (err: any) {
      showToast('error', `Error al guardar highlight: ${err.message}`);
    }
  };

  const handleUpdateField = async (h: Highlight, patch: Partial<Highlight>, msg: string) => {
    try {
      const { error } = await supabase.from('athlete_videos').update(patch).eq('id', h.id);
      if (error) throw error;
      setHighlights((prev) => prev.map((item) => (item.id === h.id ? { ...item, ...patch } : item)));
      showToast('success', msg);
    } catch (err: any) {
      showToast('error', `Error al actualizar video: ${err.message}`);
    }
  };

  const handleDelete = async (h: Highlight) => {
    if (!window.confirm(`¿Eliminar el highlight "${h.title || 'Sin título'}"?`)) return;
    try {
      const { error } = await supabase.from('athlete_videos').delete().eq('id', h.id);
      if (error) throw error;
      setHighlights((prev) => prev.filter((x) => x.id !== h.id));
      showToast('success', 'Highlight eliminado.');
    } catch (err: any) {
      showToast('error', `Error al eliminar highlight: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return highlights.filter((h) => {
      const matchesStatus = statusFilter === 'all' || (h.status || 'approved') === statusFilter;
      const matchesSearch =
        !q ||
        (h.title || '').toLowerCase().includes(q) ||
        (h.athletes?.name || '').toLowerCase().includes(q) ||
        (h.description || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [highlights, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Highlights y Shorts</h2>
          <p className="text-sm text-gray-500 mt-1">
            Moderación, visibilidad pública y vista previa de videos deportivos (`athlete_videos`).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingHighlight(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
        >
          <Plus className="w-4 h-4" /> Nuevo Highlight
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'approved', label: 'Aprobados' },
                { id: 'pending', label: 'Pendientes' },
                { id: 'rejected', label: 'Rechazados' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                  statusFilter === f.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por título o deportista..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Video</th>
                <th className="py-3 px-4">Deportista</th>
                <th className="py-3 px-4">Métricas</th>
                <th className="py-3 px-4">Estado / Visibilidad</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">Cargando videos...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">No se encontraron highlights.</td>
                </tr>
              ) : (
                filtered.map((h) => (
                  <tr key={h.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewVideo(h)}
                          title="Ver video"
                          className="w-12 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center hover:bg-indigo-600 transition-colors shrink-0"
                        >
                          <Play className="w-4 h-4 fill-current" />
                        </button>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 truncate max-w-[220px]">
                            {h.title || 'Sin título'}
                          </div>
                          <div className="text-xs text-gray-400 truncate max-w-[220px]">
                            {h.date_label || h.url}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{h.athletes?.name || 'Sin asignar'}</div>
                      <div className="text-xs text-gray-500">{h.athletes?.disciplines?.label || ''}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-600">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5 text-gray-400" /> {h.views || '0'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-rose-400" />{' '}
                          {supportsCount[h.id] || h.likes || '0'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                            (h.status || 'approved') === 'approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : h.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {h.status || 'approved'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateField(
                              h,
                              { is_public: !(h.is_public !== false) },
                              h.is_public !== false ? 'Video marcado como privado.' : 'Video marcado como público.'
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border ${
                            h.is_public !== false
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-gray-50 text-gray-500 border-gray-200'
                          }`}
                        >
                          <Globe className="w-3 h-3" />
                          {h.is_public !== false ? 'Público' : 'Privado'}
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {h.status !== 'approved' && (
                          <button
                            type="button"
                            title="Aprobar video"
                            onClick={() => handleUpdateField(h, { status: 'approved' }, 'Video aprobado.')}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        {h.status !== 'rejected' && (
                          <button
                            type="button"
                            title="Rechazar video"
                            onClick={() => handleUpdateField(h, { status: 'rejected' }, 'Video rechazado.')}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingHighlight(h);
                            setShowModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDelete(h)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <HighlightModal
          initialData={editingHighlight}
          athletes={athletes}
          onClose={() => {
            setShowModal(false);
            setEditingHighlight(null);
          }}
          onSave={handleSave}
        />
      )}

      {previewVideo && (
        <Modal
          onClose={() => setPreviewVideo(null)}
          title={previewVideo.title || 'Vista previa del Highlight'}
          subtitle={previewVideo.athletes?.name || undefined}
          size="lg"
          footer={
            <a
              href={previewVideo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              Abrir enlace original <ExternalLink className="w-4 h-4" />
            </a>
          }
        >
          <div className="space-y-3">
            {previewVideo.url.includes('iframe.mediadelivery.net') || previewVideo.url.includes('youtube.com/embed') ? (
              <iframe
                src={previewVideo.url}
                title={previewVideo.title || 'Video'}
                className="w-full aspect-video rounded-lg border border-gray-200 bg-black"
                allowFullScreen
              />
            ) : (
              <video
                src={previewVideo.url}
                controls
                className="w-full max-h-[420px] rounded-lg bg-black"
              />
            )}
            {previewVideo.description && (
              <p className="text-sm text-gray-600">{previewVideo.description}</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function HighlightModal({
  initialData,
  athletes,
  onClose,
  onSave,
}: {
  initialData: Highlight | null;
  athletes: { id: string; name: string }[];
  onClose: () => void;
  onSave: (payload: Partial<Highlight>) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [url, setUrl] = useState(initialData?.url || '');
  const [athleteId, setAthleteId] = useState(initialData?.athlete_id || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [status, setStatus] = useState(initialData?.status || 'approved');
  const [isPublic, setIsPublic] = useState(initialData?.is_public !== false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    setSaving(true);
    await onSave({
      title: title.trim(),
      url: url.trim(),
      athlete_id: athleteId || null,
      description: description.trim() || null,
      status,
      is_public: isPublic,
      date_label: initialData?.date_label || new Date().toLocaleDateString('es-ES'),
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Highlight' : 'Nuevo Highlight'}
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
            form="highlight-form"
            disabled={saving || !title.trim() || !url.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="highlight-form" onSubmit={handleSubmit} className="space-y-4">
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
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">URL del Video *</label>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Deportista</label>
            <select
              value={athleteId}
              onChange={(e) => setAthleteId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Sin asignar</option>
              {athletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Moderación</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="approved">Aprobado</option>
              <option value="pending">Pendiente</option>
              <option value="rejected">Rechazado</option>
            </select>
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
        <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="rounded text-indigo-600"
          />
          Visible en feed público de Shorts
        </label>
      </form>
    </Modal>
  );
}
