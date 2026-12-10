import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, CreditCard, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Suscripcion {
  id: number;
  entidad: string;
  tipo: string;
  plan?: string | null;
  monto?: string | null;
  proximo_cobro?: string | null;
  estado?: string | null;
}

interface CoachSub {
  id: string;
  name: string;
  email?: string | null;
  subscription_plan?: string | null;
  subscription_status?: string | null;
  promax_trial_end?: string | null;
}

function parseNumericAmount(val?: string | null): string {
  if (!val) return '';
  const cleaned = val.replace(/[^0-9.]/g, '');
  return cleaned;
}

function parseIsoDate(val?: string | null): string {
  if (!val || val === '-') return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
  return '';
}

export function Suscripciones() {
  const [section, setSection] = useState<'facturacion' | 'app_coaches'>('facturacion');
  const [typeFilter, setTypeFilter] = useState('Todos');
  const [suscripciones, setSuscripciones] = useState<Suscripcion[]>([]);
  const [coachSubs, setCoachSubs] = useState<CoachSub[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingSub, setEditingSub] = useState<Suscripcion | null>(null);
  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [subRes, coachRes] = await Promise.all([
        supabase.from('suscripciones').select('*').order('created_at', { ascending: false }),
        supabase
          .from('coaches')
          .select('id, name, email, subscription_plan, subscription_status, promax_trial_end')
          .order('name', { ascending: true }),
      ]);
      if (subRes.error) throw subRes.error;
      setSuscripciones(subRes.data || []);
      if (!coachRes.error) setCoachSubs((coachRes.data as any[]) || []);
    } catch (err: any) {
      showToast('error', `Error al cargar suscripciones: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSave = async (payload: Partial<Suscripcion>) => {
    try {
      if (editingSub) {
        const { data, error } = await supabase
          .from('suscripciones')
          .update(payload)
          .eq('id', editingSub.id)
          .select()
          .single();
        if (error) throw error;
        setSuscripciones((prev) => prev.map((s) => (s.id === editingSub.id ? data : s)));
        showToast('success', 'Suscripción actualizada.');
      } else {
        const { data, error } = await supabase
          .from('suscripciones')
          .insert([payload])
          .select()
          .single();
        if (error) throw error;
        setSuscripciones((prev) => [data, ...prev]);
        showToast('success', 'Suscripción creada.');
      }
      setShowModal(false);
      setEditingSub(null);
    } catch (err: any) {
      showToast('error', `Error al guardar suscripción: ${err.message}`);
    }
  };

  const handleDelete = async (s: Suscripcion) => {
    if (!window.confirm(`¿Eliminar la suscripción de "${s.entidad}"?`)) return;
    try {
      const { error } = await supabase.from('suscripciones').delete().eq('id', s.id);
      if (error) throw error;
      setSuscripciones((prev) => prev.filter((x) => x.id !== s.id));
      showToast('success', 'Suscripción eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar: ${err.message}`);
    }
  };

  const handleUpdateCoachPlan = async (
    coach: CoachSub,
    patch: Partial<Pick<CoachSub, 'subscription_plan' | 'subscription_status'>>
  ) => {
    try {
      const { error } = await supabase.from('coaches').update(patch).eq('id', coach.id);
      if (error) throw error;
      setCoachSubs((prev) => prev.map((c) => (c.id === coach.id ? { ...c, ...patch } : c)));
      showToast('success', `Plan de ${coach.name} actualizado.`);
    } catch (err: any) {
      showToast('error', `Error al actualizar plan: ${err.message}`);
    }
  };

  const filteredSubs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return suscripciones.filter((s) => {
      const matchesType = typeFilter === 'Todos' || s.tipo === typeFilter;
      const matchesSearch =
        !q ||
        (s.entidad || '').toLowerCase().includes(q) ||
        (s.plan || '').toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [suscripciones, typeFilter, searchTerm]);

  const filteredCoaches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return coachSubs;
    return coachSubs.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) || (c.email || '').toLowerCase().includes(q)
    );
  }, [coachSubs, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Suscripciones y Planes</h2>
          <p className="text-sm text-gray-500 mt-1">
            Control de facturación institucional (`suscripciones`) y planes Luntu AI activos en la app (`coaches`).
          </p>
        </div>
        {section === 'facturacion' && (
          <button
            type="button"
            onClick={() => {
              setEditingSub(null);
              setShowModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
          >
            <Plus className="w-4 h-4" /> Nueva Suscripción
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setSection('facturacion')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                  section === 'facturacion' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <CreditCard className="w-4 h-4" /> Facturación ({suscripciones.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('app_coaches')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                  section === 'app_coaches' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <Sparkles className="w-4 h-4" /> Planes Entrenadores App ({coachSubs.length})
              </button>
            </div>

            {section === 'facturacion' && (
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="Todos">Tipo: Todos</option>
                <option value="Entrenador">Entrenador</option>
                <option value="Club">Club</option>
                <option value="Colegio">Colegio</option>
                <option value="Padres">Padres</option>
              </select>
            )}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar entidad o entrenador..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Cargando...</div>
        ) : section === 'facturacion' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Entidad</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Monto</th>
                  <th className="py-3 px-4">Próximo Cobro</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredSubs.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium text-gray-900">{s.entidad}</td>
                    <td className="py-3 px-4 text-gray-600">{s.tipo}</td>
                    <td className="py-3 px-4 text-gray-700">{s.plan || '-'}</td>
                    <td className="py-3 px-4 font-medium text-gray-900">{s.monto || '-'}</td>
                    <td className="py-3 px-4 text-xs text-gray-500">{s.proximo_cobro || '-'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          s.estado === 'Activa'
                            ? 'bg-emerald-100 text-emerald-700'
                            : s.estado === 'Vencida' || s.estado === 'Cancelada'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {s.estado || 'Activa'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingSub(s);
                            setShowModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDelete(s)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSubs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-gray-500">
                      No hay suscripciones registradas.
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
                  <th className="py-3 px-4">Entrenador</th>
                  <th className="py-3 px-4">Plan Luntu AI</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Fin Prueba ProMax</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredCoaches.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{c.name}</div>
                      <div className="text-xs text-gray-500">{c.email || '-'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={c.subscription_plan || 'basico'}
                        onChange={(e) =>
                          handleUpdateCoachPlan(c, { subscription_plan: e.target.value })
                        }
                        className="px-2.5 py-1 border border-gray-300 rounded-lg text-xs font-medium bg-white"
                      >
                        <option value="basico">Básico</option>
                        <option value="promax">ProMax</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={c.subscription_status || 'active'}
                        onChange={(e) =>
                          handleUpdateCoachPlan(c, { subscription_status: e.target.value })
                        }
                        className="px-2.5 py-1 border border-gray-300 rounded-lg text-xs font-medium bg-white"
                      >
                        <option value="active">Activa</option>
                        <option value="trial">Prueba (Trial)</option>
                        <option value="inactive">Inactiva</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500">
                      {c.promax_trial_end
                        ? new Date(c.promax_trial_end).toLocaleDateString('es-ES')
                        : '-'}
                    </td>
                  </tr>
                ))}
                {filteredCoaches.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-gray-500">
                      No hay entrenadores registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <SuscripcionModal
          initialData={editingSub}
          onClose={() => {
            setShowModal(false);
            setEditingSub(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function SuscripcionModal({
  initialData,
  onClose,
  onSave,
}: {
  initialData: Suscripcion | null;
  onClose: () => void;
  onSave: (payload: Partial<Suscripcion>) => Promise<void>;
}) {
  const [entidad, setEntidad] = useState(initialData?.entidad || '');
  const [tipo, setTipo] = useState(initialData?.tipo || 'Entrenador');
  const [plan, setPlan] = useState(initialData?.plan || 'ProMax Mensual');
  const [monto, setMonto] = useState(parseNumericAmount(initialData?.monto));
  const [proximoCobro, setProximoCobro] = useState(parseIsoDate(initialData?.proximo_cobro));
  const [estado, setEstado] = useState(initialData?.estado || 'Activa');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entidad.trim()) return;
    setSaving(true);
    await onSave({
      entidad: entidad.trim(),
      tipo,
      plan: plan.trim(),
      monto: monto ? `$${Number(monto).toLocaleString('en-US')}` : '$0',
      proximo_cobro: proximoCobro || '-',
      estado,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Suscripción' : 'Nueva Suscripción'}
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
            form="sub-form"
            disabled={saving || !entidad.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="sub-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Entidad / Usuario *</label>
          <input
            type="text"
            required
            value={entidad}
            onChange={(e) => setEntidad(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="Entrenador">Entrenador</option>
              <option value="Club">Club</option>
              <option value="Colegio">Colegio</option>
              <option value="Padres">Padres</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Plan</label>
            <input
              type="text"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Monto ($)</label>
            <input
              type="number"
              step="0.01"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Próximo Cobro</label>
            <input
              type="date"
              value={proximoCobro}
              onChange={(e) => setProximoCobro(e.target.value)}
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
              <option value="Activa">Activa</option>
              <option value="Pendiente">Pendiente</option>
              <option value="Vencida">Vencida</option>
              <option value="Cancelada">Cancelada</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}
