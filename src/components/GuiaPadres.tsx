import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Upload, BookOpen, HelpCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAdminMedia } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface GuideItem {
  id: number;
  titulo: string;
  categoria?: string | null;
  autor?: string | null;
  fecha?: string | null;
  estado?: string | null;
  contenido?: string | null;
  imagen_url?: string | null;
}

interface FaqItem {
  id: string;
  question_number: number;
  category: string;
  category_slug: string;
  target_role?: string | null;
  question: string;
  answer: string;
  is_active: boolean;
}

export function GuiaPadres() {
  const [tab, setTab] = useState<'guias' | 'faqs'>('guias');
  const [guides, setGuides] = useState<GuideItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [showGuideModal, setShowGuideModal] = useState(false);
  const [editingGuide, setEditingGuide] = useState<GuideItem | null>(null);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [gRes, fRes] = await Promise.all([
        supabase.from('guia_padres').select('*').order('created_at', { ascending: false }),
        supabase.from('faqs').select('*').order('question_number', { ascending: true }),
      ]);
      if (gRes.error) throw gRes.error;
      setGuides(gRes.data || []);
      if (!fRes.error) setFaqs(fRes.data || []);
    } catch (err: any) {
      showToast('error', `Error al cargar datos: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSaveGuide = async (payload: Partial<GuideItem>) => {
    try {
      if (editingGuide) {
        const { data, error } = await supabase
          .from('guia_padres')
          .update(payload)
          .eq('id', editingGuide.id)
          .select()
          .single();
        if (error) throw error;
        setGuides((prev) => prev.map((g) => (g.id === editingGuide.id ? data : g)));
        showToast('success', 'Artículo actualizado.');
      } else {
        const { data, error } = await supabase.from('guia_padres').insert([payload]).select().single();
        if (error) throw error;
        setGuides((prev) => [data, ...prev]);
        showToast('success', 'Artículo creado.');
      }
      setShowGuideModal(false);
      setEditingGuide(null);
    } catch (err: any) {
      showToast('error', `Error al guardar artículo: ${err.message}`);
    }
  };

  const handleDeleteGuide = async (g: GuideItem) => {
    if (!window.confirm(`¿Eliminar "${g.titulo}"?`)) return;
    try {
      const { error } = await supabase.from('guia_padres').delete().eq('id', g.id);
      if (error) throw error;
      setGuides((prev) => prev.filter((x) => x.id !== g.id));
      showToast('success', 'Artículo eliminado.');
    } catch (err: any) {
      showToast('error', `Error al eliminar: ${err.message}`);
    }
  };

  const handleSaveFaq = async (payload: Partial<FaqItem>) => {
    try {
      if (editingFaq) {
        const { data, error } = await supabase
          .from('faqs')
          .update(payload)
          .eq('id', editingFaq.id)
          .select()
          .single();
        if (error) throw error;
        setFaqs((prev) => prev.map((f) => (f.id === editingFaq.id ? data : f)));
        showToast('success', 'FAQ actualizada.');
      } else {
        const { data, error } = await supabase.from('faqs').insert([payload]).select().single();
        if (error) throw error;
        setFaqs((prev) => [...prev, data].sort((a, b) => a.question_number - b.question_number));
        showToast('success', 'FAQ creada.');
      }
      setShowFaqModal(false);
      setEditingFaq(null);
    } catch (err: any) {
      showToast('error', `Error al guardar FAQ: ${err.message}`);
    }
  };

  const handleDeleteFaq = async (f: FaqItem) => {
    if (!window.confirm(`¿Eliminar la pregunta #${f.question_number}?`)) return;
    try {
      const { error } = await supabase.from('faqs').delete().eq('id', f.id);
      if (error) throw error;
      setFaqs((prev) => prev.filter((x) => x.id !== f.id));
      showToast('success', 'FAQ eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar FAQ: ${err.message}`);
    }
  };

  const filteredGuides = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return guides;
    return guides.filter(
      (g) =>
        (g.titulo || '').toLowerCase().includes(q) ||
        (g.categoria || '').toLowerCase().includes(q) ||
        (g.autor || '').toLowerCase().includes(q)
    );
  }, [guides, searchTerm]);

  const filteredFaqs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [faqs, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Guía para Padres y FAQs</h2>
          <p className="text-sm text-gray-500 mt-1">
            Artículos formativos (`guia_padres`) y preguntas frecuentes en vivo de la app y Luntu Genius (`faqs`).
          </p>
        </div>
        {tab === 'guias' ? (
          <button
            type="button"
            onClick={() => {
              setEditingGuide(null);
              setShowGuideModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
          >
            <Plus className="w-4 h-4" /> Nuevo Artículo
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingFaq(null);
              setShowFaqModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
          >
            <Plus className="w-4 h-4" /> Nueva FAQ
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setTab('guias')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                tab === 'guias' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
              }`}
            >
              <BookOpen className="w-4 h-4" /> Guía Padres ({guides.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('faqs')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                tab === 'faqs' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
              }`}
            >
              <HelpCircle className="w-4 h-4" /> FAQs App ({faqs.length})
            </button>
          </div>

          <div className="relative w-full md:w-72">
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
        ) : tab === 'guias' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Artículo</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Autor</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredGuides.map((g) => (
                  <tr key={g.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {g.imagen_url && (
                          <img
                            src={g.imagen_url}
                            alt={g.titulo}
                            className="w-10 h-10 rounded-lg object-cover border shrink-0"
                          />
                        )}
                        <span className="font-medium text-gray-900 line-clamp-1 max-w-[240px]">
                          {g.titulo}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600">{g.categoria || '-'}</td>
                    <td className="py-3 px-4 text-gray-600">{g.autor || '-'}</td>
                    <td className="py-3 px-4 text-xs text-gray-500">{g.fecha || '-'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          g.estado === 'Publicado'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {g.estado || 'Borrador'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingGuide(g);
                            setShowGuideModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteGuide(g)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredGuides.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No hay artículos registrados.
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
                  <th className="py-3 px-4 w-14">#</th>
                  <th className="py-3 px-4">Pregunta / Respuesta</th>
                  <th className="py-3 px-4">Categoría</th>
                  <th className="py-3 px-4">Rol</th>
                  <th className="py-3 px-4">Activa</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredFaqs.map((f) => (
                  <tr key={f.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-mono text-xs text-gray-500">{f.question_number}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900 line-clamp-1 max-w-[360px]">{f.question}</div>
                      <div className="text-xs text-gray-500 line-clamp-1 max-w-[360px]">{f.answer}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-600">{f.category}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                        {f.target_role || 'Todos'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          f.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {f.is_active ? 'Sí' : 'No'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingFaq(f);
                            setShowFaqModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteFaq(f)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredFaqs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No hay FAQs registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showGuideModal && (
        <GuideModal
          initialData={editingGuide}
          onClose={() => {
            setShowGuideModal(false);
            setEditingGuide(null);
          }}
          onSave={handleSaveGuide}
        />
      )}

      {showFaqModal && (
        <FaqModal
          initialData={editingFaq}
          nextNumber={(faqs.reduce((m, f) => Math.max(m, f.question_number || 0), 0) || 0) + 1}
          onClose={() => {
            setShowFaqModal(false);
            setEditingFaq(null);
          }}
          onSave={handleSaveFaq}
        />
      )}
    </div>
  );
}

function GuideModal({
  initialData,
  onClose,
  onSave,
}: {
  initialData: GuideItem | null;
  onClose: () => void;
  onSave: (payload: Partial<GuideItem>) => Promise<void>;
}) {
  const [titulo, setTitulo] = useState(initialData?.titulo || '');
  const [categoria, setCategoria] = useState(initialData?.categoria || 'Nutrición');
  const [autor, setAutor] = useState(initialData?.autor || 'Equipo LUNTU');
  const [fecha, setFecha] = useState(initialData?.fecha || new Date().toISOString().slice(0, 10));
  const [estado, setEstado] = useState(initialData?.estado || 'Publicado');
  const [imagenUrl, setImagenUrl] = useState(initialData?.imagen_url || '');
  const [contenido, setContenido] = useState(initialData?.contenido || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminMedia(file, 'guias');
      setImagenUrl(url);
    } catch (err: any) {
      alert(`Error al subir imagen: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    setSaving(true);
    await onSave({
      titulo: titulo.trim(),
      categoria: categoria.trim(),
      autor: autor.trim(),
      fecha,
      estado,
      imagen_url: imagenUrl.trim() || null,
      contenido: contenido.trim() || null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Artículo' : 'Nuevo Artículo'}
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
            form="guide-form"
            disabled={saving || uploading || !titulo.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="guide-form" onSubmit={handleSubmit} className="space-y-4">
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Categoría</label>
            <input
              type="text"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Autor</label>
            <input
              type="text"
              value={autor}
              onChange={(e) => setAutor(e.target.value)}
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
            <label className="block text-sm font-medium text-gray-700 mb-1">Imagen</label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium cursor-pointer hover:bg-gray-50 shrink-0">
                <Upload className="w-3.5 h-3.5" /> {uploading ? '...' : 'Subir'}
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
              </label>
              <input
                type="url"
                value={imagenUrl}
                onChange={(e) => setImagenUrl(e.target.value)}
                placeholder="URL..."
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contenido</label>
          <textarea
            rows={5}
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}

function FaqModal({
  initialData,
  nextNumber,
  onClose,
  onSave,
}: {
  initialData: FaqItem | null;
  nextNumber: number;
  onClose: () => void;
  onSave: (payload: Partial<FaqItem>) => Promise<void>;
}) {
  const [questionNumber, setQuestionNumber] = useState(
    (initialData?.question_number ?? nextNumber).toString()
  );
  const [category, setCategory] = useState(initialData?.category || 'General');
  const [targetRole, setTargetRole] = useState(initialData?.target_role || 'Todos');
  const [question, setQuestion] = useState(initialData?.question || '');
  const [answer, setAnswer] = useState(initialData?.answer || '');
  const [isActive, setIsActive] = useState(initialData?.is_active !== false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setSaving(true);
    const slug = category
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');
    await onSave({
      question_number: parseInt(questionNumber, 10) || nextNumber,
      category: category.trim() || 'General',
      category_slug: slug || 'general',
      target_role: targetRole,
      question: question.trim(),
      answer: answer.trim(),
      is_active: isActive,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar FAQ' : 'Nueva FAQ'}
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
            form="faq-form"
            disabled={saving || !question.trim() || !answer.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="faq-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Número #</label>
            <input
              type="number"
              min={1}
              value={questionNumber}
              onChange={(e) => setQuestionNumber(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Categoría</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rol Destino</label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="Todos">Todos</option>
              <option value="Padres">Padres</option>
              <option value="Atleta">Atleta</option>
              <option value="Entrenador">Entrenador</option>
              <option value="Usuario">Usuario</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Pregunta *</label>
          <input
            type="text"
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Respuesta *</label>
          <textarea
            rows={4}
            required
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="rounded text-indigo-600"
          />
          Activa en la app y en Luntu Genius
        </label>
      </form>
    </Modal>
  );
}
