import React, { useState, useEffect } from 'react';
import { Sidebar, ALL_NAV_ITEMS } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Usuarios } from './components/Usuarios';
import { Publicidad } from './components/Publicidad';
import { Agendas } from './components/Agendas';
import { Clubes } from './components/Clubes';
import { Colegios } from './components/Colegios';
import { Entrenadores } from './components/Entrenadores';
import { Disciplinas } from './components/Disciplinas';
import { Categorias } from './components/Categorias';
import { Deportistas } from './components/Deportistas';
import { Highlights } from './components/Highlights';
import { News } from './components/News';
import { GuiaPadres } from './components/GuiaPadres';
import { Suscripciones } from './components/Suscripciones';
import { Solicitudes } from './components/Solicitudes';
import { Entrevistas } from './components/Entrevistas';
import { Configuracion } from './components/Configuracion';
import { Menu } from 'lucide-react';
import { supabase } from './lib/supabase';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('luntu_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [adminBadge, setAdminBadge] = useState<{ name: string; avatar_url?: string }>({
    name: 'Admin LUNTU',
  });

  useEffect(() => {
    try {
      localStorage.setItem('luntu_admin_sidebar_collapsed', String(isCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [isCollapsed]);

  useEffect(() => {
    supabase
      .from('app_settings')
      .select('admin_profile')
      .eq('id', 'default')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.admin_profile?.name) {
          setAdminBadge({
            name: data.admin_profile.name,
            avatar_url: data.admin_profile.avatar_url || '',
          });
        }
      });
  }, [activeTab]);

  const activeNavItem = ALL_NAV_ITEMS.find((i) => i.id === activeTab);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard onNavigate={setActiveTab} />;
      case 'usuarios': return <Usuarios />;
      case 'publicidad': return <Publicidad />;
      case 'agendas': return <Agendas />;
      case 'clubes': return <Clubes />;
      case 'colegios': return <Colegios />;
      case 'entrenadores': return <Entrenadores />;
      case 'disciplinas': return <Disciplinas />;
      case 'categorias': return <Categorias />;
      case 'deportistas': return <Deportistas />;
      case 'highlights': return <Highlights />;
      case 'news': return <News />;
      case 'guiapadres': return <GuiaPadres />;
      case 'entrevistas': return <Entrevistas />;
      case 'suscripciones': return <Suscripciones />;
      case 'solicitudes': return <Solicitudes />;
      case 'configuracion': return <Configuracion />;
      default: return <Dashboard onNavigate={setActiveTab} />;
    }
  };

  const initials = adminBadge.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'AD';

  return (
    <div className="flex h-screen bg-gray-50 font-sans text-gray-900 overflow-hidden">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        isCollapsed={isCollapsed}
        setIsCollapsed={setIsCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="bg-white border-b border-gray-200 h-16 flex items-center px-4 lg:px-6 justify-between shrink-0 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="p-2 rounded-md hover:bg-gray-100 text-gray-500 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-gray-900 truncate">
                {activeNavItem?.label || 'LUNTU Admin Panel'}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('configuracion')}
            className="flex items-center gap-2.5 hover:bg-gray-50 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
            title="Ir a Configuración"
          >
            <span className="hidden sm:inline text-sm font-medium text-gray-700 max-w-[180px] truncate">
              {adminBadge.name}
            </span>
            {adminBadge.avatar_url ? (
              <img
                src={adminBadge.avatar_url}
                alt={adminBadge.name}
                className="w-8 h-8 rounded-full object-cover border border-gray-200"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-semibold text-xs">
                {initials}
              </div>
            )}
          </button>
        </header>

        <main className="flex-1 overflow-auto p-4 lg:p-6">
          <div className="max-w-[1600px] mx-auto w-full">{renderContent()}</div>
        </main>
      </div>
    </div>
  );
}
