import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Filter,
  Sliders,
  Plus,
  Edit2,
  Trash2,
  Star,
  Globe,
  HeartHandshake,
  Upload,
  Eye,
  Activity,
  History,
  User,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAvatar } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Athlete {
  id: string;
  profile_id?: string | null;
  coach_id?: string | null;
  name: string;
  age?: number | null;
  school?: string | null;
  sport_id?: string | null;
  position?: string | null;
  jersey_number?: string | null;
  height?: string | null;
  weight?: string | null;
  overall_score?: string | null;
  bio?: string | null;
  medical_info?: string | null;
  academic_level?: string | null;
  allow_donations?: boolean;
  wallet_info?: string | null;
  fundraising_desc?: string | null;
  balance?: number | null;
  image?: string | null;
  parent_name?: string | null;
  parent_phone?: string | null;
  is_public?: boolean;
  is_featured?: boolean;
  sport_metrics?: Record<string, any> | null;
  performance_metrics?: Record<string, any> | null;
  disciplines?: { label: string } | null;
  coaches?: { name: string } | null;
}

export function Deportistas() {
  const [deportistas, setDeportistas] = useState<Athlete[]>([]);
  const [disciplines, setDisciplines] = useState<{ id: string; label: string }[]>([]);
  const [coaches, setCoaches] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSport, setSelectedSport] = useState('Todos');
  const [onlyFeatured, setOnlyFeatured] = useState(false);

  const [showAlgorithmModal, setShowAlgorithmModal] = useState(false);
  const [showNewAthleteModal, setShowNewAthleteModal] = useState(false);
  const [editingAthlete, setEditingAthlete] = useState<Athlete | null>(null);
  const [selectedDeportista, setSelectedDeportista] = useState<Athlete | null>(null);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [athletesRes, discRes, coachesRes] = await Promise.all([
        supabase
          .from('athletes')
          .select('*, disciplines(label), coaches(name)')
          .order('created_at', { ascending: false }),
        supabase.from('disciplines').select('id, label').order('label', { ascending: true }),
        supabase.from('coaches').select('id, name').order('name', { ascending: true }),
      ]);

      if (athletesRes.error) throw athletesRes.error;
      setDeportistas((athletesRes.data as any[]) || []);
      if (!discRes.error) setDisciplines(discRes.data || []);
      if (!coachesRes.error) setCoaches((coachesRes.data as any[]) || []);
    } catch (err: any) {
      console.error('Error fetching athletes:', err);
      showToast('error', `Error al cargar deportistas: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleToggleFlag = async (athlete: Athlete, field: 'is_public' | 'is_featured') => {
    const nextValue = !athlete[field];
    try {
      const { error } = await supabase
        .from('athletes')
        .update({ [field]: nextValue })
        .eq('id', athlete.id);
      if (error) throw error;
      setDeportistas((prev) =>
        prev.map((a) => (a.id === athlete.id ? { ...a, [field]: nextValue } : a))
      );
      showToast(
        'success',
        field === 'is_featured'
          ? nextValue
            ? 'Deportista marcado como destacado.'
            : 'Deportista quitado de destacados.'
          : nextValue
          ? 'Perfil ahora es público.'
          : 'Perfil ahora es privado.'
      );
    } catch (err: any) {
      showToast('error', `Error al actualizar estado: ${err.message}`);
    }
  };

  const handleDelete = async (athlete: Athlete) => {
    if (!window.confirm(`¿Eliminar al deportista "${athlete.name}"?`)) return;
    try {
      const { error } = await supabase.from('athletes').delete().eq('id', athlete.id);
      if (error) throw error;
      setDeportistas((prev) => prev.filter((a) => a.id !== athlete.id));
      showToast('success', 'Deportista eliminado correctamente.');
    } catch (err: any) {
      showToast('error', `Error al eliminar deportista: ${err.message}`);
    }
  };

  const handleSaveAthlete = async (payload: Partial<Athlete>) => {
    try {
      if (editingAthlete) {
        const { data, error } = await supabase
          .from('athletes')
          .update(payload)
          .eq('id', editingAthlete.id)
          .select('*, disciplines(label), coaches(name)')
          .single();
        if (error) throw error;
        setDeportistas((prev) => prev.map((a) => (a.id === editingAthlete.id ? (data as any) : a)));
        showToast('success', 'Deportista actualizado correctamente.');
      } else {
        const { data, error } = await supabase
          .from('athletes')
          .insert([payload])
          .select('*, disciplines(label), coaches(name)')
          .single();
        if (error) throw error;
        setDeportistas((prev) => [data as any, ...prev]);
        showToast('success', 'Deportista creado correctamente.');
      }
      setShowNewAthleteModal(false);
      setEditingAthlete(null);
    } catch (err: any) {
      showToast('error', `Error al guardar deportista: ${err.message}`);
    }
  };

  const filteredDeportistas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return deportistas.filter((d) => {
      const sportName = d.disciplines?.label || d.sport_id || '';
      const matchesSearch =
        !q ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.school || '').toLowerCase().includes(q) ||
        (d.position || '').toLowerCase().includes(q) ||
        (d.parent_name || '').toLowerCase().includes(q);
      const matchesSport = selectedSport === 'Todos' || sportName === selectedSport;
      const matchesFeatured = !onlyFeatured || Boolean(d.is_featured);
      return matchesSearch && matchesSport && matchesFeatured;
    });
  }, [deportistas, searchTerm, selectedSport, onlyFeatured]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Deportistas</h2>
          <p className="text-sm text-gray-500 mt-1">
            Directorio de atletas, visibilidad pública, destacados, donaciones y métricas IGDD.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setShowAlgorithmModal(true)}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-3.5 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            <Sliders className="w-4 h-4 text-indigo-600" />
            Ajustar Algoritmo
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAthlete(null);
              setShowNewAthleteModal(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nuevo Deportista
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre, colegio, posición o padre..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={selectedSport}
                onChange={(e) => setSelectedSport(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Todos">Todos los deportes</option>
                {disciplines.map((d) => (
                  <option key={d.id} value={d.label}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-lg cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFeatured}
                onChange={(e) => setOnlyFeatured(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Solo destacados</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Deportista</th>
                <th className="py-3 px-4">Deporte / Posición</th>
                <th className="py-3 px-4 hidden lg:table-cell">Colegio / Entrenador</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4">Visibilidad</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    Cargando deportistas...
                  </td>
                </tr>
              ) : filteredDeportistas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">
                    No se encontraron deportistas.
                  </td>
                </tr>
              ) : (
                filteredDeportistas.map((dep) => {
                  const scoreNum = parseFloat(dep.overall_score || '0') || 0;
                  return (
                    <tr key={dep.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {dep.image ? (
                            <img
                              src={dep.image}
                              alt={dep.name}
                              className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-xs flex items-center justify-center shrink-0">
                              {(dep.name || 'A').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 truncate max-w-[180px]">
                              {dep.name}
                              {dep.jersey_number ? (
                                <span className="ml-1.5 text-xs text-gray-400">#{dep.jersey_number}</span>
                              ) : null}
                            </div>
                            <div className="text-xs text-gray-500">
                              {dep.age ? `${dep.age} años` : 'Edad N/D'}
                              {dep.allow_donations && (
                                <span className="ml-2 inline-flex items-center gap-0.5 text-emerald-600 font-medium">
                                  <HeartHandshake className="w-3 h-3" /> Donaciones
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700">
                          {dep.disciplines?.label || dep.sport_id || 'Sin deporte'}
                        </span>
                        <div className="text-xs text-gray-500 mt-0.5">{dep.position || '-'}</div>
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="text-gray-900 text-xs font-medium truncate max-w-[180px]">
                          {dep.school || 'Sin colegio'}
                        </div>
                        <div className="text-xs text-gray-500 truncate max-w-[180px]">
                          Coach: {dep.coaches?.name || 'Sin asignar'}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            scoreNum >= 85
                              ? 'bg-emerald-100 text-emerald-700'
                              : scoreNum >= 70
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {dep.overall_score || 'N/A'}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleFlag(dep, 'is_public')}
                            title={dep.is_public ? 'Público (clic para hacer privado)' : 'Privado (clic para hacer público)'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border transition-colors ${
                              dep.is_public !== false
                                ? 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                                : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">{dep.is_public !== false ? 'Público' : 'Privado'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleFlag(dep, 'is_featured')}
                            title={dep.is_featured ? 'Destacado (clic para quitar)' : 'Marcar como destacado'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium border transition-colors ${
                              dep.is_featured
                                ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${dep.is_featured ? 'fill-amber-400 text-amber-500' : ''}`} />
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Ver Perfil"
                            onClick={() => setSelectedDeportista(dep)}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Editar"
                            onClick={() => {
                              setEditingAthlete(dep);
                              setShowNewAthleteModal(true);
                            }}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Eliminar"
                            onClick={() => handleDelete(dep)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showNewAthleteModal && (
        <AthleteFormModal
          initialData={editingAthlete}
          disciplines={disciplines}
          coaches={coaches}
          onClose={() => {
            setShowNewAthleteModal(false);
            setEditingAthlete(null);
          }}
          onSave={handleSaveAthlete}
        />
      )}

      {showAlgorithmModal && (
        <AlgorithmModal
          onClose={() => setShowAlgorithmModal(false)}
          onSaved={(msg) => showToast('success', msg)}
          onError={(msg) => showToast('error', msg)}
        />
      )}

      {selectedDeportista && (
        <PerfilDeportistaModal
          deportista={selectedDeportista}
          onClose={() => setSelectedDeportista(null)}
          onToast={showToast}
        />
      )}
    </div>
  );
}

