import React from 'react';
import {
  LayoutDashboard,
  Megaphone,
  Calendar,
  Building2,
  GraduationCap,
  Users,
  UserCog,
  Trophy,
  Tags,
  Medal,
  Video,
  Newspaper,
  BookOpen,
  CreditCard,
  Inbox,
  Mic,
  Settings,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Usuarios y Comunidad',
    items: [
      { id: 'usuarios', label: 'Usuarios y Familias', icon: Users },
      { id: 'deportistas', label: 'Deportistas', icon: Medal },
      { id: 'entrenadores', label: 'Entrenadores', icon: UserCog },
      { id: 'clubes', label: 'Clubes', icon: Building2 },
      { id: 'colegios', label: 'Colegios', icon: GraduationCap },
    ],
  },
  {
    title: 'Operación Deportiva',
    items: [
      { id: 'agendas', label: 'Agendas y Tareas', icon: Calendar },
      { id: 'disciplinas', label: 'Disciplinas', icon: Trophy },
      { id: 'categorias', label: 'Categorías', icon: Tags },
      { id: 'solicitudes', label: 'Solicitudes', icon: Inbox },
    ],
  },
  {
    title: 'Contenido y Crecimiento',
    items: [
      { id: 'highlights', label: 'Highlights', icon: Video },
      { id: 'news', label: 'News', icon: Newspaper },
      { id: 'guiapadres', label: 'Guía y FAQs', icon: BookOpen },
      { id: 'entrevistas', label: 'Entrevistas', icon: Mic },
      { id: 'publicidad', label: 'Publicidad', icon: Megaphone },
    ],
  },
  {
    title: 'Negocio y Sistema',
    items: [
      { id: 'suscripciones', label: 'Suscripciones', icon: CreditCard },
      { id: 'configuracion', label: 'Configuración', icon: Settings },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

export function Sidebar({
  activeTab,
  setActiveTab,
  isMobileOpen,
  setIsMobileOpen,
  isCollapsed,
  setIsCollapsed,
}: SidebarProps) {
  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 bg-white border-r border-gray-200 flex flex-col transition-all duration-200 ease-in-out lg:static lg:translate-x-0 shrink-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'w-64 lg:w-[72px]' : 'w-64'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-200 shrink-0">
          <div className={`flex items-center gap-2.5 overflow-hidden ${isCollapsed ? 'lg:justify-center lg:w-full' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-base shrink-0">
              L
            </div>
            <div className={`${isCollapsed ? 'lg:hidden' : ''} min-w-0`}>
              <span className="text-base font-bold text-gray-900 tracking-tight block leading-tight">
                LUNTU
              </span>
              <span className="text-[11px] font-medium text-indigo-600 uppercase tracking-wider block leading-tight">
                Admin Panel
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div
                className={`px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 ${
                  isCollapsed ? 'lg:hidden' : ''
                }`}
              >
                {group.title}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={isCollapsed ? item.label : undefined}
                      onClick={() => {
                        setActiveTab(item.id);
                        setIsMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isCollapsed ? 'lg:justify-center lg:px-2' : ''
                      } ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          isActive ? 'text-indigo-600' : 'text-gray-400'
                        }`}
                      />
                      <span className={`truncate ${isCollapsed ? 'lg:hidden' : ''}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="hidden lg:flex border-t border-gray-200 p-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? 'Expandir menú lateral' : 'Colapsar menú lateral'}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors ${
              isCollapsed ? 'justify-center' : ''
            }`}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span>Colapsar barra</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
