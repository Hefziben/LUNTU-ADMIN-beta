import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Users,
  Link2,
  Bell,
  Upload,
  Layers,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAvatar } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

const ROLES = ['Usuario', 'Padres', 'Atleta', 'Entrenador', 'Club', 'Colegio'] as const;

const ROLE_COLORS: Record<string, string> = {
  Usuario: 'bg-slate-100 text-slate-700',
  Padres: 'bg-purple-100 text-purple-700',
  Atleta: 'bg-emerald-100 text-emerald-700',
  Entrenador: 'bg-indigo-100 text-indigo-700',
  Club: 'bg-amber-100 text-amber-700',
  Colegio: 'bg-sky-100 text-sky-700',
};

interface UserProfile {
  id: string;
  clerk_id?: string | null;
  role: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  location?: string | null;
  discipline_id?: string | null;
  club_id?: string | null;
  fcm_token?: string | null;
  created_at?: string | null;
}

interface ParentRelation {
  parent_id: string;
  athlete_id: string;
  relation_type?: string | null;
  created_at?: string | null;
  parent?: { id: string; name?: string | null; email?: string | null; phone?: string | null } | null;
  athlete?: { id: string; name?: string | null; school?: string | null; age?: number | null } | null;
}

export function Usuarios() {
  const [activeTab, setActiveTab] = useState<'perfiles' | 'familias'>('perfiles');
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [relations, setRelations] = useState<ParentRelation[]>([]);
  const [athletes, setAthletes] = useState<{ id: string; name: string; school?: string }[]>([]);
  const [disciplines, setDisciplines] = useState<{ id: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('Todos');

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState<UserProfile | null>(null);
  const [showRelationModal, setShowRelationModal] = useState(false);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [profilesRes, relationsRes, athletesRes, disciplinesRes] = await Promise.all([
        supabase.from('user_profiles').select('*').order('created_at', { ascending: false }),
        supabase
          .from('parent_athlete_relations')
          .select('*, parent:user_profiles!parent_athlete_relations_parent_id_fkey(id, name, email, phone), athlete:athletes!parent_athlete_relations_athlete_id_fkey(id, name, school, age)')
          .order('created_at', { ascending: false }),
        supabase.from('athletes').select('id, name, school').order('name', { ascending: true }),
        supabase.from('disciplines').select('id, label').order('label', { ascending: true }),
      ]);

      if (profilesRes.error) throw profilesRes.error;
      setProfiles(profilesRes.data || []);

      if (relationsRes.error) {
        // Fallback without named FK hints in case constraint names differ
        const fallback = await supabase
          .from('parent_athlete_relations')
          .select('*')
          .order('created_at', { ascending: false });
        if (!fallback.error && fallback.data) {
          const pMap = new Map((profilesRes.data || []).map((p: any) => [p.id, p]));
          const aMap = new Map((athletesRes.data || []).map((a: any) => [a.id, a]));
          setRelations(
            fallback.data.map((r: any) => ({
              ...r,
              parent: pMap.get(r.parent_id) || null,
              athlete: aMap.get(r.athlete_id) || null,
            }))
          );
        }
      } else {
        setRelations((relationsRes.data as any[]) || []);
      }

      if (!athletesRes.error) setAthletes((athletesRes.data as any[]) || []);
      if (!disciplinesRes.error) setDisciplines((disciplinesRes.data as any[]) || []);
    } catch (err: any) {
      console.error('Error fetching users:', err);
      showToast('error', `Error al cargar usuarios: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  // Count how many profiles share the same clerk_id (multi-profile indicator)
  const clerkProfileCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    profiles.forEach((p) => {
      if (p.clerk_id) counts[p.clerk_id] = (counts[p.clerk_id] || 0) + 1;
    });
    return counts;
  }, [profiles]);

  const roleCounts = useMemo(() => {
    const counts: Record<string, number> = { Todos: profiles.length };
    ROLES.forEach((r) => (counts[r] = 0));
    profiles.forEach((p) => {
      counts[p.role] = (counts[p.role] || 0) + 1;
    });
    return counts;
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return profiles.filter((p) => {
      const matchesRole = roleFilter === 'Todos' || p.role === roleFilter;
      const matchesSearch =
        !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q);
      return matchesRole && matchesSearch;
    });
  }, [profiles, roleFilter, searchTerm]);

  const filteredRelations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return relations;
    return relations.filter(
      (r) =>
        (r.parent?.name || '').toLowerCase().includes(q) ||
        (r.parent?.email || '').toLowerCase().includes(q) ||
        (r.athlete?.name || '').toLowerCase().includes(q) ||
        (r.relation_type || '').toLowerCase().includes(q)
    );
  }, [relations, searchTerm]);

  const handleSaveProfile = async (payload: Partial<UserProfile>) => {
    try {
      if (editingProfile) {
        const { data, error } = await supabase
          .from('user_profiles')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', editingProfile.id)
          .select()
          .single();
        if (error) throw error;
        setProfiles((prev) => prev.map((p) => (p.id === editingProfile.id ? data : p)));
        showToast('success', 'Perfil de usuario actualizado correctamente.');
      } else {
        const { data, error } = await supabase
          .from('user_profiles')
          .insert([payload])
          .select()
          .single();
        if (error) throw error;
        setProfiles((prev) => [data, ...prev]);
        showToast('success', 'Perfil de usuario creado correctamente.');
      }
      setShowProfileModal(false);
      setEditingProfile(null);
    } catch (err: any) {
      showToast('error', `Error al guardar perfil: ${err.message}`);
    }
  };

  const handleDeleteProfile = async (profile: UserProfile) => {
    if (!window.confirm(`¿Eliminar el perfil de "${profile.name || profile.email || profile.id}" (${profile.role})?`)) {
      return;
    }
    try {
      const { error } = await supabase.from('user_profiles').delete().eq('id', profile.id);
      if (error) throw error;
      setProfiles((prev) => prev.filter((p) => p.id !== profile.id));
      showToast('success', 'Perfil eliminado correctamente.');
    } catch (err: any) {
      showToast('error', `No se pudo eliminar el perfil: ${err.message}`);
    }
  };

  const handleCreateRelation = async (parentId: string, athleteId: string, relationType: string) => {
    try {
      const { error } = await supabase.from('parent_athlete_relations').insert([
        {
          parent_id: parentId,
          athlete_id: athleteId,
          relation_type: relationType || 'parent',
        },
      ]);
      if (error) throw error;
      showToast('success', 'Relación padre-atleta creada correctamente.');
      setShowRelationModal(false);
      fetchAll();
    } catch (err: any) {
      showToast('error', `Error al vincular familiar: ${err.message}`);
    }
  };

  const handleDeleteRelation = async (rel: ParentRelation) => {
    if (!window.confirm('¿Eliminar esta relación padre-atleta?')) return;
    try {
      const { error } = await supabase
        .from('parent_athlete_relations')
        .delete()
        .eq('parent_id', rel.parent_id)
        .eq('athlete_id', rel.athlete_id);
      if (error) throw error;
      setRelations((prev) =>
        prev.filter((r) => !(r.parent_id === rel.parent_id && r.athlete_id === rel.athlete_id))
      );
      showToast('success', 'Relación eliminada.');
    } catch (err: any) {
      showToast('error', `Error al eliminar relación: ${err.message}`);
    }
  };

  const parentProfiles = useMemo(
    () => profiles.filter((p) => p.role === 'Padres' || p.role === 'Usuario'),
    [profiles]
  );

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Usuarios y Familias</h2>
          <p className="text-sm text-gray-500 mt-1">
            Gestión de perfiles multi-rol (<code className="text-xs bg-gray-100 px-1 py-0.5 rounded">user_profiles</code>) y vínculos padre-atleta de la app móvil.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {activeTab === 'perfiles' ? (
            <button
              type="button"
              onClick={() => {
                setEditingProfile(null);
                setShowProfileModal(true);
              }}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Nuevo Usuario
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRelationModal(true)}
              className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              <Link2 className="w-4 h-4" /> Vincular Padre-Atleta
            </button>
          )}
        </div>
      </div>

      {/* Role summary pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        {(['Todos', ...ROLES] as const).map((role) => (
          <button
            key={role}
            type="button"
            onClick={() => {
              setActiveTab('perfiles');
              setRoleFilter(role);
            }}
            className={`p-3 rounded-xl border text-left transition-all ${
              activeTab === 'perfiles' && roleFilter === role
                ? 'bg-indigo-50 border-indigo-300 ring-1 ring-indigo-200'
                : 'bg-white border-gray-200 hover:border-gray-300'
            }`}
          >
            <div className="text-xs font-medium text-gray-500">{role}</div>
            <div className="text-xl font-bold text-gray-900 mt-0.5">{roleCounts[role] || 0}</div>
          </button>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('perfiles')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'perfiles'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Users className="w-4 h-4" />
              Perfiles ({profiles.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('familias')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'familias'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Link2 className="w-4 h-4" />
              Relaciones Padre-Atleta ({relations.length})
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                activeTab === 'perfiles'
                  ? 'Buscar por nombre, email o teléfono...'
                  : 'Buscar padre o atleta...'
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Cargando datos...</div>
        ) : activeTab === 'perfiles' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Usuario</th>
                  <th className="py-3 px-4">Rol</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4 hidden xl:table-cell">Ubicación / Deporte</th>
                  <th className="py-3 px-4">Estado App</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredProfiles.map((p) => {
                  const multiCount = p.clerk_id ? clerkProfileCounts[p.clerk_id] || 1 : 1;
                  const discLabel = disciplines.find((d) => d.id === p.discipline_id)?.label;
                  return (
                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {p.avatar_url ? (
                            <img
                              src={p.avatar_url}
                              alt={p.name || 'Usuario'}
                              className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-xs flex items-center justify-center shrink-0">
                              {(p.name || p.email || 'U').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 truncate max-w-[200px]">
                              {p.name || 'Sin nombre'}
                            </div>
                            <div className="text-xs text-gray-400">
                              {p.created_at
                                ? new Date(p.created_at).toLocaleDateString('es-ES')
                                : 'Sin fecha'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            ROLE_COLORS[p.role] || 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {p.role}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-0.5 text-xs text-gray-600">
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="truncate max-w-[190px]">{p.email || '-'}</span>
                          </div>
                          {p.phone && (
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <span>{p.phone}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 hidden xl:table-cell text-xs text-gray-600">
                        <div className="space-y-0.5">
                          {p.location && (
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                              <span className="truncate max-w-[160px]">{p.location}</span>
                            </div>
                          )}
                          {discLabel && (
                            <span className="inline-block bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                              {discLabel}
                            </span>
                          )}
                          {!p.location && !discLabel && <span className="text-gray-400">-</span>}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {p.fcm_token ? (
                            <span
                              title="Notificaciones Push (FCM) activas"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                            >
                              <Bell className="w-3 h-3" /> Push
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">Sin push</span>
                          )}
                          {multiCount > 1 && (
                            <span
                              title={`Esta cuenta tiene ${multiCount} perfiles vinculados`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200"
                            >
                              <Layers className="w-3 h-3" /> {multiCount} perfiles
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar perfil"
                            onClick={() => {
                              setEditingProfile(p);
                              setShowProfileModal(true);
                            }}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Eliminar perfil"
                            onClick={() => handleDeleteProfile(p)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredProfiles.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-gray-500">
                      No se encontraron perfiles con los filtros actuales.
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
                  <th className="py-3 px-4">Padre / Tutor</th>
                  <th className="py-3 px-4">Atleta Vinculado</th>
                  <th className="py-3 px-4">Relación</th>
                  <th className="py-3 px-4">Fecha de Vínculo</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-sm">
                {filteredRelations.map((rel) => (
                  <tr
                    key={`${rel.parent_id}-${rel.athlete_id}`}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">
                        {rel.parent?.name || rel.parent_id}
                      </div>
                      <div className="text-xs text-gray-500">
                        {rel.parent?.email || rel.parent?.phone || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900">
                        {rel.athlete?.name || rel.athlete_id}
                      </div>
                      <div className="text-xs text-gray-500">
                        {rel.athlete?.school || 'Sin colegio'}
                        {rel.athlete?.age ? ` · ${rel.athlete.age} años` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 capitalize">
                        {rel.relation_type || 'parent'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500">
                      {rel.created_at
                        ? new Date(rel.created_at).toLocaleDateString('es-ES')
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        title="Desvincular"
                        onClick={() => handleDeleteRelation(rel)}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredRelations.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-500">
                      No hay relaciones padre-atleta registradas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showProfileModal && (
        <ProfileModal
          initialData={editingProfile}
          disciplines={disciplines}
          onClose={() => {
            setShowProfileModal(false);
            setEditingProfile(null);
          }}
          onSave={handleSaveProfile}
        />
      )}

      {showRelationModal && (
        <RelationModal
          parents={parentProfiles}
          athletes={athletes}
          onClose={() => setShowRelationModal(false)}
          onSave={handleCreateRelation}
        />
      )}
    </div>
  );
}

function ProfileModal({
  initialData,
  disciplines,
  onClose,
  onSave,
}: {
  initialData: UserProfile | null;
  disciplines: { id: string; label: string }[];
  onClose: () => void;
  onSave: (payload: Partial<UserProfile>) => Promise<void>;
}) {
  const [name, setName] = useState(initialData?.name || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [role, setRole] = useState(initialData?.role || 'Usuario');
  const [location, setLocation] = useState(initialData?.location || '');
  const [disciplineId, setDisciplineId] = useState(initialData?.discipline_id || '');
  const [bio, setBio] = useState(initialData?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(initialData?.avatar_url || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(file, 'profile');
      setAvatarUrl(url);
    } catch (err: any) {
      alert(`Error al subir avatar: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    await onSave({
      name: name.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      role,
      location: location.trim() || null,
      discipline_id: disciplineId || null,
      bio: bio.trim() || null,
      avatar_url: avatarUrl || null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Perfil de Usuario' : 'Nuevo Perfil de Usuario'}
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
            form="profile-form"
            disabled={saving || uploading || !name.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Crear Perfil'}
          </button>
        </>
      }
    >
      <form id="profile-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Avatar"
              className="w-16 h-16 rounded-full object-cover border border-gray-200"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-lg">
              {(name || 'U').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex-1">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Subiendo...' : 'Subir Avatar a Storage'}
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarFile} />
            </label>
            <input
              type="url"
              placeholder="O pegar URL de imagen..."
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className="mt-2 w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre Completo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rol en la App *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+507 6000-0000"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej. Ciudad de Panamá"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Disciplina Principal</label>
            <select
              value={disciplineId}
              onChange={(e) => setDisciplineId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Ninguna</option>
              {disciplines.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Biografía</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </form>
    </Modal>
  );
}

function RelationModal({
  parents,
  athletes,
  onClose,
  onSave,
}: {
  parents: UserProfile[];
  athletes: { id: string; name: string; school?: string }[];
  onClose: () => void;
  onSave: (parentId: string, athleteId: string, relationType: string) => Promise<void>;
}) {
  const [parentId, setParentId] = useState(parents[0]?.id || '');
  const [athleteId, setAthleteId] = useState(athletes[0]?.id || '');
  const [relationType, setRelationType] = useState('parent');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentId || !athleteId) return;
    setSaving(true);
    await onSave(parentId, athleteId, relationType);
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title="Vincular Padre / Tutor con Atleta"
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
            form="relation-form"
            disabled={saving || !parentId || !athleteId}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Vinculando...' : 'Crear Vínculo'}
          </button>
        </>
      }
    >
      <form id="relation-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Padre / Tutor</label>
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Seleccionar perfil...</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name || p.email || p.id} ({p.role})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Atleta</label>
          <select
            value={athleteId}
            onChange={(e) => setAthleteId(e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">Seleccionar atleta...</option>
            {athletes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} {a.school ? `(${a.school})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Relación</label>
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="parent">Padre / Madre</option>
            <option value="guardian">Tutor Legal</option>
            <option value="family">Familiar</option>
          </select>
        </div>
      </form>
    </Modal>
  );
}