function AthleteFormModal({
  initialData,
  disciplines,
  coaches,
  onClose,
  onSave,
}: {
  initialData: Athlete | null;
  disciplines: { id: string; label: string }[];
  coaches: { id: string; name: string }[];
  onClose: () => void;
  onSave: (payload: Partial<Athlete>) => Promise<void>;
}) {
  const [name, setName] = useState(initialData?.name || '');
  const [age, setAge] = useState(initialData?.age?.toString() || '');
  const [school, setSchool] = useState(initialData?.school || '');
  const [sportId, setSportId] = useState(initialData?.sport_id || disciplines[0]?.id || '');
  const [coachId, setCoachId] = useState(initialData?.coach_id || '');
  const [position, setPosition] = useState(initialData?.position || '');
  const [jerseyNumber, setJerseyNumber] = useState(initialData?.jersey_number || '');
  const [overallScore, setOverallScore] = useState(initialData?.overall_score || '80');
  const [height, setHeight] = useState(initialData?.height || '');
  const [weight, setWeight] = useState(initialData?.weight || '');
  const [academicLevel, setAcademicLevel] = useState(initialData?.academic_level || '');
  const [medicalInfo, setMedicalInfo] = useState(initialData?.medical_info || '');
  const [parentName, setParentName] = useState(initialData?.parent_name || '');
  const [parentPhone, setParentPhone] = useState(initialData?.parent_phone || '');
  const [isPublic, setIsPublic] = useState(initialData?.is_public !== false);
  const [isFeatured, setIsFeatured] = useState(Boolean(initialData?.is_featured));
  const [allowDonations, setAllowDonations] = useState(Boolean(initialData?.allow_donations));
  const [walletInfo, setWalletInfo] = useState(initialData?.wallet_info || '');
  const [fundraisingDesc, setFundraisingDesc] = useState(initialData?.fundraising_desc || '');
  const [balance, setBalance] = useState(initialData?.balance?.toString() || '0');
  const [bio, setBio] = useState(initialData?.bio || '');
  const [image, setImage] = useState(initialData?.image || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(file, 'athlete');
      setImage(url);
    } catch (err: any) {
      alert(`Error al subir foto: ${err.message}`);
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
      age: age ? parseInt(age, 10) : null,
      school: school.trim() || null,
      sport_id: sportId || null,
      coach_id: coachId || null,
      position: position.trim() || null,
      jersey_number: jerseyNumber.trim() || null,
      overall_score: overallScore.trim() || '0',
      height: height.trim() || null,
      weight: weight.trim() || null,
      academic_level: academicLevel.trim() || null,
      medical_info: medicalInfo.trim() || null,
      parent_name: parentName.trim() || null,
      parent_phone: parentPhone.trim() || null,
      is_public: isPublic,
      is_featured: isFeatured,
      allow_donations: allowDonations,
      wallet_info: walletInfo.trim() || null,
      fundraising_desc: fundraisingDesc.trim() || null,
      balance: balance ? parseFloat(balance) : 0,
      bio: bio.trim() || null,
      image: image || null,
    });
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Deportista' : 'Nuevo Deportista'}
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
            form="athlete-form"
            disabled={saving || uploading || !name.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="athlete-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-center gap-4">
          {image ? (
            <img src={image} alt={name} className="w-16 h-16 rounded-full object-cover border border-gray-200" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              {(name || 'A').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex-1">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Subiendo...' : 'Subir Foto'}
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
            <input
              type="url"
              placeholder="O pegar URL de foto..."
              value={image}
              onChange={(e) => setImage(e.target.value)}
              className="mt-2 w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre Completo *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Edad</label>
            <input
              type="number"
              min={4}
              max={60}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Deporte</label>
            <select
              value={sportId}
              onChange={(e) => setSportId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Sin deporte</option>
              {disciplines.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Posición</label>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="Ej. Delantero"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Dorsal / #</label>
            <input
              type="text"
              value={jerseyNumber}
              onChange={(e) => setJerseyNumber(e.target.value)}
              placeholder="10"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Colegio / Club</label>
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Entrenador Asignado</label>
            <select
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            >
              <option value="">Sin asignar</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rating General (0-100)</label>
            <input
              type="text"
              value={overallScore}
              onChange={(e) => setOverallScore(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estatura</label>
            <input
              type="text"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="1.75 m"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Peso</label>
            <input
              type="text"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="68 kg"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nivel Académico</label>
            <input
              type="text"
              value={academicLevel}
              onChange={(e) => setAcademicLevel(e.target.value)}
              placeholder="10mo grado"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Balance ($)</label>
            <input
              type="number"
              step="0.01"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Padre / Tutor</label>
            <input
              type="text"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono del Padre / Tutor</label>
            <input
              type="text"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded text-indigo-600"
              />
              Perfil público en Explorar
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded text-amber-600"
              />
              Deportista destacado
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={allowDonations}
                onChange={(e) => setAllowDonations(e.target.checked)}
                className="rounded text-emerald-600"
              />
              Permitir donaciones / apoyos
            </label>
          </div>

          {allowDonations && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-200">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Datos Wallet / Yappy / Banco</label>
                <input
                  type="text"
                  value={walletInfo}
                  onChange={(e) => setWalletInfo(e.target.value)}
                  className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Meta de Recaudación</label>
                <input
                  type="text"
                  value={fundraisingDesc}
                  onChange={(e) => setFundraisingDesc(e.target.value)}
                  className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Información Médica</label>
            <textarea
              rows={2}
              value={medicalInfo}
              onChange={(e) => setMedicalInfo(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Biografía</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}

function AlgorithmModal({
  onClose,
  onSaved,
  onError,
}: {
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [weights, setWeights] = useState({
    tecnica: 20,
    tactica: 35,
    fisica: 25,
    mental: 15,
    progreso: 5,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from('app_settings')
      .select('igdd_weights')
      .eq('id', 'default')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.igdd_weights) {
          const w = data.igdd_weights;
          setWeights({
            tecnica: Math.round((w.tecnica ?? 0.2) * 100),
            tactica: Math.round((w.tactica ?? 0.35) * 100),
            fisica: Math.round((w.fisica ?? 0.25) * 100),
            mental: Math.round((w.mental ?? 0.15) * 100),
            progreso: Math.round((w.progreso ?? 0.05) * 100),
          });
        }
        setLoading(false);
      });
  }, []);

  const total =
    weights.tecnica + weights.tactica + weights.fisica + weights.mental + weights.progreso;

  const handleSave = async () => {
    if (total !== 100) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('app_settings')
        .update({
          igdd_weights: {
            tecnica: Number((weights.tecnica / 100).toFixed(2)),
            tactica: Number((weights.tactica / 100).toFixed(2)),
            fisica: Number((weights.fisica / 100).toFixed(2)),
            mental: Number((weights.mental / 100).toFixed(2)),
            progreso: Number((weights.progreso / 100).toFixed(2)),
          },
          updated_at: new Date().toISOString(),
        })
        .eq('id', 'default');
      if (error) throw error;
      onSaved('Pesos del algoritmo IGDD guardados en Supabase.');
      onClose();
    } catch (err: any) {
      onError(`Error al guardar algoritmo: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const labels: { key: keyof typeof weights; label: string }[] = [
    { key: 'tecnica', label: 'Técnica' },
    { key: 'tactica', label: 'Táctica' },
    { key: 'fisica', label: 'Física' },
    { key: 'mental', label: 'Mental' },
    { key: 'progreso', label: 'Progreso' },
  ];

  return (
    <Modal
      onClose={onClose}
      title="Algoritmo de Evaluación IGDD"
      subtitle="Pesos sincronizados con app_settings.igdd_weights"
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
            type="button"
            disabled={saving || total !== 100}
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : 'Guardar Pesos'}
          </button>
        </>
      }
    >
      {loading ? (
        <div className="py-6 text-center text-sm text-gray-500">Cargando configuración...</div>
      ) : (
        <div className="space-y-4">
          {labels.map(({ key, label }) => (
            <div key={key}>
              <div className="flex justify-between text-sm font-medium text-gray-700 mb-1">
                <span>{label}</span>
                <span className="text-indigo-600 font-semibold">{weights[key]}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={weights[key]}
                onChange={(e) =>
                  setWeights((prev) => ({ ...prev, [key]: parseInt(e.target.value, 10) }))
                }
                className="w-full accent-indigo-600"
              />
            </div>
          ))}

          <div
            className={`p-3 rounded-lg text-sm font-medium flex justify-between ${
              total === 100
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            <span>Suma Total (debe ser 100%)</span>
            <span>{total}%</span>
          </div>
        </div>
      )}
    </Modal>
  );
}

function PerfilDeportistaModal({
  deportista,
  onClose,
  onToast,
}: {
  deportista: Athlete;
  onClose: () => void;
  onToast: (type: 'success' | 'error', msg: string) => void;
}) {
  const [tab, setTab] = useState<'perfil' | 'historial' | 'metricas'>('perfil');
  const [history, setHistory] = useState<any[]>([]);
  const [metricsHistory, setMetricsHistory] = useState<any[]>([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [loadingExtra, setLoadingExtra] = useState(true);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [addingHistory, setAddingHistory] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase
        .from('athlete_sports_history')
        .select('*')
        .eq('athlete_id', deportista.id)
        .order('recorded_at', { ascending: false })
        .limit(20),
      supabase
        .from('athlete_metrics_history')
        .select('*')
        .eq('athlete_id', deportista.id)
        .order('recorded_at', { ascending: false })
        .limit(20),
      supabase
        .from('user_follows')
        .select('id', { count: 'exact', head: true })
        .eq('athlete_id', deportista.id),
    ]).then(([histRes, metRes, folRes]) => {
      if (!histRes.error) setHistory(histRes.data || []);
      if (!metRes.error) setMetricsHistory(metRes.data || []);
      setFollowersCount(folRes.count || 0);
      setLoadingExtra(false);
    });
  }, [deportista.id]);

  const handleAddHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setAddingHistory(true);
    try {
      const { data, error } = await supabase
        .from('athlete_sports_history')
        .insert([
          {
            athlete_id: deportista.id,
            event_type: 'admin_note',
            title: newTitle.trim(),
            description: newDesc.trim() || null,
          },
        ])
        .select()
        .single();
      if (error) throw error;
      setHistory((prev) => [data, ...prev]);
      setNewTitle('');
      setNewDesc('');
      onToast('success', 'Entrada agregada al historial deportivo.');
    } catch (err: any) {
      onToast('error', `Error al agregar historial: ${err.message}`);
    } finally {
      setAddingHistory(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={deportista.name}
      subtitle={`${deportista.disciplines?.label || deportista.sport_id || 'Deporte'} · ${deportista.position || 'Sin posición'} · ${followersCount} seguidor(es)`}
      size="xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          Cerrar
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
          {[
            { id: 'perfil', label: 'Perfil y Donaciones', icon: User },
            { id: 'historial', label: `Historial (${history.length})`, icon: History },
            { id: 'metricas', label: `Métricas (${metricsHistory.length})`, icon: Activity },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                  tab === t.id ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'perfil' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
              <h4 className="font-semibold text-gray-900">Datos Generales</h4>
              <p><span className="text-gray-500">Edad:</span> {deportista.age || '-'}</p>
              <p><span className="text-gray-500">Colegio:</span> {deportista.school || '-'}</p>
              <p><span className="text-gray-500">Entrenador:</span> {deportista.coaches?.name || 'Sin asignar'}</p>
              <p><span className="text-gray-500">Estatura / Peso:</span> {deportista.height || '-'} / {deportista.weight || '-'}</p>
              <p><span className="text-gray-500">Nivel Académico:</span> {deportista.academic_level || '-'}</p>
              <p><span className="text-gray-500">Padre / Teléfono:</span> {deportista.parent_name || '-'} ({deportista.parent_phone || '-'})</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
              <h4 className="font-semibold text-gray-900">Donaciones y Wallet</h4>
              <p>
                <span className="text-gray-500">Donaciones habilitadas:</span>{' '}
                {deportista.allow_donations ? 'Sí' : 'No'}
              </p>
              <p><span className="text-gray-500">Balance:</span> ${Number(deportista.balance || 0).toFixed(2)}</p>
              <p><span className="text-gray-500">Wallet / Yappy:</span> {deportista.wallet_info || '-'}</p>
              <p><span className="text-gray-500">Objetivo:</span> {deportista.fundraising_desc || '-'}</p>
              <p><span className="text-gray-500">Info Médica:</span> {deportista.medical_info || '-'}</p>
            </div>
            {deportista.bio && (
              <div className="md:col-span-2 p-4 bg-white rounded-xl border border-gray-200">
                <h4 className="font-semibold text-gray-900 mb-1">Biografía</h4>
                <p className="text-gray-600">{deportista.bio}</p>
              </div>
            )}
          </div>
        )}

        {tab === 'historial' && (
          <div className="space-y-4">
            <form onSubmit={handleAddHistory} className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Título del hito deportivo..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
                required
              />
              <input
                type="text"
                placeholder="Descripción (opcional)"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              />
              <button
                type="submit"
                disabled={addingHistory || !newTitle.trim()}
                className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 shrink-0"
              >
                Agregar
              </button>
            </form>

            {loadingExtra ? (
              <div className="text-center text-sm text-gray-500 py-6">Cargando...</div>
            ) : history.length === 0 ? (
              <div className="text-center text-sm text-gray-500 py-6">Sin entradas en el historial deportivo.</div>
            ) : (
              <div className="divide-y divide-gray-200 border border-gray-200 rounded-xl">
                {history.map((h) => (
                  <div key={h.id} className="p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-gray-900">{h.title}</span>
                      <span className="text-xs text-gray-400">
                        {h.recorded_at ? new Date(h.recorded_at).toLocaleDateString('es-ES') : ''}
                      </span>
                    </div>
                    {h.description && <p className="text-xs text-gray-600 mt-1">{h.description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'metricas' && (
          <div className="space-y-4">
            {deportista.sport_metrics && Object.keys(deportista.sport_metrics).length > 0 && (
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                <h4 className="text-sm font-semibold text-gray-900 mb-2">Métricas Actuales (`sport_metrics`)</h4>
                <pre className="text-xs text-gray-700 overflow-x-auto bg-white p-3 rounded-lg border border-gray-200">
                  {JSON.stringify(deportista.sport_metrics, null, 2)}
                </pre>
              </div>
            )}
            {metricsHistory.length === 0 ? (
              <div className="text-center text-sm text-gray-500 py-6">
                Sin historial de métricas registrado.
              </div>
            ) : (
              <div className="divide-y divide-gray-200 border border-gray-200 rounded-xl">
                {metricsHistory.map((m) => (
                  <div key={m.id} className="p-3 flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-800">{m.metric_label}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-indigo-600">{m.value}</span>
                      <span className="text-xs text-gray-400">
                        {m.recorded_at ? new Date(m.recorded_at).toLocaleDateString('es-ES') : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
