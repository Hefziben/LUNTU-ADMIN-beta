import React, { useState, useEffect } from 'react';
import {
  Save,
  Globe,
  DollarSign,
  Sliders,
  Bell,
  User,
  Upload,
  Bot,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { uploadAvatar } from '../lib/storage';
import { ToastBanner, useToast } from './ui/Toast';

interface AppSettings {
  id: string;
  platform_name: string;
  platform_tagline: string;
  support_email: string;
  support_whatsapp: string;
  promax_whatsapp: string;
  pricing: {
    padres: number;
    entrenador: number;
    club: number;
    colegio: number;
    promax_usd: number;
    promax_trial_days: number;
  };
  promax_limits: {
    basico_max_atletas: number;
    basico_max_sesiones_mes: number;
    basico_metricas_visibles: number;
    basico_fortalezas_max: number;
  };
  igdd_weights: {
    tecnica: number;
    tactica: number;
    fisica: number;
    mental: number;
    progreso: number;
  };
  enabled_roles: Record<string, boolean>;
  notifications_config: {
    email_new_requests: boolean;
    email_subscriptions: boolean;
    push_events: boolean;
    maintenance_mode: boolean;
  };
  admin_profile: {
    name: string;
    email: string;
    role: string;
    avatar_url: string;
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  platform_name: 'LUNTU',
  platform_tagline: 'Plataforma Deportiva Juvenil',
  support_email: 'soporte@luntu.com',
  support_whatsapp: '+1 (829) 555-0101',
  promax_whatsapp: '+507 6512-1737',
  pricing: {
    padres: 10,
    entrenador: 25,
    club: 60,
    colegio: 80,
    promax_usd: 15,
    promax_trial_days: 30,
  },
  promax_limits: {
    basico_max_atletas: 15,
    basico_max_sesiones_mes: 60,
    basico_metricas_visibles: 4,
    basico_fortalezas_max: 1,
  },
  igdd_weights: {
    tecnica: 0.2,
    tactica: 0.35,
    fisica: 0.25,
    mental: 0.15,
    progreso: 0.05,
  },
  enabled_roles: {
    Usuario: true,
    Padres: true,
    Atleta: true,
    Entrenador: true,
    Club: false,
    Colegio: false,
  },
  notifications_config: {
    email_new_requests: true,
    email_subscriptions: true,
    push_events: true,
    maintenance_mode: false,
  },
  admin_profile: {
    name: 'Administrador LUNTU',
    email: 'admin@luntu.com',
    role: 'Super Admin',
    avatar_url: '',
  },
};

export function Configuracion() {
  const [activeTab, setActiveTab] = useState<'general' | 'precios' | 'roles' | 'perfil' | 'genius'>('general');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [geniusLogs, setGeniusLogs] = useState<any[]>([]);
  const [onlyUnrecognized, setOnlyUnrecognized] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const { toast, showToast, clearToast } = useToast();

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    if (activeTab === 'genius') {
      fetchGeniusLogs();
    }
  }, [activeTab, onlyUnrecognized]);

  async function fetchSettings() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...data,
          pricing: { ...DEFAULT_SETTINGS.pricing, ...(data.pricing || {}) },
          promax_limits: { ...DEFAULT_SETTINGS.promax_limits, ...(data.promax_limits || {}) },
          igdd_weights: { ...DEFAULT_SETTINGS.igdd_weights, ...(data.igdd_weights || {}) },
          enabled_roles: { ...DEFAULT_SETTINGS.enabled_roles, ...(data.enabled_roles || {}) },
          notifications_config: {
            ...DEFAULT_SETTINGS.notifications_config,
            ...(data.notifications_config || {}),
          },
          admin_profile: { ...DEFAULT_SETTINGS.admin_profile, ...(data.admin_profile || {}) },
        });
      }
    } catch (err: any) {
      showToast('error', `Error al cargar configuración: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function fetchGeniusLogs() {
    setLoadingLogs(true);
    try {
      let query = supabase
        .from('luntu_genius_chat_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (onlyUnrecognized) {
        query = query.eq('was_unrecognized', true);
      }
      const { data, error } = await query;
      if (error) throw error;
      setGeniusLogs(data || []);
    } catch (err: any) {
      showToast('error', `Error al cargar logs de Luntu Genius: ${err.message}`);
    } finally {
      setLoadingLogs(false);
    }
  }

  const igddSumPct = Math.round(
    (settings.igdd_weights.tecnica +
      settings.igdd_weights.tactica +
      settings.igdd_weights.fisica +
      settings.igdd_weights.mental +
      settings.igdd_weights.progreso) *
      100
  );

  const handleSave = async () => {
    if (igddSumPct !== 100) {
      showToast('error', `Los pesos IGDD deben sumar 100% (actual: ${igddSumPct}%).`);
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('app_settings')
        .upsert({ ...settings, id: 'default', updated_at: new Date().toISOString() });
      if (error) throw error;
      showToast('success', 'Configuración guardada en Supabase.');
    } catch (err: any) {
      showToast('error', `Error al guardar configuración: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadAvatar(file, 'admin');
      setSettings((prev) => ({
        ...prev,
        admin_profile: { ...prev.admin_profile, avatar_url: url },
      }));
      showToast('success', 'Avatar subido. Guarda los cambios para persistir.');
    } catch (err: any) {
      showToast('error', `Error al subir avatar: ${err.message}`);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'General y Contacto', icon: Globe },
    { id: 'precios', label: 'Precios y Límites ProMax', icon: DollarSign },
    { id: 'roles', label: 'Roles e IGDD', icon: Sliders },
    { id: 'perfil', label: 'Notificaciones y Perfil', icon: User },
    { id: 'genius', label: 'Luntu Genius Logs', icon: Bot },
  ] as const;

  return (
    <div className="space-y-6">
      <ToastBanner toast={toast} onClose={clearToast} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Configuración de Plataforma</h2>
          <p className="text-sm text-gray-500 mt-1">
            Parámetros centralizados en Supabase (`app_settings`) y telemetría de Luntu Genius.
          </p>
        </div>
        {activeTab !== 'genius' && (
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 w-fit"
          >
            <Save className="w-4 h-4" /> {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col lg:flex-row min-h-[500px]">
        {/* Vertical settings nav */}
        <div className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-gray-200 bg-gray-50/60 p-3 flex lg:flex-col gap-1 overflow-x-auto shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Settings panel */}
        <div className="flex-1 p-6 overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-sm text-gray-500">Cargando configuración...</div>
          ) : activeTab === 'general' ? (
            <div className="space-y-5 max-w-2xl">
              <h3 className="text-lg font-semibold text-gray-900">Identidad y Canales de Soporte</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de Plataforma</label>
                  <input
                    type="text"
                    value={settings.platform_name}
                    onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Eslogan</label>
                  <input
                    type="text"
                    value={settings.platform_tagline}
                    onChange={(e) => setSettings({ ...settings, platform_tagline: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email de Soporte</label>
                  <input
                    type="email"
                    value={settings.support_email}
                    onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">WhatsApp Soporte</label>
                  <input
                    type="text"
                    value={settings.support_whatsapp}
                    onChange={(e) => setSettings({ ...settings, support_whatsapp: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">WhatsApp ProMax / Pagos</label>
                  <input
                    type="text"
                    value={settings.promax_whatsapp}
                    onChange={(e) => setSettings({ ...settings, promax_whatsapp: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>
          ) : activeTab === 'precios' ? (
            <div className="space-y-6 max-w-2xl">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Precios Mensuales por Rol (USD)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {(
                    [
                      ['padres', 'Padres ($/mes)'],
                      ['entrenador', 'Entrenador ($/mes)'],
                      ['club', 'Club ($/mes)'],
                      ['colegio', 'Colegio ($/mes)'],
                      ['promax_usd', 'Luntu AI ProMax ($/mes)'],
                      ['promax_trial_days', 'Días de Prueba ProMax'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
                      <input
                        type="number"
                        min={0}
                        value={settings.pricing[key]}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            pricing: { ...settings.pricing, [key]: Number(e.target.value) || 0 },
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Límites del Plan Básico (Luntu AI)</h3>
                <div className="grid grid-cols-2 gap-4">
                  {(
                    [
                      ['basico_max_atletas', 'Máx. atletas por coach'],
                      ['basico_max_sesiones_mes', 'Máx. sesiones IA / mes'],
                      ['basico_metricas_visibles', 'Métricas visibles'],
                      ['basico_fortalezas_max', 'Fortalezas visibles'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
                      <input
                        type="number"
                        min={1}
                        value={settings.promax_limits[key]}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            promax_limits: {
                              ...settings.promax_limits,
                              [key]: Number(e.target.value) || 1,
                            },
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeTab === 'roles' ? (
            <div className="space-y-6 max-w-2xl">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-1">Roles Habilitados en Onboarding</h3>
                <p className="text-xs text-gray-500 mb-3">Controla qué roles aparecen activos en la selección de perfiles de la app.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Object.entries(settings.enabled_roles).map(([role, enabled]) => (
                    <label
                      key={role}
                      className="flex items-center justify-between p-3 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer"
                    >
                      <span className="text-sm font-medium text-gray-800">{role}</span>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            enabled_roles: { ...settings.enabled_roles, [role]: e.target.checked },
                          })
                        }
                        className="rounded text-indigo-600"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-gray-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">Pesos del Algoritmo IGDD</h3>
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                      igddSumPct === 100
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    Total: {igddSumPct}%
                  </span>
                </div>
                {(
                  [
                    ['tecnica', 'Técnica'],
                    ['tactica', 'Táctica'],
                    ['fisica', 'Física'],
                    ['mental', 'Mental'],
                    ['progreso', 'Progreso'],
                  ] as const
                ).map(([key, label]) => {
                  const pct = Math.round(settings.igdd_weights[key] * 100);
                  return (
                    <div key={key}>
                      <div className="flex justify-between text-sm text-gray-700 mb-1">
                        <span>{label}</span>
                        <span className="font-semibold text-indigo-600">{pct}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={pct}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            igdd_weights: {
                              ...settings.igdd_weights,
                              [key]: Number((parseInt(e.target.value, 10) / 100).toFixed(2)),
                            },
                          })
                        }
                        className="w-full accent-indigo-600"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === 'perfil' ? (
            <div className="space-y-6 max-w-2xl">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Perfil de Administrador</h3>
                <div className="flex items-center gap-4 mb-4">
                  {settings.admin_profile.avatar_url ? (
                    <img
                      src={settings.admin_profile.avatar_url}
                      alt="Admin"
                      className="w-16 h-16 rounded-full object-cover border"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-lg">
                      AD
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingAvatar ? 'Subiendo...' : 'Cambiar Avatar'}
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
                    <input
                      type="text"
                      value={settings.admin_profile.name}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          admin_profile: { ...settings.admin_profile, name: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={settings.admin_profile.email}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          admin_profile: { ...settings.admin_profile, email: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-200 space-y-3">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-indigo-600" /> Notificaciones y Sistema
                </h3>
                {(
                  [
                    ['email_new_requests', 'Notificar nuevas solicitudes de registro'],
                    ['email_subscriptions', 'Alertas de suscripciones y renovaciones'],
                    ['push_events', 'Notificaciones push (FCM) para eventos'],
                    ['maintenance_mode', 'Modo Mantenimiento'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between p-3 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer"
                  >
                    <span className="text-sm text-gray-800">{label}</span>
                    <input
                      type="checkbox"
                      checked={settings.notifications_config[key]}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          notifications_config: {
                            ...settings.notifications_config,
                            [key]: e.target.checked,
                          },
                        })
                      }
                      className="rounded text-indigo-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Telemetría Luntu Genius</h3>
                  <p className="text-xs text-gray-500">
                    Consultas recientes de usuarios al asistente IA (`luntu_genius_chat_logs`).
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyUnrecognized}
                    onChange={(e) => setOnlyUnrecognized(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <AlertTriangle className="w-3.5 h-3.5" /> Solo consultas no reconocidas
                </label>
              </div>

              {loadingLogs ? (
                <div className="py-10 text-center text-sm text-gray-500">Cargando logs...</div>
              ) : geniusLogs.length === 0 ? (
                <div className="py-10 text-center text-sm text-gray-500">
                  No hay consultas registradas con este filtro.
                </div>
              ) : (
                <div className="overflow-x-auto border border-gray-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 font-semibold text-gray-500 uppercase">
                        <th className="py-2.5 px-3">Rol</th>
                        <th className="py-2.5 px-3">Consulta</th>
                        <th className="py-2.5 px-3">Intención / Modelo</th>
                        <th className="py-2.5 px-3">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {geniusLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-gray-50">
                          <td className="py-2.5 px-3 font-medium text-gray-700">{log.user_role}</td>
                          <td className="py-2.5 px-3 max-w-[320px]">
                            <div className="text-gray-900 font-medium">{log.raw_query}</div>
                            {log.answer_preview && (
                              <div className="text-gray-500 truncate mt-0.5">{log.answer_preview}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full font-medium ${
                                log.was_unrecognized
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-indigo-50 text-indigo-700'
                              }`}
                            >
                              {log.detected_intent}
                            </span>
                            <div className="text-[11px] text-gray-400 mt-0.5">{log.used_model}</div>
                          </td>
                          <td className="py-2.5 px-3 text-gray-500 whitespace-nowrap">
                            {log.created_at
                              ? new Date(log.created_at).toLocaleString('es-ES', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
