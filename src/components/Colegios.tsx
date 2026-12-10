import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Colegio {
  id: number;
  nombre: string;
  deporte_principal?: string | null;
  miembros?: number | null;
  estado?: string | null;
}

function normalizeStr(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function Colegios() {
  const [colegios, setColegios] = useState<Colegio[]>([]);
  const [disciplines, setDisciplines] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingColegio, setEditingColegio] = useState<Colegio | null>(null);
  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [colRes, discRes] = await Promise.all([
        supabase.from('colegios').select('*').order('created_at', { ascending: false }),
        supabase.from('disciplines').select('label').order('label', { ascending: true }),
      ]);
      if (colRes.error) throw colRes.error;
      setColegios(colRes.data || []);
      if (!discRes.error && discRes.data) {
        setDisciplines(discRes.data.map((d: any) => d.label));
      }
    } catch (err: any) {
      showToast('error', `Error al cargar colegios: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleDelete = async (colegio: Colegio) => {
    if (!window.confirm(`¿Eliminar el colegio "${colegio.nombre}"?`)) return;
    try {
      const { error } = await supabase.from('colegios').delete().eq('id', colegio.id);
      if (error) throw error;
      setColegios((prev) => prev.filter((c) => c.id !== colegio.id));
      showToast('success', 'Colegio eliminado correctamente.');
    } catch (err: any) {
      showToast('error', `Error al eliminar colegio: ${err.message}`);
    }
  };

  const handleSave = async (payload: Partial<Colegio>) => {
    try {
      if (editingColegio) {
        const { data, error } = await supabase
          .from('colegios')
          .update(payload)
          .eq('id', editingColegio.id)
          .select()
          .single();
        if (error) throw error;
        setColegios((prev) => prev.map((c) => (c.id === editingColegio.id ? data : c)));
        showToast('success', 'Colegio actualizado correctamente.');
      } else {
        const { data, error } = await supabase.from('colegios').insert([payload]).select().single();
        if (error) throw error;
        setColegios((prev) => [data, ...prev]);
        showToast('success', 'Colegio creado correctamente.');
      }
      setShowModal(false);
      setEditingColegio(null);
    } catch (err: any) {
      showToast('error', `Error al guardar colegio: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return colegios;
    return colegios.filter(
      (c) =>
        (c.nombre || '').toLowerCase().includes(q) ||
        (c.deporte_principal || '').toLowerCase().includes(q)
    );
  }, [colegios, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Colegios</h2>
          <p className="text-sm text-gray-500 mt-1">
            Instituciones educativas afiliadas, deportes principales y miembros.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingColegio(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors w-fit"
        >
          <Plus className="w-4 h-4" /> Nuevo Colegio
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar colegio o deporte..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <span className="text-xs font-medium text-gray-500">{filtered.length} colegios</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Colegio</th>
                <th className="py-3 px-4">Deporte Principal</th>
                <th className="py-3 px-4">Miembros</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">Cargando colegios...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">No se encontraron colegios.</td>
                </tr>
              ) : (
                filtered.map((col) => (
                  <tr key={col.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-4 font-medium text-gray-900">{col.nombre}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                        {col.deporte_principal || 'Sin especificar'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-700">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-gray-400" />
                        {col.miembros ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          col.estado === 'Activo'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {col.estado || 'Activo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingColegio(col);
                            setShowModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDelete(col)}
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
        <ColegioModal
          initialData={editingColegio}
          disciplines={disciplines}
          onClose={() => {
            setShowModal(false);
            setEditingColegio(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function ColegioModal({
  initialData,
  disciplines,
  onClose,
  onSave,
}: {
  initialData: Colegio | null;
  disciplines: string[];
  onClose: () => void;
  onSave: (payload: Partial<Colegio>) => Promise<void>;
}) {
  const matchedSport = useMemo(() => {
    if (!initialData?.deporte_principal) return disciplines[0] || '';
    const exact = disciplines.find((d) => normalizeStr(d) === normalizeStr(initialData.deporte_principal!));
    return exact || initialData.deporte_principal;
  }, [initialData, disciplines]);

  const [nombre, setNombre] = useState(initialData?.nombre || '');
  const [deportePrincipal, setDeportePrincipal] = useState(matchedSport);
  const [miembros, setMiembros] = useState((initialData?.miembros ?? 0).toString());
  const [estado, setEstado] = useState(initialData?.estado || 'Activo');
  const [saving, setSaving] = useState(false);

  const sportOptions = useMemo(() => {
    if (deportePrincipal && !disciplines.includes(deportePrincipal)) {
      return [deportePrincipal, ...disciplines];
    }
    return disciplines;
  }, [disciplines, deportePrincipal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    await onSave({
      nombre: nombre.trim(),
      deporte_principal: deportePrincipal || null,
      miembros: parseInt(miembros, 10) || 0,
      estado,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Colegio' : 'Nuevo Colegio'}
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
            form="colegio-form"
            disabled={saving || !nombre.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="colegio-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Colegio *</label>
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Deporte Principal</label>
          <select
            value={deportePrincipal}
            onChange={(e) => setDeportePrincipal(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
          >
            {sportOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Miembros</label>
            <input
              type="number"
              min={0}
              value={miembros}
              onChange={(e) => setMiembros(e.target.value)}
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
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}
