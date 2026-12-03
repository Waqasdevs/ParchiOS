'use client';

import React from 'react';
import { 
  Store, 
  UtensilsCrossed, 
  Receipt, 
  ChefHat, 
  LayoutGrid, 
  Bike, 
  Package, 
  Users, 
  BarChart3, 
  Settings, 
  LogOut,
  Sparkles,
  Download,
  BookOpen
} from 'lucide-react';
import type { Employee } from '@/types';

export type NavTab = 
  | 'pos' 
  | 'catalog'
  | 'orders' 
  | 'tables' 
  | 'delivery' 
  | 'inventory' 
  | 'employees' 
  | 'reports' 
  | 'settings';

interface AppleSidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeOrdersCount: number;
  activeDeliveryCount: number;
  lowStockCount: number;
  currentStaff: Employee | null;
  onOpenPinSwitch: () => void;
  onOpenInstall?: () => void;
  onCloseMobile?: () => void;
  badgeText?: string;
  subtitle?: string;
  logoUrl?: string;
  brandTitle?: string;
}

export const AppleSidebar: React.FC<AppleSidebarProps> = ({
  currentTab,
  onSelectTab,
  activeOrdersCount,
  activeDeliveryCount,
  lowStockCount,
  currentStaff,
  onOpenPinSwitch,
  onOpenInstall,
  onCloseMobile,
  badgeText = 'Demo',
  subtitle = 'Restaurant POS & KOT',
  logoUrl = '/icon-192.png',
  brandTitle = 'parchiOS',
}) => {
  const navItems = [
    { id: 'pos' as NavTab, label: 'POS Terminal', icon: UtensilsCrossed, badge: 0 },
    { id: 'catalog' as NavTab, label: 'Menu & Catalog', icon: BookOpen, badge: 0 },
    { id: 'orders' as NavTab, label: 'Live Orders', icon: Receipt, badge: activeOrdersCount, badgeColor: 'bg-apple-blue' },
    { id: 'tables' as NavTab, label: 'Table Layout', icon: LayoutGrid, badge: 0 },
    { id: 'delivery' as NavTab, label: 'Home Delivery', icon: Bike, badge: activeDeliveryCount, badgeColor: 'bg-apple-indigo' },
    { id: 'inventory' as NavTab, label: 'Inventory / Stock', icon: Package, badge: lowStockCount, badgeColor: 'bg-apple-red' },
    { id: 'employees' as NavTab, label: 'Staff & Shifts', icon: Users, badge: 0 },
    { id: 'reports' as NavTab, label: 'Sales Reports', icon: BarChart3, badge: 0 },
    { id: 'settings' as NavTab, label: 'Settings', icon: Settings, badge: 0 },
  ];

  return (
    <aside className="w-full lg:w-[208px] xl:w-[228px] 2xl:w-64 h-full lg:h-[100dvh] flex flex-col justify-between border-r border-black/5 dark:border-white/10 bg-white/95 dark:bg-[#201D18]/95 backdrop-blur-2xl select-none z-30 transition-all shrink-0">
      {/* Brand Header */}
      <div className="p-3.5 pb-2.5 2xl:p-5 2xl:pb-3 shrink-0">
        <div className="flex items-center justify-between gap-2.5 2xl:gap-3">
          <div className="flex items-center gap-2.5 2xl:gap-3 min-w-0">
            <div className="w-8 h-8 2xl:w-10 2xl:h-10 rounded-xl 2xl:rounded-2xl bg-ink overflow-hidden shadow-apple-sm shrink-0 flex items-center justify-center border border-black/5 dark:border-white/10">
              <img src={logoUrl} alt={`${brandTitle} Logo`} className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-bold text-sm 2xl:text-base tracking-tight text-neutral-900 dark:text-neutral-100 truncate">
                  {brandTitle}
                </h1>
                {badgeText && badgeText.length <= 8 && (
                  <span className="text-[9px] 2xl:text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded-full bg-rush/10 text-rush shrink-0">
                    {badgeText}
                  </span>
                )}
              </div>
              <p className="text-[11px] 2xl:text-xs text-neutral-500 dark:text-neutral-400 font-medium truncate">{subtitle}</p>
            </div>
          </div>

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 text-xs font-bold"
              aria-label="Close Navigation"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-2.5 2xl:px-3 py-1.5 2xl:py-2 space-y-0.5 2xl:space-y-1 overflow-y-auto">
        <div className="px-2.5 2xl:px-3 py-0.5 2xl:py-1 text-[10px] 2xl:text-[11px] font-bold tracking-wider uppercase text-neutral-400 dark:text-neutral-500">
          Operations
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 xl:px-3 xl:py-2 2xl:px-3.5 2xl:py-2.5 rounded-xl font-medium text-[13px] 2xl:text-[14px] transition-all duration-150 ${
                isActive
                  ? 'bg-apple-blue text-white shadow-apple-sm font-semibold'
                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-800/60 active:scale-[0.98]'
              }`}
            >
              <div className="flex items-center gap-2.5 2xl:gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-neutral-600 dark:text-neutral-300'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge > 0 && (
                <span
                  className={`text-[10px] 2xl:text-[11px] font-bold px-1.5 2xl:px-2 py-0.5 rounded-full shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-rush text-white shadow-sm'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Download / Install App Trigger */}
      {onOpenInstall && (
        <div className="px-2.5 2xl:px-3 pb-1.5 2xl:pb-2 shrink-0">
          <button
            onClick={onOpenInstall}
            className="w-full flex items-center justify-center gap-1.5 2xl:gap-2 py-1.5 2xl:py-2 px-2.5 2xl:px-3 rounded-xl bg-apple-blue/10 hover:bg-apple-blue/20 text-apple-blue text-[11px] 2xl:text-xs font-bold transition-all"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Install Desktop App</span>
          </button>
        </div>
      )}

      {/* Staff Account & Terminal Switch */}
      <div className="p-2.5 2xl:p-3 border-t border-black/5 dark:border-white/10 shrink-0">
        <div 
          onClick={onOpenPinSwitch}
          className="p-2 2xl:p-2.5 rounded-xl 2xl:rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer flex items-center justify-between"
          title="Click to Switch Brother (1-Click Switch)"
        >
          <div className="flex items-center gap-2 2xl:gap-2.5 min-w-0">
            <div 
              className="w-8 h-8 2xl:w-9 2xl:h-9 rounded-full flex items-center justify-center font-bold text-[11px] 2xl:text-xs text-white shadow-sm shrink-0"
              style={{ backgroundColor: currentStaff?.avatarColor || '#D92B1F' }}
            >
              {currentStaff ? currentStaff.name.slice(0, 2).toUpperCase() : 'HA'}
            </div>
            <div className="text-left">
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 line-clamp-1">
                {currentStaff?.name || 'Haseeb'}
              </div>
              <div className="text-[11px] capitalize text-neutral-500 dark:text-neutral-400 font-medium">
                Partner &bull; On Duty
              </div>
            </div>
          </div>
          <button 
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            aria-label="Switch Brother"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
