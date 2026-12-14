import React, { useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  Printer,
  Search,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { downloadCSV, formatIQD, getTodayISO } from '../data/defaults';
import { DebtFilterMode, SaleRecord } from '../types';
import { downloadReportPdf } from '../utils/pdfExport';

interface DebtsViewProps {
  sales: SaleRecord[];
  onOpenPayment: (sale: SaleRecord) => void;
  onPrintDebts: (filteredSales: SaleRecord[], filterMode: DebtFilterMode) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const DebtsView: React.FC<DebtsViewProps> = ({
  sales,
  onOpenPayment,
  onPrintDebts,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<DebtFilterMode>('unpaid');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const unpaidSales = sales.filter((s) => s.remaining > 0);
  const totalRemainingAll = unpaidSales.reduce(
    (acc, s) => acc + (Number(s.remaining) || 0),
    0
  );
  const totalInstallmentsPaid = sales.reduce((acc, s) => {
    const paySum = (s.payments || []).reduce(
      (pAcc, p) => pAcc + (Number(p.amount) || 0),
      0
    );
    return acc + paySum;
  }, 0);

  const filtered = sales
    .filter((s) => {
      const isDebtRecord =
        filterMode === 'unpaid'
          ? s.remaining > 0
          : s.remaining > 0 || s.hadDebt || (s.payments && s.payments.length > 0);
      if (!isDebtRecord) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        s.customerName.toLowerCase().includes(q) ||
        s.material.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  const totals = filtered.reduce(
    (acc, s) => {
      acc.total += Number(s.total) || 0;
      acc.paid += Number(s.paid) || 0;
      acc.remaining += Number(s.remaining) || 0;
      return acc;
    },
    { total: 0, paid: 0, remaining: 0 }
  );

  const handleExportDebtsCSV = () => {
    if (filtered.length === 0) {
      onNotify('لا توجد بيانات ديون لتصديرها.', 'error');
      return;
    }
    const headers = [
      'ت',
      'اسم الزبون',
      'المادة',
      'تاريخ البيع',
      'المجموع الكلي (د.ع)',
      'الواصل الكلي (د.ع)',
      'الباقي (د.ع)',
      'سجل وتواريخ التسديدات',
    ];
    const rows: (string | number)[][] = filtered.map((s, idx) => {
      const payLog = (s.payments || [])
        .map(
          (p) =>
            `${p.amount} د.ع بتاريخ ${p.date}${p.note ? ' (' + p.note + ')' : ''}`
        )
        .join(' | ');
      return [
        idx + 1,
        s.customerName,
        s.material,
        s.saleDate,
        s.total,
        s.paid,
        s.remaining,
        payLog || 'لا توجد تسديدات لاحقة',
      ];
    });
    rows.push([
      '',
      'المجموع الكلي',
      '',
      '',
      totals.total,
      totals.paid,
      totals.remaining,
      '',
    ]);
    downloadCSV(`عوينات_النهرين_الديون_${getTodayISO()}.csv`, headers, rows);
    onNotify('تم تصدير تقرير الديون إلى ملف Excel (CSV) بنجاح.', 'success');
  };

  const handleDownloadDebtsPdf = async () => {
    if (filtered.length === 0) {
      onNotify('لا توجد بيانات ديون لتصديرها إلى PDF.', 'error');
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const filterLabel =
        filterMode === 'unpaid'
          ? 'الزبائن الذين بذمتهم دين حالياً'
          : 'جميع الفواتير التي تضمنت ديناً (شاملة المسددة)';
      await downloadReportPdf({
        type: 'debts',
        title: 'تقرير الديون والتسديدات',
        subtitle: `نطاق التقرير: ${filterLabel}`,
        dateLabel: getTodayISO(),
        sales: filtered,
        totals: {
          frame: 0,
          lens: 0,
          total: totals.total,
          paid: totals.paid,
          remaining: totals.remaining,
        },
      });
      onNotify('تم تحميل تقرير الديون بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 3 بطاقات إحصائية للديون */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-rose-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-rose-700">
              إجمالي الديون المتبقية
            </p>
            <h3 className="text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">
              {formatIQD(totalRemainingAll)}
            </h3>
            <p className="text-[11px] text-rose-500/80 mt-1">
              بذمة الزبائن حالياً
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">
              عدد الزبائن الذين بذمتهم دين
            </p>
            <h3 className="text-2xl font-extrabold text-[#0f2942] mt-1 tabular-nums">
              {unpaidSales.length}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              فواتير غير مكتملة التسديد
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#0f2942] flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-emerald-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-emerald-700">
              إجمالي المبالغ المسددة من الديون
            </p>
            <h3 className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {formatIQD(totalInstallmentsPaid)}
            </h3>
            <p className="text-[11px] text-emerald-600/80 mt-1">
              مجموع دفعات التسديد اللاحقة
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* شريط البحث والتصفية وأزرار تقارير الديون */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الزبون أو المادة..."
              className="w-full pr-9 pl-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <select
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as DebtFilterMode)}
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm font-bold text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
          >
            <option value="unpaid">الزبائن الذين بذمتهم دين فقط</option>
            <option value="all">
              جميع الفواتير التي تضمنت ديناً (شاملة المسددة)
            </option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadDebtsPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            <span>{isExportingPdf ? 'جاري التحميل...' : 'تحميل PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => onPrintDebts(filtered, filterMode)}
            className="inline-flex items-center gap-2 bg-[#0f2942] hover:bg-[#091b2d] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-teal-300" />
            <span>طباعة تقرير الديون والتسديدات</span>
          </button>
          <button
            type="button"
            onClick={handleExportDebtsCSV}
            className="inline-flex items-center gap-2 bg-[#0f766e] hover:bg-[#115e59] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير الديون (CSV)</span>
          </button>
        </div>
      </div>

      {/* جدول الديون والتسديدات */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-slate-700 text-sm sm:text-base">
              لا توجد ديون مطابقة للعرض الحالي
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              جميع الحسابات مسددة بالكامل أو لا توجد نتائج مطابقة للبحث.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                  <th className="py-3 px-3 text-center">ت</th>
                  <th className="py-3 px-3 whitespace-nowrap">اسم الزبون</th>
                  <th className="py-3 px-3 whitespace-nowrap">المادة</th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ البيع</th>
                  <th className="py-3 px-3 whitespace-nowrap">المجموع الكلي</th>
                  <th className="py-3 px-3 whitespace-nowrap text-emerald-700">
                    الواصل الكلي
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap text-rose-700">
                    الباقي
                  </th>
                  <th className="py-3 px-3 min-w-[220px]">
                    سجل وتواريخ التسديدات السابقة
                  </th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">
                    الإجراء
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm tabular-nums">
                {filtered.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-3 text-center font-bold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-bold text-[#0f2942] whitespace-nowrap">
                      {s.customerName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-slate-700">
                      {s.material}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500">
                      {s.saleDate}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-bold text-[#0f2942]">
                      {formatIQD(s.total)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-extrabold text-emerald-700">
                      {formatIQD(s.paid)}
                    </td>
                    <td
                      className={`py-3 px-3 whitespace-nowrap font-extrabold ${
                        s.remaining > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatIQD(s.remaining)}
                    </td>
                    <td className="py-3 px-3">
                      {s.payments && s.payments.length > 0 ? (
                        <div className="space-y-1">
                          {s.payments.map((p) => (
                            <div
                              key={p.id}
                              className="text-xs text-slate-700 flex flex-wrap items-center gap-1.5"
                            >
                              <strong className="text-emerald-700">
                                {formatIQD(p.amount)}
                              </strong>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-600">{p.date}</span>
                              {p.note && (
                                <>
                                  <span className="text-slate-400">·</span>
                                  <span className="text-slate-500">
                                    {p.note}
                                  </span>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          لا توجد تسديدات لاحقة
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {s.remaining > 0 ? (
                        <button
                          type="button"
                          onClick={() => onOpenPayment(s)}
                          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Banknote className="w-3.5 h-3.5" />
                          <span>تسديد</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-bold whitespace-nowrap">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>مسدد بالكامل</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-rose-50/60 border-t-2 border-rose-200 font-extrabold text-xs sm:text-sm tabular-nums">
                <tr>
                  <td colSpan={4} className="py-3.5 px-3 text-[#0f2942]">
                    المجموع الكلي ({filtered.length} فاتورة)
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-[#0f2942]">
                    {formatIQD(totals.total)}
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-emerald-700">
                    {formatIQD(totals.paid)}
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-rose-600">
                    {formatIQD(totals.remaining)}
                  </td>
                  <td colSpan={2} className="py-3.5 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
