import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Star,
  Upload,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAvatar, uploadCoachDocument, getDocumentSignedUrl } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Coach {
  id: string;
  profile_id?: string | null;
  club_id?: string | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  specialty?: string | null;
  affiliation?: string | null;
  experience?: string | null;
  bio?: string | null;
  image_url?: string | null;
  rating?: number | null;
  id_card_url?: string | null;
  certificate_url?: string | null;
  verification_status?: string | null;
  subscription_plan?: string | null;
  subscription_status?: string | null;
  promax_trial_start?: string | null;
  promax_trial_end?: string | null;
  user_profiles?: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    bio?: string | null;
  } | null;
}

export function Entrenadores() {
  const [entrenadores, setEntrenadores] = useState<Coach[]>([]);
  const [disciplines, setDisciplines] = useState<{ id: string; label: string }[]>([]);
  const [clubs, setClubs] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pendiente' | 'aprobado' | 'rechazado'>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingCoach, setEditingCoach] = useState<Coach | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  const normalizeCoach = (raw: any): Coach => ({
    ...raw,
    name: raw.name || raw.user_profiles?.name || 'Sin nombre',
    email: raw.email || raw.user_profiles?.email || '',
    phone: raw.phone || raw.user_profiles?.phone || '',
    bio: raw.bio || raw.user_profiles?.bio || '',
    verification_status: raw.verification_status || 'pendiente',
    subscription_plan: raw.subscription_plan || 'basico',
    subscription_status: raw.subscription_status || 'active',
  });

  async function fetchData() {
    setLoading(true);
    try {
      const [coachesRes, discRes, clubsRes] = await Promise.all([
        supabase
          .from('coaches')
          .select('*, user_profiles(name, email, phone, bio)')
          .order('name', { ascending: true }),
        supabase.from('disciplines').select('id, label').order('label', { ascending: true }),
        supabase.from('clubs').select('id, name').order('name', { ascending: true }),
      ]);

      if (coachesRes.error) {
        // Fallback without join if FK is absent
        const fallback = await supabase.from('coaches').select('*').order('name', { ascending: true });
        if (fallback.error) throw fallback.error;
        setEntrenadores((fallback.data || []).map(normalizeCoach));
      } else {
        setEntrenadores((coachesRes.data || []).map(normalizeCoach));
      }

      if (!discRes.error) setDisciplines(discRes.data || []);
      if (!clubsRes.error) setClubs(clubsRes.data || []);
    } catch (err: any) {
      console.error('Error fetching coaches:', err);
      showToast('error', `Error al cargar entrenadores: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleOpenDocument = async (urlOrPath?: string | null) => {
    if (!urlOrPath) return;
    const signed = await getDocumentSignedUrl(urlOrPath);
    if (signed) {
      window.open(signed, '_blank', 'noopener,noreferrer');
    } else {
      showToast('error', 'No se pudo generar el enlace del documento.');
    }
  };

  const handleQuickVerification = async (coach: Coach, status: 'aprobado' | 'rechazado') => {
    try {
      const { error } = await supabase
        .from('coaches')
        .update({ verification_status: status })
        .eq('id', coach.id);
      if (error) throw error;
      setEntrenadores((prev) =>
        prev.map((c) => (c.id === coach.id ? { ...c, verification_status: status } : c))
      );
      showToast(
        'success',
        status === 'aprobado' ? `${coach.name} verificado.` : `Verificación de ${coach.name} rechazada.`
      );
    } catch (err: any) {
      showToast('error', `Error al actualizar verificación: ${err.message}`);
    }
  };

  const handleSave = async (payload: Partial<Coach>) => {
    try {
      if (editingCoach) {
        const { data, error } = await supabase
          .from('coaches')
          .update(payload)
          .eq('id', editingCoach.id)
          .select('*, user_profiles(name, email, phone, bio)')
          .single();
        if (error) throw error;
        const normalized = normalizeCoach(data);
        setEntrenadores((prev) => prev.map((c) => (c.id === editingCoach.id ? normalized : c)));
        showToast('success', 'Entrenador actualizado correctamente.');
      } else {
        const { data, error } = await supabase
          .from('coaches')
          .insert([payload])
          .select('*, user_profiles(name, email, phone, bio)')
          .single();
        if (error) throw error;
        setEntrenadores((prev) => [normalizeCoach(data), ...prev]);
        showToast('success', 'Entrenador creado correctamente.');
      }
      setShowModal(false);
      setEditingCoach(null);
    } catch (err: any) {
      showToast('error', `Error al guardar entrenador: ${err.message}`);
    }
  };

  const handleDelete = async (coach: Coach) => {
    if (!window.confirm(`¿Eliminar al entrenador "${coach.name}"?`)) return;
    try {
      const { error } = await supabase.from('coaches').delete().eq('id', coach.id);
      if (error) throw error;
      setEntrenadores((prev) => prev.filter((c) => c.id !== coach.id));
      showToast('success', 'Entrenador eliminado.');
    } catch (err: any) {
      showToast('error', `Error al eliminar entrenador: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entrenadores.filter((e) => {
      const matchesStatus =
        statusFilter === 'all' || (e.verification_status || 'pendiente') === statusFilter;
      const matchesSearch =
        !q ||
        (e.name || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q) ||
        (e.specialty || '').toLowerCase().includes(q) ||
        (e.affiliation || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [entrenadores, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Entrenadores</h2>
          <p className="text-sm text-gray-500 mt-1">
            Verificación de identidad, documentos firmados y suscripciones Luntu AI (Básico / ProMax).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingCoach(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors w-fit"
        >
          <Plus className="w-4 h-4" />
          Nuevo Entrenador
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'pendiente', label: 'Pendientes' },
                { id: 'aprobado', label: 'Aprobados' },
                { id: 'rechazado', label: 'Rechazados' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  statusFilter === f.id
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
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
              placeholder="Buscar por nombre, email o deporte..."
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
                <th className="py-3 px-4">Entrenador</th>
                <th className="py-3 px-4">Especialidad / Afiliación</th>
                <th className="py-3 px-4">Documentos</th>
                <th className="py-3 px-4">Plan IA</th>
                <th className="py-3 px-4">Verificación</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    Cargando entrenadores...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    No se encontraron entrenadores.
                  </td>
                </tr>
              ) : (
                filtered.map((coach) => (
                  <tr key={coach.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {coach.image_url ? (
                          <img
                            src={coach.image_url}
                            alt={coach.name}
                            className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-xs flex items-center justify-center shrink-0">
                            {(coach.name || 'E').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900 flex items-center gap-1.5">
                            <span className="truncate max-w-[170px]">{coach.name}</span>
                            {coach.rating != null && (
                              <span className="inline-flex items-center gap-0.5 text-xs text-amber-600 font-medium">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                {coach.rating}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 truncate max-w-[200px]">
                            {coach.email || coach.phone || 'Sin contacto'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                        {coach.specialty || 'General'}
                      </span>
                      <div className="text-xs text-gray-500 mt-0.5 truncate max-w-[160px]">
                        {coach.affiliation || coach.experience || '-'}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {coach.id_card_url ? (
                          <button
                            type="button"
                            onClick={() => handleOpenDocument(coach.id_card_url)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 rounded-md hover:bg-blue-100"
                          >
                            <FileText className="w-3 h-3" /> ID <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400">Sin ID</span>
                        )}
                        {coach.certificate_url ? (
                          <button
                            type="button"
                            onClick={() => handleOpenDocument(coach.certificate_url)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 rounded-md hover:bg-purple-100"
                          >
                            <FileText className="w-3 h-3" /> Cert. <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          coach.subscription_plan === 'promax'
                            ? 'bg-violet-100 text-violet-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {coach.subscription_plan === 'promax' && <Sparkles className="w-3 h-3" />}
                        {coach.subscription_plan === 'promax' ? 'ProMax' : 'Básico'}
                      </span>
                      <div className="text-[11px] text-gray-400 mt-0.5 capitalize">
                        {coach.subscription_status || 'active'}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          coach.verification_status === 'aprobado'
                            ? 'bg-emerald-100 text-emerald-700'
                            : coach.verification_status === 'rechazado'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {coach.verification_status === 'aprobado' ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : coach.verification_status === 'rechazado' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {coach.verification_status || 'pendiente'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {coach.verification_status !== 'aprobado' && (
                          <button
                            type="button"
                            title="Aprobar verificación"
                            onClick={() => handleQuickVerification(coach, 'aprobado')}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}
                        {coach.verification_status !== 'rechazado' && (
                          <button
                            type="button"
                            title="Rechazar verificación"
                            onClick={() => handleQuickVerification(coach, 'rechazado')}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => {
                            setEditingCoach(coach);
                            setShowModal(true);
                          }}
                          className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Eliminar"
                          onClick={() => handleDelete(coach)}
                          className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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
        <CoachModal
          initialData={editingCoach}
          disciplines={disciplines}
          clubs={clubs}
          onClose={() => {
            setShowModal(false);
            setEditingCoach(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function CoachModal({
  initialData,
  disciplines,
  clubs,
  onClose,
  onSave,
}: {
  initialData: Coach | null;
  disciplines: { id: string; label: string }[];
  clubs: { id: string; name: string }[];
  onClose: () => void;
  onSave: (payload: Partial<Coach>) => Promise<void>;
}) {
  const [name, setName] = useState(initialData?.name || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [specialty, setSpecialty] = useState(initialData?.specialty || disciplines[0]?.label || '');
  const [affiliation, setAffiliation] = useState(initialData?.affiliation || '');
  const [clubId, setClubId] = useState(initialData?.club_id || '');
  const [experience, setExperience] = useState(initialData?.experience || '');
  const [rating, setRating] = useState(initialData?.rating?.toString() || '5.0');
  const [bio, setBio] = useState(initialData?.bio || '');
  const [imageUrl, setImageUrl] = useState(initialData?.image_url || '');
  const [idCardUrl, setIdCardUrl] = useState(initialData?.id_card_url || '');
  const [certificateUrl, setCertificateUrl] = useState(initialData?.certificate_url || '');
  const [verificationStatus, setVerificationStatus] = useState(
    initialData?.verification_status || 'pendiente'
  );
  const [subscriptionPlan, setSubscriptionPlan] = useState(
    initialData?.subscription_plan || 'basico'
  );
  const [subscriptionStatus, setSubscriptionStatus] = useState(
    initialData?.subscription_status || 'active'
  );
  const [promaxTrialEnd, setPromaxTrialEnd] = useState(
    initialData?.promax_trial_end ? initialData.promax_trial_end.slice(0, 10) : ''
  );

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'avatar' | 'id_card' | 'certificate'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      if (kind === 'avatar') {
        const url = await uploadAvatar(file, 'coach');
        setImageUrl(url);
      } else {
        const url = await uploadCoachDocument(
          file,
          initialData?.profile_id || initialData?.id || 'admin',
          kind
        );
        if (kind === 'id_card') setIdCardUrl(url);
        else setCertificateUrl(url);
      }
    } catch (err: any) {
      alert(`Error al subir archivo: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const parsedRating = parseFloat(rating);
    await onSave({
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      specialty: specialty || null,
      affiliation: affiliation.trim() || null,
      club_id: clubId || null,
      experience: experience.trim() || null,
      rating: Number.isFinite(parsedRating) ? parsedRating : 5.0,
      bio: bio.trim() || null,
      image_url: imageUrl || null,
      id_card_url: idCardUrl || null,
      certificate_url: certificateUrl || null,
      verification_status: verificationStatus,
      subscription_plan: subscriptionPlan,
      subscription_status: subscriptionStatus,
      promax_trial_end: promaxTrialEnd ? new Date(promaxTrialEnd).toISOString() : null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Entrenador' : 'Nuevo Entrenador'}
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
            form="coach-form"
            disabled={saving || uploading || !name.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Crear Entrenador'}
          </button>
        </>
      }
    >
      <form id="coach-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          {imageUrl ? (
            <img src={imageUrl} alt={name} className="w-16 h-16 rounded-full object-cover border border-gray-200" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              {(name || 'E').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex-1">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Subiendo...' : 'Subir Foto de Perfil'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e, 'avatar')} />
            </label>
            <input
              type="url"
              placeholder="O URL de imagen..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="mt-2 w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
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
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Especialidad</label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Seleccionar...</option>
              {disciplines.map((d) => (
                <option key={d.id} value={d.label}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Afiliación</label>
            <input
              type="text"
              value={affiliation}
              onChange={(e) => setAffiliation(e.target.value)}
              placeholder="Ej. Independiente / Club"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Club Vinculado</label>
            <select
              value={clubId}
              onChange={(e) => setClubId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Ninguno</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Experiencia</label>
            <input
              type="text"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Ej. 8 años"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rating (0-5)</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={5}
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado de Verificación</label>
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="pendiente">Pendiente</option>
              <option value="aprobado">Aprobado</option>
              <option value="rechazado">Rechazado</option>
            </select>
          </div>
        </div>

        <div className="p-4 bg-violet-50/60 border border-violet-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-violet-900 mb-1">Plan Luntu AI</label>
            <select
              value={subscriptionPlan}
              onChange={(e) => setSubscriptionPlan(e.target.value)}
              className="w-full px-3 py-2 border border-violet-200 rounded-lg text-sm bg-white"
            >
              <option value="basico">Básico</option>
              <option value="promax">ProMax</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-violet-900 mb-1">Estado Suscripción</label>
            <select
              value={subscriptionStatus}
              onChange={(e) => setSubscriptionStatus(e.target.value)}
              className="w-full px-3 py-2 border border-violet-200 rounded-lg text-sm bg-white"
            >
              <option value="active">Activa</option>
              <option value="trial">Prueba (Trial)</option>
              <option value="inactive">Inactiva</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-violet-900 mb-1">Fin de Prueba ProMax</label>
            <input
              type="date"
              value={promaxTrialEnd}
              onChange={(e) => setPromaxTrialEnd(e.target.value)}
              className="w-full px-3 py-2 border border-violet-200 rounded-lg text-sm bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl border border-gray-200">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Documento de Identidad (ID)</label>
            <input
              type="text"
              value={idCardUrl}
              onChange={(e) => setIdCardUrl(e.target.value)}
              placeholder="URL o ruta en bucket documents"
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white mb-2"
            />
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-gray-300 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Subir ID
              <input type="file" className="hidden" onChange={(e) => handleUpload(e, 'id_card')} />
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Certificado de Entrenador</label>
            <input
              type="text"
              value={certificateUrl}
              onChange={(e) => setCertificateUrl(e.target.value)}
              placeholder="URL o ruta en bucket documents"
              className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white mb-2"
            />
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-gray-300 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Subir Certificado
              <input type="file" className="hidden" onChange={(e) => handleUpload(e, 'certificate')} />
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Biografía</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
