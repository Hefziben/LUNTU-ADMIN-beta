import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Upload,
  Check,
  X,
  Inbox,
  Users,
  Megaphone,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAdminMedia } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Campaign {
  id: number;
  titulo: string;
  cliente_id?: number | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  dimensiones?: string | null;
  presupuesto?: number | null;
  gastado?: number | null;
  ingresos?: number | null;
  estado?: string | null;
  imagen_url?: string | null;
  action_url?: string | null;
  tag?: string | null;
  button_text?: string | null;
  color_gradient?: string | null;
  publicidad_clientes?: { nombre: string } | null;
}

interface Client {
  id: number;
  nombre: string;
  email?: string | null;
  telefono?: string | null;
  campanas_totales?: number | null;
  inversion_total?: number | null;
  estado?: string | null;
}

interface AdRequest {
  id: number;
  cliente_nombre: string;
  email?: string | null;
  descripcion?: string | null;
  dimensiones?: string | null;
  fecha?: string | null;
  estado?: string | null;
}

export function Publicidad() {
  const [tab, setTab] = useState<'campanas' | 'clientes' | 'solicitudes'>('campanas');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [requests, setRequests] = useState<AdRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [showBannerModal, setShowBannerModal] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Campaign | null>(null);
  const [showClientModal, setShowClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [campRes, cliRes, reqRes] = await Promise.all([
        supabase
          .from('publicidad_campanas')
          .select('*, publicidad_clientes(nombre)')
          .order('created_at', { ascending: false }),
        supabase.from('publicidad_clientes').select('*').order('created_at', { ascending: false }),
        supabase.from('publicidad_solicitudes').select('*').order('created_at', { ascending: false }),
      ]);
      if (campRes.error) throw campRes.error;
      setCampaigns((campRes.data as any[]) || []);
      if (!cliRes.error) setClients(cliRes.data || []);
      if (!reqRes.error) setRequests(reqRes.data || []);
    } catch (err: any) {
      showToast('error', `Error al cargar publicidad: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleSaveBanner = async (payload: Partial<Campaign>) => {
    try {
      if (editingBanner) {
        const { data, error } = await supabase
          .from('publicidad_campanas')
          .update(payload)
          .eq('id', editingBanner.id)
          .select('*, publicidad_clientes(nombre)')
          .single();
        if (error) throw error;
        setCampaigns((prev) => prev.map((c) => (c.id === editingBanner.id ? (data as any) : c)));
        showToast('success', 'Campaña actualizada.');
      } else {
        const { data, error } = await supabase
          .from('publicidad_campanas')
          .insert([{ ...payload, gastado: payload.gastado ?? 0 }])
          .select('*, publicidad_clientes(nombre)')
          .single();
        if (error) throw error;
        setCampaigns((prev) => [data as any, ...prev]);
        showToast('success', 'Campaña creada.');
      }
      setShowBannerModal(false);
      setEditingBanner(null);
    } catch (err: any) {
      showToast('error', `Error al guardar campaña: ${err.message}`);
    }
  };

  const handleDeleteBanner = async (c: Campaign) => {
    if (!window.confirm(`¿Eliminar la campaña "${c.titulo}"?`)) return;
    try {
      const { error } = await supabase.from('publicidad_campanas').delete().eq('id', c.id);
      if (error) throw error;
      setCampaigns((prev) => prev.filter((x) => x.id !== c.id));
      showToast('success', 'Campaña eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar campaña: ${err.message}`);
    }
  };

  const handleSaveClient = async (payload: Partial<Client>) => {
    try {
      if (editingClient) {
        const { data, error } = await supabase
          .from('publicidad_clientes')
          .update(payload)
          .eq('id', editingClient.id)
          .select()
          .single();
        if (error) throw error;
        setClients((prev) => prev.map((c) => (c.id === editingClient.id ? data : c)));
        showToast('success', 'Cliente actualizado.');
      } else {
        const { data, error } = await supabase
          .from('publicidad_clientes')
          .insert([payload])
          .select()
          .single();
        if (error) throw error;
        setClients((prev) => [data, ...prev]);
        showToast('success', 'Cliente creado.');
      }
      setShowClientModal(false);
      setEditingClient(null);
    } catch (err: any) {
      showToast('error', `Error al guardar cliente: ${err.message}`);
    }
  };

  const handleDeleteClient = async (c: Client) => {
    if (!window.confirm(`¿Eliminar el cliente "${c.nombre}"?`)) return;
    try {
      const { error } = await supabase.from('publicidad_clientes').delete().eq('id', c.id);
      if (error) throw error;
      setClients((prev) => prev.filter((x) => x.id !== c.id));
      showToast('success', 'Cliente eliminado.');
    } catch (err: any) {
      showToast('error', `Error al eliminar cliente: ${err.message}`);
    }
  };

  const handleUpdateRequest = async (req: AdRequest, estado: 'Aprobado' | 'Rechazado') => {
    try {
      const { error } = await supabase
        .from('publicidad_solicitudes')
        .update({ estado })
        .eq('id', req.id);
      if (error) throw error;
      setRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, estado } : r)));
      showToast('success', `Solicitud marcada como ${estado}.`);
    } catch (err: any) {
      showToast('error', `Error al actualizar solicitud: ${err.message}`);
    }
  };

  const handleDeleteRequest = async (req: AdRequest) => {
    if (!window.confirm(`¿Eliminar solicitud de "${req.cliente_nombre}"?`)) return;
    try {
      const { error } = await supabase.from('publicidad_solicitudes').delete().eq('id', req.id);
      if (error) throw error;
      setRequests((prev) => prev.filter((r) => r.id !== req.id));
      showToast('success', 'Solicitud eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar solicitud: ${err.message}`);
    }
  };

  const pendingReqCount = requests.filter((r) => r.estado === 'Pendiente').length;

  const filteredCampaigns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return campaigns;
    return campaigns.filter(
      (c) =>
        (c.titulo || '').toLowerCase().includes(q) ||
        (c.publicidad_clientes?.nombre || '').toLowerCase().includes(q) ||
        (c.estado || '').toLowerCase().includes(q)
    );
  }, [campaigns, searchTerm]);

  const filteredClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        (c.nombre || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [clients, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Publicidad y Banners</h2>
          <p className="text-sm text-gray-500 mt-1">
            Campañas activas en el carrusel de la app (`publicidad_campanas`), clientes y solicitudes.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {tab === 'clientes' ? (
            <button
              type="button"
              onClick={() => {
                setEditingClient(null);
                setShowClientModal(true);
              }}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" /> Nuevo Cliente
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingBanner(null);
                setShowBannerModal(true);
              }}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" /> Nueva Campaña
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setTab('campanas')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                tab === 'campanas' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
              }`}
            >
              <Megaphone className="w-4 h-4" /> Campañas ({campaigns.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('clientes')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                tab === 'clientes' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
              }`}
            >
              <Users className="w-4 h-4" /> Clientes ({clients.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('solicitudes')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium ${
                tab === 'solicitudes' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600'
              }`}
            >
              <Inbox className="w-4 h-4" /> Solicitudes
              {pendingReqCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-amber-500 text-white text-[11px] rounded-full">
                  {pendingReqCount}
                </span>
              )}
            </button>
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
        ) : tab === 'campanas' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Campaña / Banner</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4 hidden xl:table-cell">Fechas</th>
                  <th className="py-3 px-4">Presupuesto</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredCampaigns.map((c) => {
                  const budget = Number(c.presupuesto || 0);
                  const spent = Number(c.gastado || 0);
                  const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
                  return (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {c.imagen_url ? (
                            <img
                              src={c.imagen_url}
                              alt={c.titulo}
                              className="w-14 h-9 rounded-lg object-cover border shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-9 rounded-lg bg-gray-100 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 truncate max-w-[210px]">{c.titulo}</div>
                            <div className="text-xs text-gray-400 flex items-center gap-2">
                              <span>{c.tag || 'Banner'}</span>
                              {c.action_url && (
                                <a
                                  href={c.action_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-indigo-600 hover:underline inline-flex items-center gap-0.5"
                                >
                                  Link <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-700">
                        {c.publicidad_clientes?.nombre || 'Sin cliente'}
                      </td>
                      <td className="py-3 px-4 hidden xl:table-cell text-xs text-gray-500">
                        {c.fecha_inicio || '-'} → {c.fecha_fin || '-'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-medium text-gray-800">
                          ${spent.toLocaleString()} / ${budget.toLocaleString()}
                        </div>
                        <div className="w-24 bg-gray-200 rounded-full h-1.5 mt-1">
                          <div
                            className="bg-indigo-600 h-1.5 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            c.estado === 'Activo'
                              ? 'bg-emerald-100 text-emerald-700'
                              : c.estado === 'Finalizado'
                              ? 'bg-gray-100 text-gray-600'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {c.estado || 'Programado'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar"
                            onClick={() => {
                              setEditingBanner(c);
                              setShowBannerModal(true);
                            }}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Eliminar"
                            onClick={() => handleDeleteBanner(c)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredCampaigns.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No hay campañas registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : tab === 'clientes' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4">Campañas</th>
                  <th className="py-3 px-4">Inversión</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredClients.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium text-gray-900">{c.nombre}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">
                      <div>{c.email || '-'}</div>
                      <div className="text-gray-400">{c.telefono || ''}</div>
                    </td>
                    <td className="py-3 px-4 text-gray-700">{c.campanas_totales ?? 0}</td>
                    <td className="py-3 px-4 font-medium text-gray-900">
                      ${Number(c.inversion_total || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          c.estado === 'Activo'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {c.estado || 'Activo'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingClient(c);
                            setShowClientModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteClient(c)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredClients.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No hay clientes registrados.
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
                  <th className="py-3 px-4">Solicitante</th>
                  <th className="py-3 px-4">Descripción</th>
                  <th className="py-3 px-4">Dimensiones</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">{r.cliente_nombre}</div>
                      <div className="text-xs text-gray-500">{r.email || '-'}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-600 max-w-[280px]">{r.descripcion || '-'}</td>
                    <td className="py-3 px-4 text-xs text-gray-600">{r.dimensiones || '-'}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          r.estado === 'Aprobado'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.estado === 'Rechazado'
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
                          title="Aprobar"
                          onClick={() => handleUpdateRequest(r, 'Aprobado')}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Rechazar"
                          onClick={() => handleUpdateRequest(r, 'Rechazado')}
                          className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDeleteRequest(r)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {requests.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-500">
                      No hay solicitudes de publicidad.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showBannerModal && (
        <BannerModal
          initialData={editingBanner}
          clients={clients}
          onClose={() => {
            setShowBannerModal(false);
            setEditingBanner(null);
          }}
          onSave={handleSaveBanner}
        />
      )}

      {showClientModal && (
        <ClientModal
          initialData={editingClient}
          onClose={() => {
            setShowClientModal(false);
            setEditingClient(null);
          }}
          onSave={handleSaveClient}
        />
      )}
    </div>
  );
}

function BannerModal({
  initialData,
  clients,
  onClose,
  onSave,
}: {
  initialData: Campaign | null;
  clients: Client[];
  onClose: () => void;
  onSave: (payload: Partial<Campaign>) => Promise<void>;
}) {
  const [titulo, setTitulo] = useState(initialData?.titulo || '');
  const [clienteId, setClienteId] = useState(initialData?.cliente_id?.toString() || '');
  const [estado, setEstado] = useState(initialData?.estado || 'Activo');
  const [fechaInicio, setFechaInicio] = useState(initialData?.fecha_inicio || new Date().toISOString().slice(0, 10));
  const [fechaFin, setFechaFin] = useState(initialData?.fecha_fin || '');
  const [dimensiones, setDimensiones] = useState(initialData?.dimensiones || '1200x400');
  const [presupuesto, setPresupuesto] = useState((initialData?.presupuesto ?? 0).toString());
  const [gastado, setGastado] = useState((initialData?.gastado ?? 0).toString());
  const [ingresos, setIngresos] = useState((initialData?.ingresos ?? 0).toString());
  const [tag, setTag] = useState(initialData?.tag || 'Destacado');
  const [buttonText, setButtonText] = useState(initialData?.button_text || 'Ver más');
  const [colorGradient, setColorGradient] = useState(
    initialData?.color_gradient || 'from-indigo-600 to-purple-600'
  );
  const [actionUrl, setActionUrl] = useState(initialData?.action_url || '');
  const [imagenUrl, setImagenUrl] = useState(initialData?.imagen_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminMedia(file, 'banners');
      setImagenUrl(url);
    } catch (err: any) {
      alert(`Error al subir banner: ${err.message}`);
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
      cliente_id: clienteId ? parseInt(clienteId, 10) : null,
      estado,
      fecha_inicio: fechaInicio || null,
      fecha_fin: fechaFin || null,
      dimensiones: dimensiones.trim() || null,
      presupuesto: parseFloat(presupuesto) || 0,
      gastado: parseFloat(gastado) || 0,
      ingresos: parseFloat(ingresos) || 0,
      tag: tag.trim() || 'Destacado',
      button_text: buttonText.trim() || 'Ver más',
      color_gradient: colorGradient.trim() || 'from-indigo-600 to-purple-600',
      action_url: actionUrl.trim() || null,
      imagen_url: imagenUrl.trim() || null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Campaña / Banner' : 'Nueva Campaña / Banner'}
      size="xl"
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
            form="banner-form"
            disabled={saving || uploading || !titulo.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="banner-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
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
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="Activo">Activo (Visible en App)</option>
              <option value="Programado">Programado</option>
              <option value="Pausado">Pausado</option>
              <option value="Finalizado">Finalizado</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cliente</label>
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Sin cliente</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha Inicio</label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha Fin</label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Etiqueta App (`tag`)</label>
            <input
              type="text"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Texto Botón (`button_text`)</label>
            <input
              type="text"
              value={buttonText}
              onChange={(e) => setButtonText(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Gradiente (`color_gradient`)</label>
            <input
              type="text"
              value={colorGradient}
              onChange={(e) => setColorGradient(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">URL Destino (`action_url`)</label>
            <input
              type="url"
              value={actionUrl}
              onChange={(e) => setActionUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Dimensiones</label>
            <input
              type="text"
              value={dimensiones}
              onChange={(e) => setDimensiones(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Presupuesto ($)</label>
            <input
              type="number"
              step="0.01"
              value={presupuesto}
              onChange={(e) => setPresupuesto(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Gastado ($)</label>
            <input
              type="number"
              step="0.01"
              value={gastado}
              onChange={(e) => setGastado(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ingresos ($)</label>
            <input
              type="number"
              step="0.01"
              value={ingresos}
              onChange={(e) => setIngresos(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Imagen del Banner</label>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium cursor-pointer hover:bg-gray-50 shrink-0">
              <Upload className="w-3.5 h-3.5" /> {uploading ? 'Subiendo...' : 'Subir a Storage'}
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </label>
            <input
              type="url"
              value={imagenUrl}
              onChange={(e) => setImagenUrl(e.target.value)}
              placeholder="O pegar URL..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          {imagenUrl && (
            <img src={imagenUrl} alt="Preview" className="mt-2 h-24 w-64 object-cover rounded-lg border" />
          )}
        </div>
      </form>
    </Modal>
  );
}

function ClientModal({
  initialData,
  onClose,
  onSave,
}: {
  initialData: Client | null;
  onClose: () => void;
  onSave: (payload: Partial<Client>) => Promise<void>;
}) {
  const [nombre, setNombre] = useState(initialData?.nombre || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [telefono, setTelefono] = useState(initialData?.telefono || '');
  const [campanasTotales, setCampanasTotales] = useState((initialData?.campanas_totales ?? 0).toString());
  const [inversionTotal, setInversionTotal] = useState((initialData?.inversion_total ?? 0).toString());
  const [estado, setEstado] = useState(initialData?.estado || 'Activo');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    setSaving(true);
    await onSave({
      nombre: nombre.trim(),
      email: email.trim() || null,
      telefono: telefono.trim() || null,
      campanas_totales: parseInt(campanasTotales, 10) || 0,
      inversion_total: parseFloat(inversionTotal) || 0,
      estado,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Cliente' : 'Nuevo Cliente'}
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
            form="client-form"
            disabled={saving || !nombre.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="client-form" onSubmit={handleSubmit} className="space-y-4">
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
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
            <input
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Campañas</label>
            <input
              type="number"
              min={0}
              value={campanasTotales}
              onChange={(e) => setCampanasTotales(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Inversión ($)</label>
            <input
              type="number"
              step="0.01"
              value={inversionTotal}
              onChange={(e) => setInversionTotal(e.target.value)}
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
