import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { DailySalesView } from './components/DailySalesView';
import { DebtsView } from './components/DebtsView';
import { ExternalExamsView } from './components/ExternalExamsView';
import { MaterialsView } from './components/MaterialsView';
import { BackupModal, ConfirmModal, PaymentModal } from './components/Modals';
import { PaidDebtsView } from './components/PaidDebtsView';
import { PrintPreviewModal, PrintReport } from './components/PrintReport';
import { Sidebar } from './components/Sidebar';
import {
  createInitialDemoSales,
  DEFAULT_EXTERNAL_EXAM_FEE,
  DEFAULT_MATERIALS,
  formatIQD,
  getTodayISO,
  inferCategoryFromName,
  STORAGE_EXTERNAL_EXAMS_KEY,
  STORAGE_MATERIALS_KEY,
  STORAGE_SALES_KEY,
} from './data/defaults';
import {
  ActiveTab,
  DebtFilterMode,
  ExternalExamRecord,
  MaterialItem,
  PaidDebtEntry,
  PrintReportPayload,
  SaleRecord,
  ToastMessage,
} from './types';

function loadInitialMaterials(): MaterialItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_MATERIALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((m) => ({
          id: String(m.id || `mat-${Date.now()}`),
          name: String(m.name || ''),
          category: m.category || inferCategoryFromName(String(m.name || '')),
          wholesale: Number(m.wholesale) || 0,
          selling: Number(m.selling) || 0,
        }));
      }
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_MATERIALS;
}

function loadInitialSales(): SaleRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_SALES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // fallback to demo
  }
  return createInitialDemoSales(getTodayISO());
}

