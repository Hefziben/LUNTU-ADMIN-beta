import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, MapPin, Star, Edit2, Trash2, Globe, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAdminMedia } from '../lib/storage';
import { Modal } from './ui/Modal';
import { ToastBanner, useToast } from './ui/Toast';

interface Club {
  id: string;
  name: string;
  location?: string | null;
  rating?: number | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  description?: string | null;
  image_url?: string | null;
  created_at?: string | null;
}

export function Clubes() {
  const [clubes, setClubes] = useState<Club[]>([]);
  const [disciplines, setDisciplines] = useState<{ id: string; label: string }[]>([]);
  const [clubDisciplinesMap, setClubDisciplinesMap] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchClubes();
  }, []);

  async function fetchClubes() {
    setLoading(true);
    try {
      const [clubsRes, discRes, cdRes] = await Promise.all([
        supabase.from('clubs').select('*').order('name', { ascending: true }),
        supabase.from('disciplines').select('id, label').order('label', { ascending: true }),
        supabase.from('club_disciplines').select('club_id, discipline_id'),
      ]);
      if (clubsRes.error) throw clubsRes.error;
      setClubes(clubsRes.data || []);
      if (!discRes.error) setDisciplines(discRes.data || []);
      if (!cdRes.error && cdRes.data) {
        const map: Record<string, string[]> = {};
        cdRes.data.forEach((row: any) => {
          if (!map[row.club_id]) map[row.club_id] = [];
          map[row.club_id].push(row.discipline_id);
        });
        setClubDisciplinesMap(map);
      }
    } catch (err: any) {
      showToast('error', `Error al cargar clubes: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const handleDelete = async (club: Club) => {
    if (!window.confirm(`¿Eliminar el club "${club.name}"?`)) return;
    try {
      await supabase.from('club_disciplines').delete().eq('club_id', club.id);
      const { error } = await supabase.from('clubs').delete().eq('id', club.id);
      if (error) throw error;
      setClubes((prev) => prev.filter((c) => c.id !== club.id));
      showToast('success', 'Club eliminado correctamente.');
    } catch (err: any) {
      showToast('error', `Error al eliminar club: ${err.message}`);
    }
  };

  const handleSave = async (payload: Partial<Club>, selectedDisciplineIds: string[]) => {
    try {
      let savedId: string;
      if (editingClub) {
        const { data, error } = await supabase
          .from('clubs')
          .update(payload)
          .eq('id', editingClub.id)
          .select()
          .single();
        if (error) throw error;
        savedId = data.id;
        setClubes((prev) => prev.map((c) => (c.id === editingClub.id ? data : c)));
      } else {
        const { data, error } = await supabase.from('clubs').insert([payload]).select().single();
        if (error) throw error;
        savedId = data.id;
        setClubes((prev) => [data, ...prev]);
      }

      // Sync club_disciplines
      await supabase.from('club_disciplines').delete().eq('club_id', savedId);
      if (selectedDisciplineIds.length > 0) {
        await supabase
          .from('club_disciplines')
          .insert(selectedDisciplineIds.map((discipline_id) => ({ club_id: savedId, discipline_id })));
      }
      setClubDisciplinesMap((prev) => ({ ...prev, [savedId]: selectedDisciplineIds }));

      showToast('success', editingClub ? 'Club actualizado.' : 'Club creado correctamente.');
      setShowModal(false);
      setEditingClub(null);
    } catch (err: any) {
      showToast('error', `Error al guardar club: ${err.message}`);
    }
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clubes;
    return clubes.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [clubes, searchTerm]);

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Clubes</h2>
          <p className="text-sm text-gray-500 mt-1">
            Directorio de clubes deportivos y disciplinas asociadas visibles en la app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingClub(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors w-fit"
        >
          <Plus className="w-4 h-4" /> Nuevo Club
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar club por nombre, ubicación o email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <span className="text-xs font-medium text-gray-500">{filtered.length} clubes</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4">Club</th>
                <th className="py-3 px-4">Ubicación</th>
                <th className="py-3 px-4 hidden lg:table-cell">Disciplinas</th>
                <th className="py-3 px-4">Contacto</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">Cargando clubes...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-500">No se encontraron clubes.</td>
                </tr>
              ) : (
                filtered.map((club) => {
                  const discIds = clubDisciplinesMap[club.id] || [];
                  return (
                    <tr key={club.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {club.image_url ? (
                            <img
                              src={club.image_url}
                              alt={club.name}
                              className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                              {club.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-gray-900 truncate max-w-[180px]">{club.name}</div>
                            {club.website && (
                              <a
                                href={club.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1"
                              >
                                <Globe className="w-3 h-3" /> Web
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span className="truncate max-w-[170px]">{club.location || '-'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="flex flex-wrap gap-1">
                          {discIds.length > 0 ? (
                            discIds.map((id) => {
                              const label = disciplines.find((d) => d.id === id)?.label || id;
                              return (
                                <span
                                  key={id}
                                  className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700"
                                >
                                  {label}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        <div>{club.email || '-'}</div>
                        <div className="text-gray-400">{club.phone || ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-medium text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {club.rating ?? 5.0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar"
                            onClick={() => {
                              setEditingClub(club);
                              setShowModal(true);
                            }}
                            className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Eliminar"
                            onClick={() => handleDelete(club)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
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

      {showModal && (
        <ClubModal
          initialData={editingClub}
          initialDisciplineIds={editingClub ? clubDisciplinesMap[editingClub.id] || [] : []}
          disciplines={disciplines}
          onClose={() => {
            setShowModal(false);
            setEditingClub(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

function ClubModal({
  initialData,
  initialDisciplineIds,
  disciplines,
  onClose,
  onSave,
}: {
  initialData: Club | null;
  initialDisciplineIds: string[];
  disciplines: { id: string; label: string }[];
  onClose: () => void;
  onSave: (payload: Partial<Club>, selectedDisciplineIds: string[]) => Promise<void>;
}) {
  const [name, setName] = useState(initialData?.name || '');
  const [location, setLocation] = useState(initialData?.location || '');
  const [rating, setRating] = useState(initialData?.rating?.toString() || '5.0');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [email, setEmail] = useState(initialData?.email || '');
  const [website, setWebsite] = useState(initialData?.website || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [imageUrl, setImageUrl] = useState(initialData?.image_url || '');
  const [selectedDiscs, setSelectedDiscs] = useState<string[]>(initialDisciplineIds);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleDisc = (id: string) => {
    setSelectedDiscs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminMedia(file, 'clubs');
      setImageUrl(url);
    } catch (err: any) {
      alert(`Error al subir imagen: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const parsedRating = parseFloat(rating);
    await onSave(
      {
        name: name.trim(),
        location: location.trim() || null,
        rating: Number.isFinite(parsedRating) ? parsedRating : 5.0,
        phone: phone.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        description: description.trim() || null,
        image_url: imageUrl || null,
      },
      selectedDiscs
    );
    setSaving(false);
  };

  return (
    <Modal
      onClose={onClose}
      title={initialData ? 'Editar Club' : 'Nuevo Club'}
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
            form="club-form"
            disabled={saving || uploading || !name.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Guardando...' : initialData ? 'Guardar Cambios' : 'Guardar'}
          </button>
        </>
      }
    >
      <form id="club-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          {imageUrl ? (
            <img src={imageUrl} alt={name} className="w-16 h-16 rounded-xl object-cover border border-gray-200" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-gray-100 text-gray-400 flex items-center justify-center text-xs">
              Logo
            </div>
          )}
          <div className="flex-1">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Subiendo...' : 'Subir Logo / Imagen'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
            <input
              type="url"
              placeholder="O pegar URL de imagen..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="mt-2 w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre del Club *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Sitio Web</label>
          <input
            type="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Disciplinas del Club</label>
          <div className="flex flex-wrap gap-2">
            {disciplines.map((d) => {
              const active = selectedDiscs.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDisc(d.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </form>
    </Modal>
  );
}
