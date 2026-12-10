import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Medal,
  UserCog,
  Building2,
  GraduationCap,
  Trophy,
  Clock,
  CheckCircle2,
  Video,
  Inbox,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { supabase } from '../lib/supabase';

const COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

type DateRange = 'week' | 'month' | 'year' | 'all';

interface ActivityItem {
  id: string;
  text: string;
  subtext: string;
  date: string;
  type: 'registro' | 'entrenamiento' | 'usuario';
}

export function Dashboard({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [loading, setLoading] = useState(true);

  const [profiles, setProfiles] = useState<any[]>([]);
  const [athletes, setAthletes] = useState<any[]>([]);
  const [coaches, setCoaches] = useState<any[]>([]);
  const [counts, setCounts] = useState({
    clubs: 0,
    colegios: 0,
    disciplines: 0,
    videos: 0,
    pendingCoachVerifications: 0,
    pendingTrainingRequests: 0,
  });
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    setLoading(true);
    try {
      const [
        profilesRes,
        athletesRes,
        coachesRes,
        clubsRes,
        colegiosRes,
        disciplinesRes,
        videosRes,
        solicitudesRes,
        trainingReqRes,
      ] = await Promise.all([
        supabase.from('user_profiles').select('id, name, role, created_at').order('created_at', { ascending: false }),
        supabase.from('athletes').select('id, sport_id, created_at, disciplines(label)'),
        supabase.from('coaches').select('id, verification_status, subscription_plan, created_at'),
        supabase.from('clubs').select('id', { count: 'exact', head: true }),
        supabase.from('colegios').select('id', { count: 'exact', head: true }),
        supabase.from('disciplines').select('id', { count: 'exact', head: true }),
        supabase.from('athlete_videos').select('id', { count: 'exact', head: true }),
        supabase
          .from('solicitudes_registro')
          .select('id, nombre, tipo, estado, fecha, created_at')
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('training_requests')
          .select('id, status, created_at, athletes(name), coaches(name)')
          .order('created_at', { ascending: false })
          .limit(6),
      ]);

      const profList = profilesRes.data || [];
      const athList = athletesRes.data || [];
      const coachList = coachesRes.data || [];

      setProfiles(profList);
      setAthletes(athList);
      setCoaches(coachList);

      const pendingVerif = coachList.filter(
        (c: any) => !c.verification_status || c.verification_status === 'pendiente'
      ).length;
      const pendingTrain = (trainingReqRes.data || []).filter(
        (r: any) => r.status === 'pendiente'
      ).length;

      setCounts({
        clubs: clubsRes.count || 0,
        colegios: colegiosRes.count || 0,
        disciplines: disciplinesRes.count || 0,
        videos: videosRes.count || 0,
        pendingCoachVerifications: pendingVerif,
        pendingTrainingRequests: pendingTrain,
      });

      const items: ActivityItem[] = [];
      (solicitudesRes.data || []).forEach((s: any) => {
        items.push({
          id: `sol-${s.id}`,
          text: `Solicitud de ${s.tipo || 'registro'}: ${s.nombre}`,
          subtext: `Estado: ${s.estado || 'Pendiente'}`,
          date: s.created_at || s.fecha || '',
          type: 'registro',
        });
      });
      (trainingReqRes.data || []).forEach((t: any) => {
        items.push({
          id: `tr-${t.id}`,
          text: `${t.athletes?.name || 'Atleta'} solicitó entrenar con ${t.coaches?.name || 'Entrenador'}`,
          subtext: `Estado: ${t.status}`,
          date: t.created_at || '',
          type: 'entrenamiento',
        });
      });
      profList.slice(0, 4).forEach((p: any) => {
        items.push({
          id: `usr-${p.id}`,
          text: `Nuevo perfil (${p.role}): ${p.name || 'Sin nombre'}`,
          subtext: 'Registro en app móvil',
          date: p.created_at || '',
          type: 'usuario',
        });
      });

      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setRecentActivity(items.slice(0, 8));
    } catch (err) {
      console.error('Error loading dashboard:', err);
    } finally {
      setLoading(false);
    }
  }

  const cutoffDate = useMemo(() => {
    const now = new Date();
    if (dateRange === 'week') return new Date(now.getTime() - 7 * 86400000);
    if (dateRange === 'month') return new Date(now.getTime() - 30 * 86400000);
    if (dateRange === 'year') return new Date(now.getTime() - 365 * 86400000);
    return null;
  }, [dateRange]);

  const filteredProfiles = useMemo(() => {
    if (!cutoffDate) return profiles;
    return profiles.filter((p) => p.created_at && new Date(p.created_at) >= cutoffDate);
  }, [profiles, cutoffDate]);

  const roleDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    filteredProfiles.forEach((p) => {
      const r = p.role || 'Otro';
      map[r] = (map[r] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [filteredProfiles]);

  const sportDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    athletes.forEach((a: any) => {
      const label = a.disciplines?.label || a.sport_id || 'Sin deporte';
      map[label] = (map[label] || 0) + 1;
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [athletes]);

  const growthSeries = useMemo(() => {
    const buckets: Record<string, { label: string; usuarios: number; sortKey: string }> = {};
    filteredProfiles.forEach((p) => {
      if (!p.created_at) return;
      const d = new Date(p.created_at);
      const sortKey =
        dateRange === 'week' || dateRange === 'month'
          ? d.toISOString().slice(0, 10)
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label =
        dateRange === 'week' || dateRange === 'month'
          ? d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
          : d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' });
      if (!buckets[sortKey]) buckets[sortKey] = { label, usuarios: 0, sortKey };
      buckets[sortKey].usuarios += 1;
    });
    return Object.values(buckets).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [filteredProfiles, dateRange]);

  const formatDate = (iso: string) => {
    if (!iso) return 'Reciente';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const kpis = [
    { title: 'Usuarios (Perfiles)', value: filteredProfiles.length, icon: Users, color: 'bg-indigo-50 text-indigo-600', tab: 'usuarios' },
    { title: 'Deportistas', value: athletes.length, icon: Medal, color: 'bg-emerald-50 text-emerald-600', tab: 'deportistas' },
    { title: 'Entrenadores', value: coaches.length, icon: UserCog, color: 'bg-amber-50 text-amber-600', tab: 'entrenadores' },
    { title: 'Clubes', value: counts.clubs, icon: Building2, color: 'bg-purple-50 text-purple-600', tab: 'clubes' },
    { title: 'Colegios', value: counts.colegios, icon: GraduationCap, color: 'bg-sky-50 text-sky-600', tab: 'colegios' },
    { title: 'Highlights', value: counts.videos, icon: Video, color: 'bg-rose-50 text-rose-600', tab: 'highlights' },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Resumen General</h2>
          <p className="text-sm text-gray-500 mt-1">
            Métricas en tiempo real sincronizadas con LUNTU App.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white border border-gray-200 p-1 rounded-lg shadow-sm w-fit">
          {(
            [
              { id: 'week', label: '7 días' },
              { id: 'month', label: '30 días' },
              { id: 'year', label: '1 año' },
              { id: 'all', label: 'Todo' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setDateRange(r.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                dateRange === r.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Actionable alerts */}
      {(counts.pendingCoachVerifications > 0 || counts.pendingTrainingRequests > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {counts.pendingCoachVerifications > 0 && (
            <button
              type="button"
              onClick={() => onNavigate?.('entrenadores')}
              className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-xl text-left hover:bg-amber-100/70 transition-colors"
            >
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    {counts.pendingCoachVerifications} entrenador(es) pendientes de verificación
                  </p>
                  <p className="text-xs text-amber-700">Revisa cédulas y certificados subidos desde la app.</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-amber-700 shrink-0" />
            </button>
          )}
          {counts.pendingTrainingRequests > 0 && (
            <button
              type="button"
              onClick={() => onNavigate?.('solicitudes')}
              className="flex items-center justify-between p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-left hover:bg-indigo-100/70 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Inbox className="w-5 h-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-indigo-900">
                    {counts.pendingTrainingRequests} solicitud(es) de entrenamiento pendientes
                  </p>
                  <p className="text-xs text-indigo-700">Atletas esperando aprobación de entrenador.</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-indigo-700 shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.title}
              type="button"
              onClick={() => onNavigate?.(kpi.tab)}
              className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm hover:border-indigo-300 transition-all text-left"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg ${kpi.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <Trophy className="w-3.5 h-3.5 text-gray-300" />
              </div>
              <div className="text-2xl font-bold text-gray-900">
                {loading ? '—' : kpi.value.toLocaleString()}
              </div>
              <div className="text-xs font-medium text-gray-500 mt-0.5 truncate">{kpi.title}</div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-gray-900">Registros de Usuarios</h3>
              <p className="text-xs text-gray-500">Perfiles creados en el período seleccionado</p>
            </div>
          </div>
          <div className="h-64">
            {growthSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={growthSeries} margin={{ top: 5, right: 16, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="label" tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="usuarios"
                    name="Perfiles"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorUsers)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                Sin registros en este rango de fechas.
              </div>
            )}
          </div>
        </div>

        {/* Users by Role */}
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <h3 className="text-base font-semibold text-gray-900 mb-1">Perfiles por Rol</h3>
          <p className="text-xs text-gray-500 mb-4">Distribución en `user_profiles`</p>
          <div className="h-64">
            {roleDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roleDistribution} layout="vertical" margin={{ top: 0, right: 16, left: 12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: '#6b7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={85} tick={{ fill: '#374151', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" name="Perfiles" fill="#4f46e5" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                Sin perfiles registrados.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Athletes by Sport + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <h3 className="text-base font-semibold text-gray-900 mb-1">Deportistas por Disciplina</h3>
          <p className="text-xs text-gray-500 mb-4">{counts.disciplines} disciplinas activas</p>
          {sportDistribution.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sportDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {sportDistribution.map((entry, idx) => (
                        <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {sportDistribution.map((entry, idx) => (
                  <div key={entry.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                      />
                      <span className="text-gray-700 truncate">{entry.name}</span>
                    </div>
                    <span className="font-semibold text-gray-900 ml-2">{entry.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-56 flex items-center justify-center text-sm text-gray-400">
              No hay deportistas registrados.
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col">
          <h3 className="text-base font-semibold text-gray-900 mb-1">Actividad Reciente</h3>
          <p className="text-xs text-gray-500 mb-4">Últimos registros y solicitudes de la plataforma</p>
          <div className="divide-y divide-gray-100 flex-1 overflow-y-auto max-h-64">
            {recentActivity.length > 0 ? (
              recentActivity.map((item) => (
                <div key={item.id} className="py-2.5 flex items-start gap-3">
                  <div
                    className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
                      item.type === 'registro'
                        ? 'bg-amber-50 text-amber-600'
                        : item.type === 'entrenamiento'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    {item.type === 'registro' ? (
                      <Clock className="w-4 h-4" />
                    ) : item.type === 'entrenamiento' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Users className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 leading-snug">{item.text}</p>
                    <div className="flex items-center justify-between gap-2 mt-0.5 text-xs text-gray-500">
                      <span>{item.subtext}</span>
                      <span className="shrink-0 text-gray-400">{formatDate(item.date)}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-10 text-center text-sm text-gray-400">
                No hay actividad reciente.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
