import React from 'react';
import {
  Boxes,
  CheckCircle2,
  Database,
  Eye,
  FileSpreadsheet,
  Glasses,
  Menu,
  ReceiptText,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  unpaidDebtsCount: number;
  onOpenBackup: () => void;
  isDrawerOpen: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  unpaidDebtsCount,
  onOpenBackup,
  isDrawerOpen,
  onOpenDrawer,
  onCloseDrawer,
}) => {
  const navItems: {
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: 'daily',
      label: 'المبيعات اليومية',
      icon: <ReceiptText className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'materials',
      label: 'إدارة المواد والأسعار',
      icon: <Boxes className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'debts',
      label: 'الديون والتسديدات',
      icon: <FileSpreadsheet className="w-5 h-5 shrink-0" />,
      count: unpaidDebtsCount > 0 ? unpaidDebtsCount : undefined,
    },
    {
      id: 'paid_debts',
      label: 'الديون المسددة',
      icon: <CheckCircle2 className="w-5 h-5 shrink-0" />,
    },
    {
      id: 'external_exams',
      label: 'الفحص الخارجي',
      icon: <Eye className="w-5 h-5 shrink-0" />,
    },
  ];

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    onCloseDrawer();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0f2942] text-white">
      {/* رأس القائمة الجانبية */}
      <div className="px-5 py-6 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center shrink-0">
            <Glasses className="w-5 h-5 text-teal-300" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight text-white whitespace-nowrap">
              عوينات النهرين
            </h1>
            <p className="text-xs text-slate-300 mt-0.5 whitespace-nowrap">
              إدارة المبيعات والحسابات
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseDrawer}
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* روابط التنقل الرئيسية */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="التنقل الرئيسي">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#0f766e] text-white shadow-sm'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span
                  className={`text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-rose-500/20 text-rose-200'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* أسفل القائمة: النسخ الاحتياطي والاستعادة */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <button
          type="button"
          onClick={() => {
            onCloseDrawer();
            onOpenBackup();
          }}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <Database className="w-4 h-4 text-teal-300 shrink-0" />
          <span>النسخ الاحتياطي والاستعادة</span>
        </button>
        <p className="text-[11px] text-slate-400 text-center">
          الحفظ التلقائي مفعل محلياً
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* شريط علوي للهواتف والأجهزة اللوحية فقط (≤ 15% من ارتفاع الشاشة) */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-[#0f2942] text-white border-b border-white/10 px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenDrawer}
            className="p-2 -mr-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
            aria-label="فتح القائمة الجانبية"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Glasses className="w-5 h-5 text-teal-300 shrink-0" />
            <span className="text-base font-extrabold whitespace-nowrap truncate">
              عوينات النهرين
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenBackup}
          className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
        >
          <Database className="w-4 h-4 text-teal-300" />
          <span>نسخ احتياطي</span>
        </button>
      </header>

      {/* القائمة الجانبية الثابتة على الشاشات الكبيرة بعرض 270px بالجهة اليمنى */}
      <aside className="no-print hidden lg:block fixed top-0 right-0 bottom-0 w-[270px] z-30 border-l border-slate-200 shadow-sm">
        {sidebarContent}
      </aside>

      {/* درج منزلق من اليمين على الهواتف والأجهزة اللوحية */}
      {isDrawerOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex justify-start">
          {/* خلفية معتمة */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px] transition-opacity"
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
          {/* لوحة الدرج المنزلقة من اليمين في RTL */}
          <aside className="relative w-[270px] max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