function loadInitialExternalExams(): ExternalExamRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_EXTERNAL_EXAMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => ({
          id: String(item.id || `ext-${Date.now()}`),
          patientName: String(item.patientName || ''),
          fee: Number(item.fee ?? DEFAULT_EXTERNAL_EXAM_FEE) || 0,
          examDate: String(item.examDate || getTodayISO()),
          notes: String(item.notes || ''),
        }));
      }
    }
  } catch {
    // fallback to empty list
  }
  return [];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('daily');
  const [materials, setMaterials] = useState<MaterialItem[]>(loadInitialMaterials);
  const [sales, setSales] = useState<SaleRecord[]>(loadInitialSales);
  const [externalExams, setExternalExams] = useState<ExternalExamRecord[]>(
    loadInitialExternalExams
  );
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO);
  const [externalExamDate, setExternalExamDate] = useState<string>(getTodayISO);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [paymentSale, setPaymentSale] = useState<SaleRecord | null>(null);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const [printReport, setPrintReport] = useState<PrintReportPayload | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MATERIALS_KEY, JSON.stringify(materials));
    } catch {
      notify('حدث خطأ أثناء حفظ المواد في الذاكرة المحلية.', 'error');
    }
  }, [materials]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SALES_KEY, JSON.stringify(sales));
    } catch {
      notify('حدث خطأ أثناء حفظ المبيعات في الذاكرة المحلية.', 'error');
    }
  }, [sales]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_EXTERNAL_EXAMS_KEY,
        JSON.stringify(externalExams)
      );
    } catch {
      notify('حدث خطأ أثناء حفظ الفحوصات الخارجية في الذاكرة المحلية.', 'error');
    }
  }, [externalExams]);

  // إجراءات المبيعات اليومية
  const handleAddSale = (
    payload: Omit<SaleRecord, 'id' | 'payments' | 'hadDebt'>
  ) => {
    const newSale: SaleRecord = {
      ...payload,
      id: `sale-${Date.now()}`,
      hadDebt: payload.remaining > 0,
      payments: [],
    };
    setSales((prev) => [...prev, newSale]);
    notify('تمت إضافة الفاتورة إلى قائمة اليوم بنجاح.', 'success');
  };

  const handleUpdateSale = (
    id: string,
    payload: Omit<SaleRecord, 'id' | 'payments' | 'hadDebt'>
  ) => {
    setSales((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              ...payload,
              hadDebt: s.hadDebt || payload.remaining > 0,
            }
          : s
      )
    );
    notify('تم تحديث قيد الزبون بنجاح.', 'success');
  };

  const handleDeleteSale = (sale: SaleRecord) => {
    setConfirmState({
      message: `هل أنت متأكد من حذف فاتورة الزبون «${sale.customerName}» (${sale.material})؟`,
      onConfirm: () => {
        setSales((prev) => prev.filter((s) => s.id !== sale.id));
        setConfirmState(null);
        notify('تم حذف الفاتورة من القائمة.', 'info');
      },
    });
  };

  // تسديد دفعة دين / تسديد سريع
  const handleConfirmPayment = (
    saleId: string,
    amount: number,
    date: string,
    note: string
  ) => {
    const target = sales.find((s) => s.id === saleId);
    setSales((prev) =>
      prev.map((s) => {
        if (s.id !== saleId) return s;
        const newPaid = (Number(s.paid) || 0) + amount;
        const newRemaining = Math.max(0, (Number(s.total) || 0) - newPaid);
        return {
          ...s,
          paid: newPaid,
          remaining: newRemaining,
          hadDebt: true,
          payments: [
            ...(s.payments || []),
            {
              id: `pay-${Date.now()}`,
              amount,
              date,
              note,
            },
          ],
        };
      })
    );
    if (target) {
      notify(
        `تم تسديد ${formatIQD(amount)} من حساب «${target.customerName}» بنجاح.`,
        'success'
      );
    }
  };

  // إجراءات المواد والأسعار
  const handleAddMaterial = (mat: Omit<MaterialItem, 'id'>) => {
    setMaterials((prev) => [
      ...prev,
      {
        ...mat,
        id: `mat-${Date.now()}`,
      },
    ]);
    notify('تمت إضافة المادة الجديدة بنجاح.', 'success');
  };

  const handleUpdateMaterial = (id: string, mat: Omit<MaterialItem, 'id'>) => {
    setMaterials((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...mat } : m))
    );
    notify('تم تحديث بيانات المادة بنجاح.', 'success');
  };

  const handleDeleteMaterial = (mat: MaterialItem) => {
    setConfirmState({
      message: `هل أنت متأكد من حذف المادة «${mat.name}» من قائمة المواد؟`,
      onConfirm: () => {
        setMaterials((prev) => prev.filter((m) => m.id !== mat.id));
        setConfirmState(null);
        notify('تم حذف المادة بنجاح.', 'info');
      },
    });
  };

  // إجراءات الفحص الخارجي
  const handleAddExternalExam = (payload: Omit<ExternalExamRecord, 'id'>) => {
    const newExam: ExternalExamRecord = {
      ...payload,
      id: `ext-${Date.now()}`,
    };
    setExternalExams((prev) => [...prev, newExam]);
    notify('تم تسجيل المريض في قائمة الفحص الخارجي بنجاح.', 'success');
  };

  const handleUpdateExternalExam = (
    id: string,
    payload: Omit<ExternalExamRecord, 'id'>
  ) => {
    setExternalExams((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...payload } : item))
    );
    notify('تم تحديث بيانات المريض بنجاح.', 'success');
  };

  const handleDeleteExternalExam = (exam: ExternalExamRecord) => {
    setConfirmState({
      message: `هل أنت متأكد من حذف المريض «${exam.patientName}» من قائمة الفحص الخارجي؟`,
      onConfirm: () => {
        setExternalExams((prev) => prev.filter((item) => item.id !== exam.id));
        setConfirmState(null);
        notify('تم حذف القيد من قائمة الفحص الخارجي.', 'info');
      },
    });
  };

  // تقارير الطباعة الرسمية
  const handlePrintDaily = (daySales: SaleRecord[]) => {
    if (daySales.length === 0) {
      notify('لا توجد مبيعات في هذا اليوم لطباعة التقرير.', 'error');
      return;
    }
    const totals = daySales.reduce(
      (acc, s) => {
        acc.frame += Number(s.framePrice) || 0;
        acc.lens += Number(s.lensPrice) || 0;
        acc.total += Number(s.total) || 0;
        acc.paid += Number(s.paid) || 0;
        acc.remaining += Number(s.remaining) || 0;
        return acc;
      },
      { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 }
    );
    flushSync(() => {
      setPrintReport({
        type: 'daily',
        title: `تقرير مبيعات يوم ${selectedDate}`,
        subtitle: 'كشف المبيعات اليومية التفصيلي والمجاميع النهائية',
        dateLabel: selectedDate,
        sales: daySales,
        totals,
      });
    });
    try {
      window.print();
    } catch {
      // Preview modal remains open with print & HTML download options
    }
  };

  const handlePrintDebts = (
    filteredSales: SaleRecord[],
    filterMode: DebtFilterMode
  ) => {
    if (filteredSales.length === 0) {
      notify('لا توجد ديون في العرض الحالي لطباعة التقرير.', 'error');
      return;
    }
    const totals = filteredSales.reduce(
      (acc, s) => {
        acc.frame += Number(s.framePrice) || 0;
        acc.lens += Number(s.lensPrice) || 0;
        acc.total += Number(s.total) || 0;
        acc.paid += Number(s.paid) || 0;
        acc.remaining += Number(s.remaining) || 0;
        return acc;
      },
      { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 }
    );
    const filterLabel =
      filterMode === 'unpaid'
        ? 'الزبائن الذين بذمتهم دين حالياً'
        : 'جميع الفواتير التي تضمنت ديناً (شاملة المسددة)';
    flushSync(() => {
      setPrintReport({
        type: 'debts',
        title: 'تقرير الديون والتسديدات',
        subtitle: `نطاق التقرير: ${filterLabel}`,
        dateLabel: getTodayISO(),
        sales: filteredSales,
        totals,
      });
    });
    try {
      window.print();
    } catch {
      // Preview modal remains open with print & HTML download options
    }
  };

  const handlePrintMaterials = (filteredMaterials: MaterialItem[]) => {
    if (filteredMaterials.length === 0) {
      notify('لا توجد مواد في العرض الحالي لطباعة التقرير.', 'error');
      return;
    }
    const materialsTotals = filteredMaterials.reduce(
      (acc, m) => {
        const w = Number(m.wholesale) || 0;
        const s = Number(m.selling) || 0;
        acc.wholesale += w;
        acc.selling += s;
        acc.profit += s - w;
        return acc;
      },
      { wholesale: 0, selling: 0, profit: 0 }
    );
    flushSync(() => {
      setPrintReport({
        type: 'materials',
        title: 'تقرير قائمة المواد والأسعار',
        subtitle: 'كشف المواد وأسعار الجملة والبيع وهامش الربح المتوقع',
        dateLabel: getTodayISO(),
        sales: [],
        totals: { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 },
        materials: filteredMaterials,
        materialsTotals,
      });
    });
    try {
      window.print();
    } catch {
      // Preview modal remains open with print, PDF & HTML download options
    }
  };

  const handlePrintPaidDebts = (
    items: PaidDebtEntry[],
    subtitle: string,
    dateLabel: string
  ) => {
    if (items.length === 0) {
      notify('لا توجد تسديدات في العرض الحالي لطباعة التقرير.', 'error');
      return;
    }
    const settledIds = new Set<string>();
    let paidAmount = 0;
    items.forEach((item) => {
      paidAmount += item.paidAmount;
      if (item.isFullySettled) settledIds.add(item.saleId);
    });
    flushSync(() => {
      setPrintReport({
        type: 'paid_debts',
        title: 'تقرير الديون المسددة',
        subtitle,
        dateLabel,
        sales: [],
        totals: { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 },
        paidDebtsItems: items,
        paidDebtsTotals: {
          paidAmount,
          invoiceTotal: 0,
          invoiceRemaining: 0,
          settledCount: settledIds.size,
        },
      });
    });
    try {
      window.print();
    } catch {
      // Preview modal remains open with print, PDF & HTML download options
    }
  };

  const handlePrintExternalExams = (
    dayExams: ExternalExamRecord[],
    dateLabel: string
  ) => {
    if (dayExams.length === 0) {
      notify('لا توجد فحوصات خارجية في هذا اليوم لطباعة التقرير.', 'error');
      return;
    }
    const totalFee = dayExams.reduce(
      (sum, item) => sum + (Number(item.fee) || 0),
      0
    );
    flushSync(() => {
      setPrintReport({
        type: 'external_exams',
        title: `تقرير الفحص الخارجي ليوم ${dateLabel}`,
        subtitle: 'كشف أسماء مرضى الفحص الخارجي والمجموع اليومي',
        dateLabel,
        sales: [],
        totals: { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 },
        externalExams: dayExams,
        externalExamsTotals: {
          count: dayExams.length,
          totalFee,
        },
      });
    });
    try {
      window.print();
    } catch {
      // Preview modal remains open with print, PDF & HTML download options
    }
  };

  // النسخ الاحتياطي والاستعادة (JSON)
  const handleExportJSON = () => {
    const payload = {
      app: 'عوينات النهرين - نظام المبيعات',
      exportedAt: new Date().toISOString(),
      materials,
      sales,
      externalExams,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `نسخة_احتياطية_عوينات_النهرين_${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('تم تحميل النسخة الاحتياطية (JSON) بنجاح.', 'success');
  };

  const handleImportJSON = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || ''));
        if (!Array.isArray(parsed.sales) || !Array.isArray(parsed.materials)) {
          throw new Error('Invalid JSON structure');
        }
        const normalizedMaterials: MaterialItem[] = parsed.materials.map(
          (m: Partial<MaterialItem>) => ({
            id: String(m.id || `mat-${Date.now()}`),
            name: String(m.name || ''),
            category:
              m.category || inferCategoryFromName(String(m.name || '')),
            wholesale: Number(m.wholesale) || 0,
            selling: Number(m.selling) || 0,
          })
        );
        setMaterials(normalizedMaterials);
        setSales(parsed.sales);
        if (Array.isArray(parsed.externalExams)) {
          setExternalExams(
            parsed.externalExams.map((item: Partial<ExternalExamRecord>) => ({
              id: String(item.id || `ext-${Date.now()}`),
              patientName: String(item.patientName || ''),
              fee: Number(item.fee ?? DEFAULT_EXTERNAL_EXAM_FEE) || 0,
              examDate: String(item.examDate || getTodayISO()),
              notes: String(item.notes || ''),
            }))
          );
        }
        setIsBackupOpen(false);
        notify('تمت استعادة النسخة الاحتياطية بنجاح.', 'success');
      } catch {
        notify('ملف النسخة الاحتياطية غير صالح أو تالف.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const unpaidDebtsCount = sales.filter((s) => s.remaining > 0).length;

  const pageMeta: Record<ActiveTab, { title: string; subtitle: string }> = {
    daily: {
      title: 'المبيعات اليومية',
      subtitle: 'تسجيل فواتير الزبائن اليومية ومتابعة الواصل والمتبقي',
    },
    materials: {
      title: 'إدارة المواد والأسعار',
      subtitle: 'تنظيم تصنيفات المواد وأسعار الجملة والبيع وهامش الربح',
    },
    debts: {
      title: 'الديون والتسديدات',
      subtitle: 'متابعة ذمم الزبائن وسجل دفعات التسديد اللاحقة',
    },
    paid_debts: {
      title: 'الديون المسددة',
      subtitle: 'استعراض التسديدات المستلمة بتاريخ محدد وسحب التقارير بصيغة PDF',
    },
    external_exams: {
      title: 'الفحص الخارجي',
      subtitle:
        'تسجيل أسماء مرضى الفحص الخارجي (5,000 د.ع) والقائمة اليومية وسحب التقارير',
    },
  };

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      {/* القائمة الجانبية اليمنى الثابتة (270px) ودرج الموبايل */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        unpaidDebtsCount={unpaidDebtsCount}
        onOpenBackup={() => setIsBackupOpen(true)}
        isDrawerOpen={isDrawerOpen}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onCloseDrawer={() => setIsDrawerOpen(false)}
      />

      {/* حاوية المحتوى الرئيسية مع هامش أيمن 270px على الشاشات الكبيرة */}
      <div className="no-print lg:pr-[270px] min-h-screen flex flex-col">
        {/* رأس الصفحة */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0f2942]">
                {pageMeta[activeTab].title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {pageMeta[activeTab].subtitle}
              </p>
            </div>
            <div className="text-xs text-slate-500 tabular-nums">
              عوينات النهرين · {getTodayISO()}
            </div>
          </div>
        </div>

        {/* المحتوى */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'daily' && (
            <DailySalesView
              sales={sales}
              materials={materials}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onAddSale={handleAddSale}
              onUpdateSale={handleUpdateSale}
              onDeleteSale={handleDeleteSale}
              onQuickPay={(sale) => setPaymentSale(sale)}
              onPrintDaily={handlePrintDaily}
              onNotify={notify}
            />
          )}

          {activeTab === 'materials' && (
            <MaterialsView
              materials={materials}
              onAddMaterial={handleAddMaterial}
              onUpdateMaterial={handleUpdateMaterial}
              onDeleteMaterial={handleDeleteMaterial}
              onPrintMaterials={handlePrintMaterials}
              onNotify={notify}
            />
          )}

          {activeTab === 'debts' && (
            <DebtsView
              sales={sales}
              onOpenPayment={(sale) => setPaymentSale(sale)}
              onPrintDebts={handlePrintDebts}
              onNotify={notify}
            />
          )}

          {activeTab === 'paid_debts' && (
            <PaidDebtsView
              sales={sales}
              onPrintPaidDebts={handlePrintPaidDebts}
              onNotify={notify}
            />
          )}

          {activeTab === 'external_exams' && (
            <ExternalExamsView
              exams={externalExams}
              selectedDate={externalExamDate}
              onSelectDate={setExternalExamDate}
              onAddExam={handleAddExternalExam}
              onUpdateExam={handleUpdateExternalExam}
              onDeleteExam={handleDeleteExternalExam}
              onPrintExternalExams={handlePrintExternalExams}
              onNotify={notify}
            />
          )}
        </main>

        {/* التذييل */}
        <footer className="bg-white border-t border-slate-200 py-3.5 px-6 text-center text-xs text-slate-500">
          نظام مبيعات <strong className="text-[#0f2942]">عوينات النهرين</strong>{' '}
          &copy; {new Date().getFullYear()} — جميع البيانات محفوظة تلقائياً على
          جهازك
        </footer>
      </div>

      {/* منطقة الطباعة الرسمية (تظهر فقط عند الطباعة) */}
      <PrintReport report={printReport} />

      {/* نافذة معاينة التقرير قبل الطباعة */}
      <PrintPreviewModal
        report={printReport}
        onClose={() => setPrintReport(null)}
        onNotify={notify}
      />

      {/* النوافذ المنبثقة */}
      <PaymentModal
        sale={paymentSale}
        onClose={() => setPaymentSale(null)}
        onConfirmPayment={handleConfirmPayment}
        onNotify={notify}
      />

      <BackupModal
        isOpen={isBackupOpen}
        onClose={() => setIsBackupOpen(false)}
        onExportJSON={handleExportJSON}
        onImportJSON={handleImportJSON}
      />

      <ConfirmModal
        message={confirmState?.message || null}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm()}
      />

      {/* إشعارات النظام (Toast) */}
      <div className="no-print fixed bottom-5 left-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => {
          const styleMap = {
            success: 'bg-emerald-700 text-white',
            error: 'bg-rose-600 text-white',
            info: 'bg-[#0f2942] text-white',
          };
          const Icon =
            t.type === 'success'
              ? CheckCircle2
              : t.type === 'error'
              ? AlertCircle
              : Info;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-bold ${styleMap[t.type]}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
