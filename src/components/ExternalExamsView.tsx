import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileDown,
  FileSpreadsheet,
  PlusCircle,
  Printer,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_EXTERNAL_EXAM_FEE,
  downloadCSV,
  formatIQD,
  getTodayISO,
  shiftDateISO,
} from '../data/defaults';
import { ExternalExamRecord } from '../types';
import { downloadReportPdf } from '../utils/pdfExport';

interface ExternalExamsViewProps {
  exams: ExternalExamRecord[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onAddExam: (payload: Omit<ExternalExamRecord, 'id'>) => void;
  onUpdateExam: (id: string, payload: Omit<ExternalExamRecord, 'id'>) => void;
  onDeleteExam: (exam: ExternalExamRecord) => void;
  onPrintExternalExams: (dayExams: ExternalExamRecord[], dateLabel: string) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const ExternalExamsView: React.FC<ExternalExamsViewProps> = ({
  exams,
  selectedDate,
  onSelectDate,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  onPrintExternalExams,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [patientName, setPatientName] = useState('');
  const [fee, setFee] = useState(String(DEFAULT_EXTERNAL_EXAM_FEE));
  const [examDate, setExamDate] = useState(selectedDate);
  const [notes, setNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  useEffect(() => {
    if (!editingId) {
      setExamDate(selectedDate);
    }
  }, [selectedDate, editingId]);

  const recordedDatesMap: Record<string, number> = useMemo(() => {
    const map: Record<string, number> = {};
    exams.forEach((item) => {
      map[item.examDate] = (map[item.examDate] || 0) + 1;
    });
    return map;
  }, [exams]);

  const recordedDates = useMemo(
    () => Object.keys(recordedDatesMap).sort((a, b) => b.localeCompare(a)),
    [recordedDatesMap]
  );

  const dayExams = useMemo(
    () => exams.filter((item) => item.examDate === selectedDate),
    [exams, selectedDate]
  );

  const filteredDayExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dayExams;
    return dayExams.filter(
      (item) =>
        item.patientName.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
    );
  }, [dayExams, searchQuery]);

  const daySummary = useMemo(() => {
    const totalFee = filteredDayExams.reduce(
      (sum, item) => sum + (Number(item.fee) || 0),
      0
    );
    return {
      count: filteredDayExams.length,
      totalFee,
    };
  }, [filteredDayExams]);

  const resetForm = () => {
    setEditingId(null);
    setPatientName('');
    setFee(String(DEFAULT_EXTERNAL_EXAM_FEE));
    setExamDate(selectedDate);
    setNotes('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = patientName.trim();
    if (!cleanName) {
      onNotify('يرجى إدخال اسم المريض أولاً.', 'error');
      return;
    }

    const numericFee = Math.max(0, Number(fee) || 0);
    const targetDate = examDate || selectedDate || getTodayISO();

    const payload: Omit<ExternalExamRecord, 'id'> = {
      patientName: cleanName,
      fee: numericFee,
      examDate: targetDate,
      notes: notes.trim(),
    };

    if (editingId) {
      onUpdateExam(editingId, payload);
    } else {
      onAddExam(payload);
    }

    if (targetDate !== selectedDate) {
      onSelectDate(targetDate);
    }
    resetForm();
  };

  const handleStartEdit = (exam: ExternalExamRecord) => {
    setEditingId(exam.id);
    setPatientName(exam.patientName);
    setFee(String(exam.fee));
    setExamDate(exam.examDate);
    setNotes(exam.notes || '');
  };

  const handleDownloadPdf = async () => {
    if (filteredDayExams.length === 0) {
      onNotify('لا توجد فحوصات خارجية في القائمة الحالية لتصديرها إلى PDF.', 'error');
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadReportPdf({
        type: 'external_exams',
        title: `تقرير الفحص الخارجي ليوم ${selectedDate}`,
        subtitle: 'كشف أسماء مرضى الفحص الخارجي والمجموع اليومي',
        dateLabel: selectedDate,
        sales: [],
        totals: { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 },
        externalExams: filteredDayExams,
        externalExamsTotals: {
          count: daySummary.count,
          totalFee: daySummary.totalFee,
        },
      });
      onNotify('تم تحميل تقرير الفحص الخارجي بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportCSV = () => {
    if (filteredDayExams.length === 0) {
      onNotify('لا توجد فحوصات خارجية في القائمة الحالية لتصديرها.', 'error');
      return;
    }
    const headers = ['ت', 'اسم المريض', 'سعر الفحص (د.ع)', 'تاريخ الفحص', 'الملاحظات'];
    const rows: (string | number)[][] = filteredDayExams.map((item, idx) => [
      idx + 1,
      item.patientName,
      item.fee,
      item.examDate,
      item.notes || '',
    ]);
    rows.push([
      '',
      `المجموع الكلي (${daySummary.count} مريض)`,
      daySummary.totalFee,
      selectedDate,
      '',
    ]);
    downloadCSV(
      `عوينات_النهرين_الفحص_الخارجي_${selectedDate}.csv`,
      headers,
      rows
    );
    onNotify('تم تصدير قائمة الفحص الخارجي إلى ملف CSV بنجاح.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* شريط اختيار اليوم */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-extrabold text-[#0f2942] flex items-center gap-2 ml-1 whitespace-nowrap">
            <Calendar className="w-4 h-4 text-[#0f766e]" />
            تاريخ القائمة:
          </span>

          <button
            type="button"
            onClick={() => onSelectDate(shiftDateISO(selectedDate, -1))}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onSelectDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-sm font-bold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
          />

          <button
            type="button"
            onClick={() => onSelectDate(getTodayISO())}
            className="px-3.5 py-2 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            اليوم
          </button>

          <button
            type="button"
            onClick={() => onSelectDate(shiftDateISO(selectedDate, 1))}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>التالي</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {recordedDates.length > 0 && (
          <select
            value={recordedDates.includes(selectedDate) ? selectedDate : ''}
            onChange={(e) => e.target.value && onSelectDate(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm font-semibold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
          >
            <option value="">
              -- الأيام المسجل بها فحص خارجي ({recordedDates.length}) --
            </option>
            {recordedDates.map((d) => (
              <option key={d} value={d}>
                {d} ({recordedDatesMap[d]} مريض)
              </option>
            ))}
          </select>
        )}
      </div>

      {/* 3 بطاقات إحصائية */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-emerald-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-emerald-700">
              مجموع الفحص الخارجي لليوم
            </p>
            <h3 className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {formatIQD(daySummary.totalFee)}
            </h3>
            <p className="text-[11px] text-emerald-600/80 mt-1">
              بتاريخ {selectedDate}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">
              عدد مرضى الفحص الخارجي
            </p>
            <h3 className="text-2xl font-extrabold text-[#0f2942] mt-1 tabular-nums">
              {daySummary.count}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              مريض مسجل في القائمة اليومية
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#0f2942] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-teal-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#0f766e]">سعر الفحص المعتمد</p>
            <h3 className="text-2xl font-extrabold text-[#0f766e] mt-1 tabular-nums">
              {formatIQD(DEFAULT_EXTERNAL_EXAM_FEE)}
            </h3>
            <p className="text-[11px] text-teal-600/80 mt-1">
              يُعبأ تلقائياً لكل مريض جديد
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-[#0f766e] flex items-center justify-center shrink-0">
            <Eye className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* نموذج تسجيل مريض فحص خارجي */}
      <div className="bg-white rounded-xl p-5 sm:p-6 border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
          <h3 className="text-base font-extrabold text-[#0f2942] flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#0f766e]" />
            <span>
              {editingId
                ? 'تعديل بيانات مريض الفحص الخارجي'
                : 'تسجيل مريض جديد للفحص الخارجي'}
            </span>
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>إلغاء التعديل</span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-end"
        >
          <div className="xl:col-span-4">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              اسم المريض <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="مثال: علي حسين كاظم"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="xl:col-span-2">
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <label className="text-xs font-bold text-slate-700">
                سعر الفحص (د.ع) <span className="text-rose-600">*</span>
              </label>
              {Number(fee) !== DEFAULT_EXTERNAL_EXAM_FEE && (
                <button
                  type="button"
                  onClick={() => setFee(String(DEFAULT_EXTERNAL_EXAM_FEE))}
                  className="text-[11px] font-bold text-[#0f766e] hover:underline cursor-pointer"
                >
                  5,000 د.ع
                </button>
              )}
            </div>
            <input
              type="number"
              required
              min="0"
              step="any"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-emerald-50/40 border border-emerald-300 rounded-lg text-sm font-extrabold text-emerald-700 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
            />
          </div>

          <div className="xl:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              تاريخ الفحص <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="xl:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              الملاحظات (اختياري)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظة أو رقم هاتف..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="xl:col-span-2">
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{editingId ? 'حفظ التعديلات' : 'تسجيل المريض'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* جدول القائمة اليومية وأزرار التقرير */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم المريض أو الملاحظة..."
              className="w-full pr-9 pl-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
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
              onClick={() => onPrintExternalExams(filteredDayExams, selectedDate)}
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

        {filteredDayExams.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Eye className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-slate-700 text-sm sm:text-base">
              لا توجد فحوصات خارجية مسجلة في يوم {selectedDate}
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              سجل اسم المريض من النموذج أعلاه ليُضاف تلقائياً إلى القائمة اليومية
              بسعر 5,000 د.ع.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                  <th className="py-3 px-3 text-center w-12">ت</th>
                  <th className="py-3 px-3 whitespace-nowrap">اسم المريض</th>
                  <th className="py-3 px-3 whitespace-nowrap text-emerald-700">
                    سعر الفحص
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ الفحص</th>
                  <th className="py-3 px-3 min-w-[180px]">الملاحظات</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm tabular-nums">
                {filteredDayExams.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-3 text-center font-bold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-bold text-[#0f2942] whitespace-nowrap">
                      {item.patientName}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-emerald-700 whitespace-nowrap">
                      {formatIQD(item.fee)}
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {item.examDate}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {item.notes || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(item)}
                          title="تعديل"
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200/70 hover:text-[#0f2942] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExam(item)}
                          title="حذف"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-emerald-50/70 border-t-2 border-emerald-200 font-extrabold text-xs sm:text-sm tabular-nums">
                <tr>
                  <td colSpan={2} className="py-3.5 px-3 text-[#0f2942]">
                    المجموع الكلي للقائمة ({daySummary.count} مريض)
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-emerald-700">
                    {formatIQD(daySummary.totalFee)}
                  </td>
                  <td colSpan={3} className="py-3.5 px-3 text-xs text-slate-500">
                    قائمة الفحص الخارجي ليوم {selectedDate}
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
