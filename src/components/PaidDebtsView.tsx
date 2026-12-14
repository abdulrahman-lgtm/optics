import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  Printer,
  Search,
  Wallet,
} from 'lucide-react';
import {
  downloadCSV,
  formatIQD,
  getTodayISO,
  shiftDateISO,
} from '../data/defaults';
import { PaidDebtEntry, SaleRecord } from '../types';
import { downloadReportPdf } from '../utils/pdfExport';

interface PaidDebtsViewProps {
  sales: SaleRecord[];
  onPrintPaidDebts: (
    items: PaidDebtEntry[],
    subtitle: string,
    dateLabel: string
  ) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

type DateFilterMode = 'exact' | 'range' | 'all';
type SettlementFilter = 'all_payments' | 'settled_only';

export const PaidDebtsView: React.FC<PaidDebtsViewProps> = ({
  sales,
  onPrintPaidDebts,
  onNotify,
}) => {
  const today = getTodayISO();
  const [dateMode, setDateMode] = useState<DateFilterMode>('exact');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [fromDate, setFromDate] = useState<string>(today);
  const [toDate, setToDate] = useState<string>(today);
  const [settlementFilter, setSettlementFilter] =
    useState<SettlementFilter>('all_payments');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // جمع كافة عمليات التسديد من الفواتير
  const allEntries: PaidDebtEntry[] = useMemo(() => {
    const list: PaidDebtEntry[] = [];
    sales.forEach((s) => {
      if (s.payments && s.payments.length > 0) {
        s.payments.forEach((p) => {
          list.push({
            paymentId: p.id,
            saleId: s.id,
            customerName: s.customerName,
            material: s.material,
            saleDate: s.saleDate,
            paymentDate: p.date || s.saleDate,
            paidAmount: Number(p.amount) || 0,
            invoiceTotal: Number(s.total) || 0,
            invoicePaidTotal: Number(s.paid) || 0,
            invoiceRemaining: Number(s.remaining) || 0,
            isFullySettled: (Number(s.remaining) || 0) === 0,
            note: p.note || '',
          });
        });
      } else if (s.hadDebt && (Number(s.remaining) || 0) === 0 && s.paid > 0) {
        list.push({
          paymentId: `settled-${s.id}`,
          saleId: s.id,
          customerName: s.customerName,
          material: s.material,
          saleDate: s.saleDate,
          paymentDate: s.saleDate,
          paidAmount: Number(s.paid) || 0,
          invoiceTotal: Number(s.total) || 0,
          invoicePaidTotal: Number(s.paid) || 0,
          invoiceRemaining: 0,
          isFullySettled: true,
          note: s.notes || 'تسديد مكتمل',
        });
      }
    });
    return list.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [sales]);

  // التواريخ التي سجلت فيها تسديدات
  const recordedDatesMap: Record<string, number> = useMemo(() => {
    const map: Record<string, number> = {};
    allEntries.forEach((item) => {
      map[item.paymentDate] = (map[item.paymentDate] || 0) + 1;
    });
    return map;
  }, [allEntries]);

  const recordedDates = useMemo(
    () => Object.keys(recordedDatesMap).sort((a, b) => b.localeCompare(a)),
    [recordedDatesMap]
  );

  // تصفية السجلات حسب التاريخ والبحث وحالة السداد
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (dateMode === 'exact' && item.paymentDate !== selectedDate) {
        return false;
      }
      if (dateMode === 'range') {
        if (fromDate && item.paymentDate < fromDate) return false;
        if (toDate && item.paymentDate > toDate) return false;
      }
      if (settlementFilter === 'settled_only' && !item.isFullySettled) {
        return false;
      }
      if (q) {
        return (
          item.customerName.toLowerCase().includes(q) ||
          item.material.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [
    allEntries,
    dateMode,
    selectedDate,
    fromDate,
    toDate,
    settlementFilter,
    searchQuery,
  ]);

  const summary = useMemo(() => {
    const settledSaleIds = new Set<string>();
    let paidAmount = 0;
    filteredEntries.forEach((item) => {
      paidAmount += item.paidAmount;
      if (item.isFullySettled) settledSaleIds.add(item.saleId);
    });
    return {
      paidAmount,
      count: filteredEntries.length,
      settledCount: settledSaleIds.size,
    };
  }, [filteredEntries]);

  const reportScopeMeta = useMemo(() => {
    const statusLabel =
      settlementFilter === 'settled_only'
        ? 'الفواتير المسددة بالكامل فقط'
        : 'كافة تسديدات الديون (الجزئية والمكتملة)';
    if (dateMode === 'exact') {
      return {
        subtitle: `بتاريخ ${selectedDate} · ${statusLabel}`,
        dateLabel: selectedDate,
      };
    }
    if (dateMode === 'range') {
      return {
        subtitle: `من ${fromDate || 'البداية'} إلى ${toDate || 'اليوم'} · ${statusLabel}`,
        dateLabel: `${fromDate || 'start'}_to_${toDate || today}`,
      };
    }
    return {
      subtitle: `جميع التواريخ · ${statusLabel}`,
      dateLabel: today,
    };
  }, [dateMode, selectedDate, fromDate, toDate, settlementFilter, today]);

  const handleDownloadPdf = async () => {
    if (filteredEntries.length === 0) {
      onNotify('لا توجد تسديدات في العرض الحالي لتصديرها إلى PDF.', 'error');
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadReportPdf({
        type: 'paid_debts',
        title: 'تقرير الديون المسددة',
        subtitle: reportScopeMeta.subtitle,
        dateLabel: reportScopeMeta.dateLabel,
        sales: [],
        totals: { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 },
        paidDebtsItems: filteredEntries,
        paidDebtsTotals: {
          paidAmount: summary.paidAmount,
          invoiceTotal: 0,
          invoiceRemaining: 0,
          settledCount: summary.settledCount,
        },
      });
      onNotify('تم تحميل تقرير الديون المسددة بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportCSV = () => {
    if (filteredEntries.length === 0) {
      onNotify('لا توجد تسديدات في العرض الحالي لتصديرها.', 'error');
      return;
    }
    const headers = [
      'ت',
      'اسم الزبون',
      'المادة',
      'تاريخ البيع',
      'تاريخ التسديد',
      'المبلغ المسدد (د.ع)',
      'إجمالي الفاتورة (د.ع)',
      'الحالة / المتبقي',
      'ملاحظات التسديد',
    ];
    const rows: (string | number)[][] = filteredEntries.map((item, idx) => [
      idx + 1,
      item.customerName,
      item.material,
      item.saleDate,
      item.paymentDate,
      item.paidAmount,
      item.invoiceTotal,
      item.isFullySettled
        ? 'مسدد بالكامل'
        : `متبقي ${formatIQD(item.invoiceRemaining)}`,
      item.note || '',
    ]);
    rows.push([
      '',
      'المجموع الكلي',
      '',
      '',
      '',
      summary.paidAmount,
      '',
      `المسددة بالكامل: ${summary.settledCount}`,
      '',
    ]);
    downloadCSV(
      `عوينات_النهرين_الديون_المسددة_${reportScopeMeta.dateLabel}.csv`,
      headers,
      rows
    );
    onNotify('تم تصدير تقرير الديون المسددة إلى ملف CSV بنجاح.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* شريط تحديد التاريخ ونطاق العرض */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-[#0f2942] flex items-center gap-2 ml-1 whitespace-nowrap">
              <Calendar className="w-4 h-4 text-[#0f766e]" />
              نطاق التاريخ:
            </span>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'exact', label: 'تاريخ محدد' },
                  { id: 'range', label: 'فترة (من - إلى)' },
                  { id: 'all', label: 'جميع التواريخ' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDateMode(m.id)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    dateMode === m.id
                      ? 'bg-white text-[#0f2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {dateMode === 'exact' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDateISO(selectedDate, -1))}
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابق</span>
              </button>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-sm font-bold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />

              <button
                type="button"
                onClick={() => setSelectedDate(getTodayISO())}
                className="px-3.5 py-2 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                اليوم
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(shiftDateISO(selectedDate, 1))}
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          )}

          {dateMode === 'range' && (
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <label className="text-xs font-bold text-slate-600">من:</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-sm font-bold text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
              <label className="text-xs font-bold text-slate-600">إلى:</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-sm font-bold text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الزبون، المادة، أو الملاحظة..."
                className="w-full pr-9 pl-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>

            <select
              value={settlementFilter}
              onChange={(e) =>
                setSettlementFilter(e.target.value as SettlementFilter)
              }
              className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm font-bold text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            >
              <option value="all_payments">
                جميع تسديدات الديون (الجزئية والمكتملة)
              </option>
              <option value="settled_only">الفواتير المسددة بالكامل فقط</option>
            </select>

            {recordedDates.length > 0 && (
              <select
                value={
                  dateMode === 'exact' && recordedDates.includes(selectedDate)
                    ? selectedDate
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) {
                    setDateMode('exact');
                    setSelectedDate(e.target.value);
                  }
                }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm font-semibold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              >
                <option value="">
                  -- التواريخ المسجل بها تسديد ({recordedDates.length}) --
                </option>
                {recordedDates.map((d) => (
                  <option key={d} value={d}>
                    {d} ({recordedDatesMap[d]} تسديد)
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'جاري التحميل...' : 'تحميل PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onPrintPaidDebts(
                  filteredEntries,
                  reportScopeMeta.subtitle,
                  reportScopeMeta.dateLabel
                )
              }
              className="inline-flex items-center gap-2 bg-[#0f2942] hover:bg-[#091b2d] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-teal-300" />
              <span>سحب / طباعة التقرير</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 bg-[#0f766e] hover:bg-[#115e59] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير (CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 بطاقات إحصائية */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-emerald-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-emerald-700">
              إجمالي المبالغ المسددة
            </p>
            <h3 className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {formatIQD(summary.paidAmount)}
            </h3>
            <p className="text-[11px] text-emerald-600/80 mt-1">
              {dateMode === 'exact'
                ? `بتاريخ ${selectedDate}`
                : dateMode === 'range'
                ? 'خلال الفترة المحددة'
                : 'كامل سجل التسديدات'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">
              عدد عمليات التسديد
            </p>
            <h3 className="text-2xl font-extrabold text-[#0f2942] mt-1 tabular-nums">
              {summary.count}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              الدفعات المسجلة ضمن النطاق
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#0f2942] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-teal-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#0f766e]">
              فواتير مسددة بالكامل
            </p>
            <h3 className="text-2xl font-extrabold text-[#0f766e] mt-1 tabular-nums">
              {summary.settledCount}
            </h3>
            <p className="text-[11px] text-teal-600/80 mt-1">
              أصبح المتبقي عليها صفر د.ع
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-[#0f766e] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* جدول الديون المسددة */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-slate-700 text-sm sm:text-base">
              لا توجد تسديدات مسجلة ضمن التاريخ المحدد
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              اختر تاريخاً آخر من القائمة المنسدلة للتواريخ المسجل بها تسديد، أو
              انتقل إلى «جميع التواريخ».
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                  <th className="py-3 px-3 text-center w-12">ت</th>
                  <th className="py-3 px-3 whitespace-nowrap">اسم الزبون</th>
                  <th className="py-3 px-3 whitespace-nowrap">المادة</th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ البيع</th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ التسديد</th>
                  <th className="py-3 px-3 whitespace-nowrap text-emerald-700">
                    المبلغ المسدد
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">إجمالي الفاتورة</th>
                  <th className="py-3 px-3 whitespace-nowrap">
                    الحالة / المتبقي
                  </th>
                  <th className="py-3 px-3 min-w-[160px]">ملاحظات التسديد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm tabular-nums">
                {filteredEntries.map((item, idx) => (
                  <tr
                    key={item.paymentId}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-3 text-center font-bold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-bold text-[#0f2942] whitespace-nowrap">
                      {item.customerName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-slate-700">
                      {item.material}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500">
                      {item.saleDate}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs font-bold text-[#0f2942]">
                      {item.paymentDate}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-extrabold text-emerald-700">
                      {formatIQD(item.paidAmount)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-semibold text-slate-700">
                      {formatIQD(item.invoiceTotal)}
                    </td>
                    <td
                      className={`py-3 px-3 whitespace-nowrap text-xs font-extrabold ${
                        item.isFullySettled
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {item.isFullySettled
                        ? 'مسدد بالكامل'
                        : `متبقي ${formatIQD(item.invoiceRemaining)}`}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {item.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-emerald-50/70 border-t-2 border-emerald-200 font-extrabold text-xs sm:text-sm tabular-nums">
                <tr>
                  <td colSpan={5} className="py-3.5 px-3 text-[#0f2942]">
                    المجموع الكلي ({filteredEntries.length} عملية تسديد)
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-emerald-700">
                    {formatIQD(summary.paidAmount)}
                  </td>
                  <td colSpan={3} className="py-3.5 px-3 text-xs text-[#0f766e]">
                    فواتير مسددة بالكامل: {summary.settledCount}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
