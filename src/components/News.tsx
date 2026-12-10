import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAdminMedia } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface NewsItem {
  id: number;
  title: string;
  tag?: string | null;
  source?: string | null;
  content?: string | null;
  image_url?: string | null;
  time_ago?: string | null;
  created_at?: string | null;
}

export function News() {
  const [newsList, setNewsList] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingNews, setEditingNews] = useState<NewsItem | null>(null);
  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchNews();
  }, []);

  async function fetchNews() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('news')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setNewsList(data || []);
    } catch (err: any) {
      showToast('error', `Error al cargar noticias: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async (payload: Partial<NewsItem>) => {
    try {
      if (editingNews) {
        const { data, error } = await supabase
          .from('news')
          .update(payload)
          .eq('id', editingNews.id)
          .select()
          .single();
        if (error) throw error;
        setNewsList((prev) => prev.map((n) => (n.id === editingNews.id ? data : n)));
        showToast('success', 'Noticia actualizada.');
      } else {
        const { data, error } = await supabase.from('news').insert([payload]).select().single();
        if (error) throw error;
        setNewsList((prev) => [data, ...prev]);
        showToast('success', 'Noticia publicada.');
      }
      setShowModal(false);
      setEditingNews(null);
    } catch (err: any) {
      showToast('error', `Error al guardar noticia: ${err.message}`);
    }
  };

  const handleDelete = async (item: NewsItem) => {
    if (!window.confirm(`¿Eliminar la noticia "${item.title}"?`)) return;
    try {
      const { error } = await supabase.from('news').delete().eq('id', item.id);
      if (error) throw error;
      setNewsList((prev) => prev.filter((n) => n.id !== item.id));
      showToast('success', 'Noticia eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar noticia: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return newsList;
    return newsList.filter(
      (n) =>
        (n.title || '').toLowerCase().includes(q) ||
        (n.tag || '').toLowerCase().includes(q) ||
        (n.source || '').toLowerCase().includes(q)
    );
  }, [newsList, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Noticias (LUNTU News)</h2>
          <p className="text-sm text-gray-500 mt-1">
            Artículos y novedades publicados en la pestaña de Noticias de la app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingNews(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
        >
          <Plus className="w-4 h-4" /> Nueva Noticia
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por título, etiqueta o fuente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <span className="text-xs font-medium text-gray-500">{filtered.length} noticias</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Noticia</th>
                <th className="py-3 px-4">Etiqueta</th>
                <th className="py-3 px-4">Fuente</th>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">Cargando noticias...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">No hay noticias registradas.</td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.title}
                            className="w-12 h-9 rounded-lg object-cover border border-gray-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-9 rounded-lg bg-gray-100 shrink-0" />
                        )}
                        <span className="font-medium text-gray-900 line-clamp-1 max-w-[280px]">
                          {item.title}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                        {item.tag || 'General'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{item.source || '-'}</td>
                    <td className="py-3 px-4 text-xs text-gray-500">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleDateString('es-ES')
                        : item.time_ago || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingNews(item);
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
        <NewsModal
          initialData={editingNews}
          onClose={() => {
            setShowModal(false);
            setEditingNews(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function NewsModal({
  initialData,
  onClose,
  onSave,
}: {
  initialData: NewsItem | null;
  onClose: () => void;
  onSave: (payload: Partial<NewsItem>) => Promise<void>;
}) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [tag, setTag] = useState(initialData?.tag || 'Deportes');
  const [source, setSource] = useState(initialData?.source || 'LUNTU Editorial');
  const [content, setContent] = useState(initialData?.content || '');
  const [imageUrl, setImageUrl] = useState(initialData?.image_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminMedia(file, 'news');
      setImageUrl(url);
    } catch (err: any) {
      alert(`Error al subir imagen: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    await onSave({
      title: title.trim(),
      tag: tag.trim() || 'General',
      source: source.trim() || 'LUNTU',
      content: content.trim() || null,
      image_url: imageUrl.trim() || null,
      time_ago: initialData?.time_ago || 'Reciente',
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Noticia' : 'Nueva Noticia'}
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
            form="news-form"
            disabled={saving || uploading || !title.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="news-form" onSubmit={handleSubmit} className="space-y-4">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Etiqueta</label>
            <input
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fuente</label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Imagen de Portada</label>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Subiendo...' : 'Subir a Storage'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="O pegar URL..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          {imageUrl && (
            <img src={imageUrl} alt="Preview" className="mt-2 h-28 w-48 object-cover rounded-lg border" />
          )}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contenido</label>
          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
