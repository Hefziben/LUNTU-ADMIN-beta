import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Trophy, Sliders } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Discipline {
  id: string;
  label: string;
  icon_name?: string | null;
  color?: string | null;
  light_color?: string | null;
  text_color?: string | null;
  metrics_config?: { categories?: { name: string; metrics: string[] }[] } | null;
}

const COLOR_PRESETS = [
  { label: 'Índigo', color: 'bg-indigo-600', light_color: 'bg-indigo-50', text_color: 'text-indigo-700' },
  { label: 'Esmeralda', color: 'bg-emerald-600', light_color: 'bg-emerald-50', text_color: 'text-emerald-700' },
  { label: 'Naranja', color: 'bg-orange-500', light_color: 'bg-orange-50', text_color: 'text-orange-700' },
  { label: 'Azul', color: 'bg-blue-600', light_color: 'bg-blue-50', text_color: 'text-blue-700' },
  { label: 'Rosa', color: 'bg-rose-600', light_color: 'bg-rose-50', text_color: 'text-rose-700' },
  { label: 'Violeta', color: 'bg-violet-600', light_color: 'bg-violet-50', text_color: 'text-violet-700' },
];

export function Disciplinas() {
  const [disciplinas, setDisciplinas] = useState<Discipline[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingDisciplina, setEditingDisciplina] = useState<Discipline | null>(null);
  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchDisciplinas();
  }, []);

  async function fetchDisciplinas() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('disciplines')
        .select('*')
        .order('label', { ascending: true });
      if (error) throw error;
      setDisciplinas(data || []);
    } catch (err: any) {
      showToast('error', `Error al cargar disciplinas: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleDelete = async (disc: Discipline) => {
    if (!window.confirm(`¿Eliminar la disciplina "${disc.label}"?`)) return;
    try {
      const { error } = await supabase.from('disciplines').delete().eq('id', disc.id);
      if (error) throw error;
      setDisciplinas((prev) => prev.filter((d) => d.id !== disc.id));
      showToast('success', 'Disciplina eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar disciplina: ${err.message}`);
    }
  };

  const handleSave = async (payload: Discipline) => {
    try {
      if (editingDisciplina) {
        const { data, error } = await supabase
          .from('disciplines')
          .update({
            label: payload.label,
            icon_name: payload.icon_name,
            color: payload.color,
            light_color: payload.light_color,
            text_color: payload.text_color,
            metrics_config: payload.metrics_config,
          })
          .eq('id', editingDisciplina.id)
          .select()
          .single();
        if (error) throw error;
        setDisciplinas((prev) => prev.map((d) => (d.id === editingDisciplina.id ? data : d)));
        showToast('success', 'Disciplina actualizada.');
      } else {
        const { data, error } = await supabase.from('disciplines').insert([payload]).select().single();
        if (error) throw error;
        setDisciplinas((prev) => [...prev, data].sort((a, b) => a.label.localeCompare(b.label)));
        showToast('success', 'Disciplina creada correctamente.');
      }
      setShowModal(false);
      setEditingDisciplina(null);
    } catch (err: any) {
      showToast('error', `Error al guardar disciplina: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return disciplinas;
    return disciplinas.filter(
      (d) => d.label.toLowerCase().includes(q) || d.id.toLowerCase().includes(q)
    );
  }, [disciplinas, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Disciplinas</h2>
          <p className="text-sm text-gray-500 mt-1">
            Deportes disponibles en la app y configuración de métricas deportivas (`metrics_config`).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingDisciplina(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors w-fit"
        >
          <Plus className="w-4 h-4" /> Nueva Disciplina
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar disciplina..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <span className="text-xs font-medium text-gray-500">{filtered.length} disciplinas</span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-gray-500">Cargando disciplinas...</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500">No se encontraron disciplinas.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((disc) => {
              const catCount = disc.metrics_config?.categories?.length || 0;
              const metricCount =
                disc.metrics_config?.categories?.reduce((acc, c) => acc + (c.metrics?.length || 0), 0) || 0;
              return (
                <div
                  key={disc.id}
                  className="p-4 rounded-xl border border-gray-200 hover:border-indigo-300 transition-all flex items-start justify-between gap-3 bg-white"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        disc.light_color || 'bg-indigo-50'
                      } ${disc.text_color || 'text-indigo-600'}`}
                    >
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{disc.label}</h3>
                      <p className="text-xs text-gray-400 font-mono truncate">{disc.id}</p>
                      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded">
                          <Sliders className="w-3 h-3" /> {catCount} cat. / {metricCount} métricas
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Editar"
                      onClick={() => {
                        setEditingDisciplina(disc);
                        setShowModal(true);
                      }}
                      className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Eliminar"
                      onClick={() => handleDelete(disc)}
                      className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <DisciplinaModal
          initialData={editingDisciplina}
          onClose={() => {
            setShowModal(false);
            setEditingDisciplina(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function DisciplinaModal({
  initialData,
  onClose,
  onSave,
}: {
  initialData: Discipline | null;
  onClose: () => void;
  onSave: (payload: Discipline) => Promise<void>;
}) {
  const [label, setLabel] = useState(initialData?.label || '');
  const [id, setId] = useState(initialData?.id || '');
  const [iconName, setIconName] = useState(initialData?.icon_name || 'trophy');
  const [color, setColor] = useState(initialData?.color || 'bg-indigo-600');
  const [lightColor, setLightColor] = useState(initialData?.light_color || 'bg-indigo-50');
  const [textColor, setTextColor] = useState(initialData?.text_color || 'text-indigo-700');
  const [metricsJson, setMetricsJson] = useState(
    initialData?.metrics_config
      ? JSON.stringify(initialData.metrics_config, null, 2)
      : JSON.stringify(
          { categories: [{ name: 'Técnica', metrics: ['Control', 'Precisión'] }] },
          null,
          2
        )
  );
  const [jsonError, setJsonError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;

    let parsedMetrics: any = null;
    if (metricsJson.trim()) {
      try {
        parsedMetrics = JSON.parse(metricsJson);
        setJsonError('');
      } catch (err: any) {
        setJsonError(`JSON inválido: ${err.message}`);
        return;
      }
    }

    const generatedId =
      initialData?.id ||
      (id.trim() ||
        label
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-'));

    setSaving(true);
    await onSave({
      id: generatedId,
      label: label.trim(),
      icon_name: iconName.trim() || 'trophy',
      color,
      light_color: lightColor,
      text_color: textColor,
      metrics_config: parsedMetrics,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Disciplina' : 'Nueva Disciplina'}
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
            form="disciplina-form"
            disabled={saving || !label.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="disciplina-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ej. Fútbol"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ID (slug)</label>
            <input
              type="text"
              disabled={Boolean(initialData)}
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="Auto-generado si se deja vacío"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm disabled:bg-gray-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Icono (icon_name)</label>
            <input
              type="text"
              value={iconName}
              onChange={(e) => setIconName(e.target.value)}
              placeholder="trophy, soccer, basketball..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Paleta de Color</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {COLOR_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setColor(p.color);
                    setLightColor(p.light_color);
                    setTextColor(p.text_color);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${p.light_color} ${p.text_color} ${
                    color === p.color ? 'ring-2 ring-indigo-500 border-indigo-400' : 'border-transparent'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Configuración de Métricas Deportivas (JSON `metrics_config`)
          </label>
          <textarea
            rows={6}
            value={metricsJson}
            onChange={(e) => setMetricsJson(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono"
          />
          {jsonError && <p className="text-xs text-red-600 mt-1">{jsonError}</p>}
        </div>
      </form>
    </Modal>
  );
}
