import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Check,
  X,
  Eye,
  Trash2,
  Plus,
  Inbox,
  UserCheck,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getDocumentSignedUrl } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface RegRequest {
  id: number;
  nombre: string;
  email: string;
  tipo?: string | null;
  fecha?: string | null;
  estado?: string | null;
  detalles?: string | null;
  documentos?: string[] | null;
}

interface TrainingRequest {
  id: string;
  athlete_id: string;
  coach_id: string;
  status: string;
  message?: string | null;
  terms_accepted?: boolean;
  created_at?: string | null;
  athletes?: { id: string; name: string; school?: string | null } | null;
  coaches?: { id: string; name: string; specialty?: string | null } | null;
}

export function Solicitudes() {
  const [section, setSection] = useState<'registro' | 'entrenamiento'>('registro');
  const [regRequests, setRegRequests] = useState<RegRequest[]>([]);
  const [trainingRequests, setTrainingRequests] = useState<TrainingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const [selectedReg, setSelectedReg] = useState<RegRequest | null>(null);
  const [showNewRegModal, setShowNewRegModal] = useState(false);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [regRes, trRes] = await Promise.all([
        supabase.from('solicitudes_registro').select('*').order('fecha', { ascending: false }),
        supabase
          .from('training_requests')
          .select('*, athletes(id, name, school), coaches(id, name, specialty)')
          .order('created_at', { ascending: false }),
      ]);
      if (regRes.error) throw regRes.error;
      setRegRequests(regRes.data || []);
      if (!trRes.error) setTrainingRequests((trRes.data as any[]) || []);
    } catch (err: any) {
      showToast('error', `Error al cargar solicitudes: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleUpdateRegStatus = async (req: RegRequest, estado: 'Aprobada' | 'Rechazada') => {
    try {
      const { error } = await supabase
        .from('solicitudes_registro')
        .update({ estado })
        .eq('id', req.id);
      if (error) throw error;
      setRegRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, estado } : r)));
      if (selectedReg?.id === req.id) setSelectedReg({ ...selectedReg, estado });
      showToast('success', `Solicitud de ${req.nombre} marcada como ${estado}.`);
    } catch (err: any) {
      showToast('error', `Error al actualizar solicitud: ${err.message}`);
    }
  };

  const handleDeleteReg = async (req: RegRequest) => {
    if (!window.confirm(`¿Eliminar la solicitud de "${req.nombre}"?`)) return;
    try {
      const { error } = await supabase.from('solicitudes_registro').delete().eq('id', req.id);
      if (error) throw error;
      setRegRequests((prev) => prev.filter((r) => r.id !== req.id));
      if (selectedReg?.id === req.id) setSelectedReg(null);
      showToast('success', 'Solicitud eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar: ${err.message}`);
    }
  };

  const handleCreateReg = async (payload: Partial<RegRequest>) => {
    try {
      const { data, error } = await supabase
        .from('solicitudes_registro')
        .insert([payload])
        .select()
        .single();
      if (error) throw error;
      setRegRequests((prev) => [data, ...prev]);
      setShowNewRegModal(false);
      showToast('success', 'Solicitud creada.');
    } catch (err: any) {
      showToast('error', `Error al crear solicitud: ${err.message}`);
    }
  };

  const handleUpdateTrainingStatus = async (
    req: TrainingRequest,
    status: 'aprobada' | 'rechazada' | 'pendiente'
  ) => {
    try {
      const { error } = await supabase
        .from('training_requests')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', req.id);
      if (error) throw error;

      // Mirror user-app behavior: approving links athlete to coach
      if (status === 'aprobada' && req.athlete_id && req.coach_id) {
        await supabase.from('athletes').update({ coach_id: req.coach_id }).eq('id', req.athlete_id);
      }

      setTrainingRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status } : r)));
      showToast('success', `Solicitud de entrenamiento ${status}.`);
    } catch (err: any) {
      showToast('error', `Error al actualizar solicitud: ${err.message}`);
    }
  };

  const handleDeleteTraining = async (req: TrainingRequest) => {
    if (!window.confirm('¿Eliminar esta solicitud de entrenamiento?')) return;
    try {
      const { error } = await supabase.from('training_requests').delete().eq('id', req.id);
      if (error) throw error;
      setTrainingRequests((prev) => prev.filter((r) => r.id !== req.id));
      showToast('success', 'Solicitud eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar: ${err.message}`);
    }
  };

  const handleOpenDoc = async (doc: string) => {
    const url = await getDocumentSignedUrl(doc);
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      showToast('error', `El documento "${doc}" no contiene una URL válida en Storage.`);
    }
  };

  const filteredRegs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return regRequests.filter((r) => {
      const matchesStatus = statusFilter === 'Todos' || r.estado === statusFilter;
      const matchesSearch =
        !q ||
        (r.nombre || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.tipo || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [regRequests, searchTerm, statusFilter]);

  const filteredTraining = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return trainingRequests.filter((r) => {
      const matchesSearch =
        !q ||
        (r.athletes?.name || '').toLowerCase().includes(q) ||
        (r.coaches?.name || '').toLowerCase().includes(q) ||
        (r.message || '').toLowerCase().includes(q);
      return matchesSearch;
    });
  }, [trainingRequests, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Solicitudes</h2>
          <p className="text-sm text-gray-500 mt-1">
            Aprobación de registros institucionales (`solicitudes_registro`) y solicitudes atleta↔entrenador (`training_requests`).
          </p>
        </div>
        {section === 'registro' && (
          <button
            type="button"
            onClick={() => setShowNewRegModal(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 w-fit"
          >
            <Plus className="w-4 h-4" /> Nueva Solicitud
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setSection('registro')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                  section === 'registro' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <Inbox className="w-4 h-4" /> Registro ({regRequests.length})
              </button>
              <button
                type="button"
                onClick={() => setSection('entrenamiento')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                  section === 'entrenamiento' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
                }`}
              >
                <UserCheck className="w-4 h-4" /> Entrenamiento App ({trainingRequests.length})
              </button>
            </div>

            {section === 'registro' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="Todos">Estado: Todos</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Aprobada">Aprobada</option>
                <option value="Rechazada">Rechazada</option>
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
          <div className="p-10 text-center text-sm text-gray-500">Cargando solicitudes...</div>
        ) : section === 'registro' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Solicitante</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredRegs.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{r.nombre}</div>
                      <div className="text-xs text-gray-500">{r.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                        {r.tipo || 'General'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500">{r.fecha || '-'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          r.estado === 'Aprobada'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.estado === 'Rechazada'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {r.estado || 'Pendiente'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Ver detalles"
                          onClick={() => setSelectedReg(r)}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {r.estado !== 'Aprobada' && (
                          <button
                            type="button"
                            title="Aprobar"
                            onClick={() => handleUpdateRegStatus(r, 'Aprobada')}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {r.estado !== 'Rechazada' && (
                          <button
                            type="button"
                            title="Rechazar"
                            onClick={() => handleUpdateRegStatus(r, 'Rechazada')}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteReg(r)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRegs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-500">
                      No hay solicitudes de registro.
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
                  <th className="py-3 px-4">Atleta</th>
                  <th className="py-3 px-4">Entrenador</th>
                  <th className="py-3 px-4">Mensaje</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredTraining.map((tr) => (
                  <tr key={tr.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">
                        {tr.athletes?.name || tr.athlete_id}
                      </div>
                      <div className="text-xs text-gray-500">{tr.athletes?.school || ''}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">
                        {tr.coaches?.name || tr.coach_id}
                      </div>
                      <div className="text-xs text-gray-500">{tr.coaches?.specialty || ''}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-600 max-w-[260px]">
                      {tr.message || '-'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          tr.status === 'aprobada'
                            ? 'bg-emerald-100 text-emerald-700'
                            : tr.status === 'rechazada'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {tr.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {tr.status !== 'aprobada' && (
                          <button
                            type="button"
                            title="Aprobar y vincular atleta al entrenador"
                            onClick={() => handleUpdateTrainingStatus(tr, 'aprobada')}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {tr.status !== 'rechazada' && (
                          <button
                            type="button"
                            title="Rechazar"
                            onClick={() => handleUpdateTrainingStatus(tr, 'rechazada')}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteTraining(tr)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredTraining.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-500">
                      No hay solicitudes de entrenamiento.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReg && (
        <Modal
          onClose={() => setSelectedReg(null)}
          title={selectedReg.nombre}
          subtitle={`${selectedReg.tipo || 'Solicitud'} · ${selectedReg.email}`}
          size="lg"
          footer={
            <>
              <button
                type="button"
                onClick={() => handleUpdateRegStatus(selectedReg, 'Rechazada')}
                className="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
              >
                Rechazar
              </button>
              <button
                type="button"
                onClick={() => handleUpdateRegStatus(selectedReg, 'Aprobada')}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
              >
                Aprobar Solicitud
              </button>
            </>
          }
        >
          <div className="space-y-4 text-sm">
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
              <p><span className="text-gray-500">Fecha:</span> {selectedReg.fecha || '-'}</p>
              <p><span className="text-gray-500">Estado:</span> {selectedReg.estado || 'Pendiente'}</p>
              <p><span className="text-gray-500">Detalles:</span> {selectedReg.detalles || 'Sin detalles adicionales'}</p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Documentos Adjuntos</h4>
              {selectedReg.documentos && selectedReg.documentos.length > 0 ? (
                <div className="space-y-2">
                  {selectedReg.documentos.map((doc, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleOpenDoc(doc)}
                      className="w-full flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg hover:border-indigo-300 text-left"
                    >
                      <span className="flex items-center gap-2 text-gray-800 truncate">
                        <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="truncate">{doc}</span>
                      </span>
                      <ExternalLink className="w-4 h-4 text-gray-400 shrink-0" />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">Sin documentos adjuntos.</p>
              )}
            </div>
          </div>
        </Modal>
      )}

      {showNewRegModal && (
        <NewRegModal onClose={() => setShowNewRegModal(false)} onSave={handleCreateReg} />
      )}
    </div>
  );
}

function NewRegModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (payload: Partial<RegRequest>) => Promise<void>;
}) {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [tipo, setTipo] = useState('Entrenador');
  const [detalles, setDetalles] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !email.trim()) return;
    setSaving(true);
    await onSave({
      nombre: nombre.trim(),
      email: email.trim(),
      tipo,
      detalles: detalles.trim() || null,
      estado: 'Pendiente',
      fecha: new Date().toISOString().slice(0, 10),
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title="Nueva Solicitud de Registro"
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
            form="new-reg-form"
            disabled={saving || !nombre.trim() || !email.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Crear'}
          </button>
        </>
      }
    >
      <form id="new-reg-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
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
              <option value="Deportista">Deportista</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Detalles</label>
          <textarea
            rows={3}
            value={detalles}
            onChange={(e) => setDetalles(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
