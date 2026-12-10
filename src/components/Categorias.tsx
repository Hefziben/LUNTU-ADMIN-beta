import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, ChevronDown, ChevronRight, Edit2, Trash2, UserPlus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Categoria {
  id: number;
  nombre: string;
  deporte: string;
  atletas_count: number;
}

interface AthleteSimple {
  id: string;
  name: string;
  age?: number | null;
  school?: string | null;
}

export function Categorias() {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [disciplines, setDisciplines] = useState<string[]>([]);
  const [allAthletes, setAllAthletes] = useState<AthleteSimple[]>([]);
  const [assignedMap, setAssignedMap] = useState<Record<number, AthleteSimple[]>>({});
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCat, setEditingCat] = useState<Categoria | null>(null);
  const [addingToCatId, setAddingToCatId] = useState<number | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [catRes, discRes, athRes, relRes] = await Promise.all([
        supabase.from('categorias').select('*').order('created_at', { ascending: false }),
        supabase.from('disciplines').select('label').order('label', { ascending: true }),
        supabase.from('athletes').select('id, name, age, school').order('name', { ascending: true }),
        supabase.from('categoria_atletas').select('categoria_id, atleta_id'),
      ]);

      if (catRes.error) throw catRes.error;
      setCategorias(catRes.data || []);
      if (!discRes.error && discRes.data) setDisciplines(discRes.data.map((d: any) => d.label));
      const athletesList = (athRes.data as AthleteSimple[]) || [];
      setAllAthletes(athletesList);

      const athleteById = new Map(athletesList.map((a) => [a.id, a]));
      const map: Record<number, AthleteSimple[]> = {};
      (relRes.data || []).forEach((r: any) => {
        const ath = athleteById.get(r.atleta_id);
        if (ath) {
          if (!map[r.categoria_id]) map[r.categoria_id] = [];
          map[r.categoria_id].push(ath);
        }
      });
      setAssignedMap(map);
    } catch (err: any) {
      showToast('error', `Error al cargar categorías: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async (payload: Partial<Categoria>) => {
    try {
      if (editingCat) {
        const { data, error } = await supabase
          .from('categorias')
          .update(payload)
          .eq('id', editingCat.id)
          .select()
          .single();
        if (error) throw error;
        setCategorias((prev) => prev.map((c) => (c.id === editingCat.id ? data : c)));
        showToast('success', 'Categoría actualizada.');
      } else {
        const { data, error } = await supabase.from('categorias').insert([payload]).select().single();
        if (error) throw error;
        setCategorias((prev) => [data, ...prev]);
        showToast('success', 'Categoría creada.');
      }
      setShowModal(false);
      setEditingCat(null);
    } catch (err: any) {
      showToast('error', `Error al guardar categoría: ${err.message}`);
    }
  };

  const handleDelete = async (cat: Categoria) => {
    if (!window.confirm(`¿Eliminar la categoría "${cat.nombre}"?`)) return;
    try {
      await supabase.from('categoria_atletas').delete().eq('categoria_id', cat.id);
      const { error } = await supabase.from('categorias').delete().eq('id', cat.id);
      if (error) throw error;
      setCategorias((prev) => prev.filter((c) => c.id !== cat.id));
      showToast('success', 'Categoría eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar categoría: ${err.message}`);
    }
  };

  const handleAssignAthlete = async (catId: number, athleteId: string) => {
    try {
      const { error } = await supabase
        .from('categoria_atletas')
        .insert([{ categoria_id: catId, atleta_id: athleteId }]);
      if (error) throw error;
      const ath = allAthletes.find((a) => a.id === athleteId);
      const nextList = ath ? [...(assignedMap[catId] || []), ath] : assignedMap[catId] || [];
      setAssignedMap((prev) => ({ ...prev, [catId]: nextList }));
      await supabase.from('categorias').update({ atletas_count: nextList.length }).eq('id', catId);
      setCategorias((prev) =>
        prev.map((c) => (c.id === catId ? { ...c, atletas_count: nextList.length } : c))
      );
      setAddingToCatId(null);
      showToast('success', 'Atleta añadido a la categoría.');
    } catch (err: any) {
      showToast('error', `Error al asignar atleta: ${err.message}`);
    }
  };

  const handleRemoveAthlete = async (catId: number, athleteId: string) => {
    try {
      const { error } = await supabase
        .from('categoria_atletas')
        .delete()
        .eq('categoria_id', catId)
        .eq('atleta_id', athleteId);
      if (error) throw error;
      const nextList = (assignedMap[catId] || []).filter((a) => a.id !== athleteId);
      setAssignedMap((prev) => ({ ...prev, [catId]: nextList }));
      await supabase.from('categorias').update({ atletas_count: nextList.length }).eq('id', catId);
      setCategorias((prev) =>
        prev.map((c) => (c.id === catId ? { ...c, atletas_count: nextList.length } : c))
      );
      showToast('success', 'Atleta removido de la categoría.');
    } catch (err: any) {
      showToast('error', `Error al remover atleta: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return categorias;
    return categorias.filter(
      (c) => c.nombre.toLowerCase().includes(q) || c.deporte.toLowerCase().includes(q)
    );
  }, [categorias, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Categorías</h2>
          <p className="text-sm text-gray-500 mt-1">
            Divisiones por edad/nivel y asignación real de deportistas (`categoria_atletas`).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingCat(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors w-fit"
        >
          <Plus className="w-4 h-4" /> Nueva Categoría
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar categoría o deporte..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-10"></th>
                <th className="py-3 px-4">Categoría</th>
                <th className="py-3 px-4">Deporte</th>
                <th className="py-3 px-4">Atletas</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">Cargando categorías...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">No se encontraron categorías.</td>
                </tr>
              ) : (
                filtered.map((cat) => {
                  const isExpanded = expandedId === cat.id;
                  const assigned = assignedMap[cat.id] || [];
                  const available = allAthletes.filter((a) => !assigned.some((x) => x.id === a.id));
                  return (
                    <React.Fragment key={cat.id}>
                      <tr className="hover:bg-gray-50 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : cat.id)}
                            className="p-1 text-gray-400 hover:text-gray-700 rounded"
                            aria-label="Expandir atletas"
                          >
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </td>
                        <td className="py-3 px-4 font-medium text-gray-900">{cat.nombre}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                            {cat.deporte}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-700">
                          {assigned.length > 0 ? assigned.length : cat.atletas_count || 0}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Editar"
                              onClick={() => {
                                setEditingCat(cat);
                                setShowModal(true);
                              }}
                              className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Eliminar"
                              onClick={() => handleDelete(cat)}
                              className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-gray-50/70">
                          <td colSpan={5} className="px-6 py-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                Deportistas en {cat.nombre} ({assigned.length})
                              </h4>
                              {addingToCatId === cat.id ? (
                                <div className="flex items-center gap-2">
                                  <select
                                    defaultValue=""
                                    onChange={(e) => {
                                      if (e.target.value) handleAssignAthlete(cat.id, e.target.value);
                                    }}
                                    className="px-2.5 py-1 border border-gray-300 rounded-lg text-xs bg-white"
                                  >
                                    <option value="">Seleccionar deportista...</option>
                                    {available.map((a) => (
                                      <option key={a.id} value={a.id}>
                                        {a.name} {a.age ? `(${a.age}a)` : ''}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => setAddingToCatId(null)}
                                    className="text-xs text-gray-500 hover:text-gray-800"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setAddingToCatId(cat.id)}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                                >
                                  <UserPlus className="w-3.5 h-3.5" /> Añadir Atleta a la Categoría
                                </button>
                              )}
                            </div>

                            {assigned.length === 0 ? (
                              <p className="text-xs text-gray-500">
                                No hay atletas asignados aún a esta categoría.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {assigned.map((ath) => (
                                  <span
                                    key={ath.id}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-white border border-gray-200 text-gray-700"
                                  >
                                    {ath.name}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveAthlete(cat.id, ath.id)}
                                      className="text-gray-400 hover:text-red-600"
                                      title="Quitar atleta"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <CategoriaModal
          initialData={editingCat}
          disciplines={disciplines}
          onClose={() => {
            setShowModal(false);
            setEditingCat(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function CategoriaModal({
  initialData,
  disciplines,
  onClose,
  onSave,
}: {
  initialData: Categoria | null;
  disciplines: string[];
  onClose: () => void;
  onSave: (payload: Partial<Categoria>) => Promise<void>;
}) {
  const [nombre, setNombre] = useState(initialData?.nombre || '');
  const [deporte, setDeporte] = useState(initialData?.deporte || disciplines[0] || '');
  const [atletasCount, setAtletasCount] = useState((initialData?.atletas_count ?? 0).toString());
  const [saving, setSaving] = useState(false);

  const sportOptions = useMemo(() => {
    if (deporte && !disciplines.includes(deporte)) return [deporte, ...disciplines];
    return disciplines;
  }, [disciplines, deporte]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    await onSave({
      nombre: nombre.trim(),
      deporte: deporte || 'General',
      atletas_count: parseInt(atletasCount, 10) || 0,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Categoría' : 'Nueva Categoría'}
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
            form="categoria-form"
            disabled={saving || !nombre.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="categoria-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Sub-15"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Deporte</label>
          <select
            value={deporte}
            onChange={(e) => setDeporte(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
          >
            {sportOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad de Atletas</label>
          <input
            type="number"
            min={0}
            value={atletasCount}
            onChange={(e) => setAtletasCount(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
