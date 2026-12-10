import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Upload, ExternalLink, Copy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAdminMedia } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Entrevista {
  id: number;
  titulo: string;
  entrevistado: string;
  fecha?: string | null;
  video_url?: string | null;
  estado?: string | null;
  portada_url?: string | null;
  contenido?: string | null;
}

export function Entrevistas() {
  const [entrevistas, setEntrevistas] = useState<Entrevista[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Entrevista | null>(null);
  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchEntrevistas();
  }, []);

  async function fetchEntrevistas() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('entrevistas')
        .select('*')
        .order('fecha', { ascending: false });
      if (error) throw error;
      setEntrevistas(data || []);
    } catch (err: any) {
      showToast('error', `Error al cargar entrevistas: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async (payload: Partial<Entrevista>) => {
    try {
      if (editing) {
        const { data, error } = await supabase
          .from('entrevistas')
          .update(payload)
          .eq('id', editing.id)
          .select()
          .single();
        if (error) throw error;
        setEntrevistas((prev) => prev.map((e) => (e.id === editing.id ? data : e)));
        showToast('success', 'Entrevista actualizada.');
      } else {
        const { data, error } = await supabase
          .from('entrevistas')
          .insert([payload])
          .select()
          .single();
        if (error) throw error;
        setEntrevistas((prev) => [data, ...prev]);
        showToast('success', 'Entrevista creada.');
      }
      setShowModal(false);
      setEditing(null);
    } catch (err: any) {
      showToast('error', `Error al guardar entrevista: ${err.message}`);
    }
  };

  const handleDelete = async (item: Entrevista) => {
    if (!window.confirm(`¿Eliminar la entrevista "${item.titulo}"?`)) return;
    try {
      const { error } = await supabase.from('entrevistas').delete().eq('id', item.id);
      if (error) throw error;
      setEntrevistas((prev) => prev.filter((e) => e.id !== item.id));
      showToast('success', 'Entrevista eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar entrevista: ${err.message}`);
    }
  };

  const handleCopyLink = (url?: string | null) => {
    if (!url) {
      showToast('error', 'Esta entrevista no tiene enlace de video.');
      return;
    }
    navigator.clipboard?.writeText(url);
    showToast('success', 'Enlace de video copiado al portapapeles.');
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return entrevistas;
    return entrevistas.filter(
      (e) =>
        (e.titulo || '').toLowerCase().includes(q) ||
        (e.entrevistado || '').toLowerCase().includes(q)
    );
  }, [entrevistas, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Entrevistas</h2>
          <p className="text-sm text-gray-500 mt-1">
            Gestión de entrevistas editoriales, portadas en Storage y enlaces de video.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
        >
          <Plus className="w-4 h-4" /> Nueva Entrevista
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por título o entrevistado..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <span className="text-xs font-medium text-gray-500">{filtered.length} entrevistas</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Entrevista</th>
                <th className="py-3 px-4">Entrevistado</th>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Video</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">Cargando entrevistas...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">No hay entrevistas registradas.</td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {item.portada_url && (
                          <img
                            src={item.portada_url}
                            alt={item.titulo}
                            className="w-12 h-9 rounded-lg object-cover border shrink-0"
                          />
                        )}
                        <span className="font-medium text-gray-900 line-clamp-1 max-w-[240px]">
                          {item.titulo}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">{item.entrevistado}</td>
                    <td className="py-3 px-4 text-xs text-gray-500">{item.fecha || '-'}</td>
                    <td className="py-3 px-4">
                      {item.video_url ? (
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={item.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                          >
                            Ver <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            title="Copiar enlace"
                            onClick={() => handleCopyLink(item.video_url)}
                            className="text-gray-400 hover:text-gray-700"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Sin video</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          item.estado === 'Publicado'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {item.estado || 'Borrador'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditing(item);
                            setShowModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDelete(item)}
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
        <EntrevistaModal
          initialData={editing}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function EntrevistaModal({
  initialData,
  onClose,
  onSave,
}: {
  initialData: Entrevista | null;
  onClose: () => void;
  onSave: (payload: Partial<Entrevista>) => Promise<void>;
}) {
  const [titulo, setTitulo] = useState(initialData?.titulo || '');
  const [entrevistado, setEntrevistado] = useState(initialData?.entrevistado || '');
  const [fecha, setFecha] = useState(initialData?.fecha || new Date().toISOString().slice(0, 10));
  const [videoUrl, setVideoUrl] = useState(initialData?.video_url || '');
  const [estado, setEstado] = useState(initialData?.estado || 'Publicado');
  const [portadaUrl, setPortadaUrl] = useState(initialData?.portada_url || '');
  const [contenido, setContenido] = useState(initialData?.contenido || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminMedia(file, 'entrevistas');
      setPortadaUrl(url);
    } catch (err: any) {
      alert(`Error al subir portada: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !entrevistado.trim()) return;
    setSaving(true);
    await onSave({
      titulo: titulo.trim(),
      entrevistado: entrevistado.trim(),
      fecha,
      video_url: videoUrl.trim() || null,
      estado,
      portada_url: portadaUrl.trim() || null,
      contenido: contenido.trim() || null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Entrevista' : 'Nueva Entrevista'}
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
            form="entrevista-form"
            disabled={saving || uploading || !titulo.trim() || !entrevistado.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="entrevista-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Entrevistado *</label>
            <input
              type="text"
              required
              value={entrevistado}
              onChange={(e) => setEntrevistado(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="Publicado">Publicado</option>
              <option value="Borrador">Borrador</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">URL de Video</label>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Portada</label>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium cursor-pointer hover:bg-gray-50 shrink-0">
              <Upload className="w-3.5 h-3.5" /> {uploading ? 'Subiendo...' : 'Subir'}
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </label>
            <input
              type="url"
              value={portadaUrl}
              onChange={(e) => setPortadaUrl(e.target.value)}
              placeholder="O pegar URL..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contenido / Resumen</label>
          <textarea
            rows={4}
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
