import React, { useState } from 'react';
import { Download, FileDown, Printer, X } from 'lucide-react';
import { formatIQD, getTodayISO } from '../data/defaults';
import { PrintReportPayload } from '../types';
import { formatVisionExamSummary } from './VisionExamComponents';
import {
  buildStandaloneReportHtml,
  downloadReportPdf,
} from '../utils/pdfExport';

interface ReportDocumentProps {
  report: PrintReportPayload;
}

export const ReportDocument: React.FC<ReportDocumentProps> = ({ report }) => {
  const recordCount =
    report.type === 'materials'
      ? (report.materials || []).length
      : report.type === 'paid_debts'
      ? (report.paidDebtsItems || []).length
      : report.type === 'external_exams'
      ? (report.externalExams || []).length
      : report.sales.length;

  return (
    <div className="bg-white text-slate-900" dir="rtl">
      <div className="border-b-2 border-[#0f2942] pb-3 mb-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#0f2942] m-0">
            عوينات النهرين — {report.title}
          </h1>
          <p className="text-xs text-slate-600 mt-1">{report.subtitle}</p>
        </div>
        <div className="text-left text-[11px] text-slate-600 tabular-nums shrink-0">
          <div>تاريخ الطباعة: {getTodayISO()}</div>
          <div>
            عدد السجلات: <strong>{recordCount}</strong>
          </div>
        </div>
      </div>

      {report.type === 'external_exams' ? (
        <>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">
                  ت
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  اسم المريض
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  سعر الفحص
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  تاريخ الفحص
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الملاحظات
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {(report.externalExams || []).map((item, idx) => (
                <tr key={item.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold">
                    {item.patientName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-emerald-700">
                    {formatIQD(item.fee)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.examDate}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.notes || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="tabular-nums bg-slate-200 font-extrabold">
              <tr>
                <td className="border border-slate-300 px-2 py-2" colSpan={2}>
                  المجموع الكلي للقائمة ({(report.externalExams || []).length}{' '}
                  مريض)
                </td>
                <td className="border border-slate-300 px-2 py-2 text-emerald-700">
                  {formatIQD(report.externalExamsTotals?.totalFee || 0)}
                </td>
                <td className="border border-slate-300 px-2 py-2" colSpan={2}>
                  التاريخ: {report.dateLabel}
                </td>
              </tr>
            </tfoot>
          </table>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg tabular-nums">
            <div>
              عدد المرضى:{' '}
              <strong>{(report.externalExams || []).length}</strong>
            </div>
            <div className="text-emerald-700">
              إجمالي مبالغ الفحص الخارجي:{' '}
              <strong>
                {formatIQD(report.externalExamsTotals?.totalFee || 0)}
              </strong>
            </div>
          </div>
        </>
      ) : report.type === 'paid_debts' ? (
        <>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">
                  ت
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  اسم الزبون
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  المادة
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  تاريخ البيع
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  تاريخ التسديد
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  المبلغ المسدد
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  إجمالي الفاتورة
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الحالة / المتبقي
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  ملاحظات التسديد
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {(report.paidDebtsItems || []).map((item, idx) => (
                <tr key={item.paymentId}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold">
                    {item.customerName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.material}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.saleDate}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#0f2942]">
                    {item.paymentDate}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-emerald-700">
                    {formatIQD(item.paidAmount)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {formatIQD(item.invoiceTotal)}
                  </td>
                  <td
                    className={`border border-slate-300 px-2 py-1.5 font-bold ${
                      item.isFullySettled
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {item.isFullySettled
                      ? 'مسدد بالكامل'
                      : `متبقي: ${formatIQD(item.invoiceRemaining)}`}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.note || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="tabular-nums bg-slate-200 font-extrabold">
              <tr>
                <td className="border border-slate-300 px-2 py-2" colSpan={5}>
                  المجموع الكلي ({(report.paidDebtsItems || []).length} عملية
                  تسديد)
                </td>
                <td className="border border-slate-300 px-2 py-2 text-emerald-700">
                  {formatIQD(report.paidDebtsTotals?.paidAmount || 0)}
                </td>
                <td className="border border-slate-300 px-2 py-2" colSpan={3}>
                  الفواتير المسددة بالكامل:{' '}
                  {report.paidDebtsTotals?.settledCount || 0}
                </td>
              </tr>
            </tfoot>
          </table>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg tabular-nums">
            <div>
              عدد عمليات التسديد:{' '}
              <strong>{(report.paidDebtsItems || []).length}</strong>
            </div>
            <div className="text-emerald-700">
              إجمالي المبالغ المسددة:{' '}
              <strong>
                {formatIQD(report.paidDebtsTotals?.paidAmount || 0)}
              </strong>
            </div>
            <div>
              فواتير مسددة بالكامل:{' '}
              <strong>{report.paidDebtsTotals?.settledCount || 0}</strong>
            </div>
          </div>
        </>
      ) : report.type === 'materials' ? (
        <>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">
                  ت
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  اسم المادة
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  التصنيف
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  سعر الجملة
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  سعر البيع
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  هامش الربح المتوقع
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {(report.materials || []).map((m, idx) => {
                const profit =
                  (Number(m.selling) || 0) - (Number(m.wholesale) || 0);
                return (
                  <tr key={m.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold">
                      {m.name}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {m.category}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {formatIQD(m.wholesale)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold text-[#0f766e]">
                      {formatIQD(m.selling)}
                    </td>
                    <td
                      className={`border border-slate-300 px-2 py-1.5 font-bold ${
                        profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatIQD(profit)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="tabular-nums bg-slate-200 font-extrabold">
              <tr>
                <td className="border border-slate-300 px-2 py-2" colSpan={3}>
                  المجموع ({(report.materials || []).length} مادة)
                </td>
                <td className="border border-slate-300 px-2 py-2">
                  {formatIQD(report.materialsTotals?.wholesale || 0)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-[#0f766e]">
                  {formatIQD(report.materialsTotals?.selling || 0)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-emerald-700">
                  {formatIQD(report.materialsTotals?.profit || 0)}
                </td>
              </tr>
            </tfoot>
          </table>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg tabular-nums">
            <div>
              عدد المواد: <strong>{(report.materials || []).length}</strong>
            </div>
            <div>
              مجموع الجملة:{' '}
              <strong>
                {formatIQD(report.materialsTotals?.wholesale || 0)}
              </strong>
            </div>
            <div className="text-[#0f766e]">
              مجموع البيع:{' '}
              <strong>
                {formatIQD(report.materialsTotals?.selling || 0)}
              </strong>
            </div>
            <div className="text-emerald-700">
              إجمالي هامش الربح:{' '}
              <strong>
                {formatIQD(report.materialsTotals?.profit || 0)}
              </strong>
            </div>
          </div>
        </>
      ) : report.type === 'daily' ? (
        <>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">
                  ت
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  اسم الزبون
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  المادة
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  سعر الإطار
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  سعر العدسات
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  المجموع
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الواصل
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الباقي
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  تاريخ البيع
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الملاحظات
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {report.sales.map((s, idx) => (
                <tr key={s.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold">
                    {s.customerName}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {s.material}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {formatIQD(s.framePrice)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {formatIQD(s.lensPrice)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold">
                    {formatIQD(s.total)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-emerald-700">
                    {formatIQD(s.paid)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold text-rose-700">
                    {formatIQD(s.remaining)}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {s.saleDate}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {[formatVisionExamSummary(s.visionExam), s.notes]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="tabular-nums bg-slate-200 font-extrabold">
              <tr>
                <td className="border border-slate-300 px-2 py-2" colSpan={3}>
                  المجموع الكلي للقائمة
                </td>
                <td className="border border-slate-300 px-2 py-2">
                  {formatIQD(report.totals.frame)}
                </td>
                <td className="border border-slate-300 px-2 py-2">
                  {formatIQD(report.totals.lens)}
                </td>
                <td className="border border-slate-300 px-2 py-2">
                  {formatIQD(report.totals.total)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-emerald-700">
                  {formatIQD(report.totals.paid)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-rose-700">
                  {formatIQD(report.totals.remaining)}
                </td>
                <td className="border border-slate-300 px-2 py-2" colSpan={2} />
              </tr>
            </tfoot>
          </table>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg tabular-nums">
            <div>
              إجمالي المبيعات: <strong>{formatIQD(report.totals.total)}</strong>
            </div>
            <div className="text-emerald-700">
              مجموع الواصل: <strong>{formatIQD(report.totals.paid)}</strong>
            </div>
            <div className="text-rose-700">
              مجموع المتبقي:{' '}
              <strong>{formatIQD(report.totals.remaining)}</strong>
            </div>
          </div>
        </>
      ) : (
        <>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">
                  ت
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  اسم الزبون
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  المادة
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  تاريخ البيع
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  المجموع الكلي
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الواصل الكلي
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  الباقي
                </th>
                <th className="border border-slate-300 px-2 py-2 text-right">
                  سجل وتواريخ التسديدات السابقة
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {report.sales.map((s, idx) => {
                const payText =
                  s.payments && s.payments.length > 0
                    ? s.payments
                        .map(
                          (p) =>
                            `${formatIQD(p.amount)} (${p.date}${
                              p.note ? ' - ' + p.note : ''
                            })`
                        )
                        .join(' | ')
                    : 'لا توجد تسديدات لاحقة';
                return (
                  <tr key={s.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold">
                      {s.customerName}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {s.material}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {s.saleDate}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {formatIQD(s.total)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold text-emerald-700">
                      {formatIQD(s.paid)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold text-rose-700">
                      {formatIQD(s.remaining)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {payText}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="tabular-nums bg-slate-200 font-extrabold">
              <tr>
                <td className="border border-slate-300 px-2 py-2" colSpan={4}>
                  المجموع الكلي
                </td>
                <td className="border border-slate-300 px-2 py-2">
                  {formatIQD(report.totals.total)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-emerald-700">
                  {formatIQD(report.totals.paid)}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-rose-700">
                  {formatIQD(report.totals.remaining)}
                </td>
                <td className="border border-slate-300 px-2 py-2" />
              </tr>
            </tfoot>
          </table>

          <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg tabular-nums">
            <div>
              إجمالي المبيعات: <strong>{formatIQD(report.totals.total)}</strong>
            </div>
            <div className="text-emerald-700">
              مجموع الواصل: <strong>{formatIQD(report.totals.paid)}</strong>
            </div>
            <div className="text-rose-700">
              مجموع المتبقي:{' '}
              <strong>{formatIQD(report.totals.remaining)}</strong>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

interface PrintReportProps {
  report: PrintReportPayload | null;
}

export const PrintReport: React.FC<PrintReportProps> = ({ report }) => {
  if (!report) return null;

  return (
    <div id="printSection" className="hidden print-only" dir="rtl">
      <ReportDocument report={report} />
    </div>
  );
};

interface PrintPreviewModalProps {
  report: PrintReportPayload | null;
  onClose: () => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  report,
  onClose,
  onNotify,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!report) return null;

  const handleTriggerPrint = () => {
    try {
      window.print();
    } catch {
      onNotify(
        'تعذر فتح نافذة الطباعة مباشرة؛ يمكنك تحميل التقرير كملف PDF أو HTML.',
        'info'
      );
    }
  };

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadReportPdf(report);
      onNotify('تم تحميل التقرير بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadPrintableHtml = () => {
    const html = buildStandaloneReportHtml(report);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `تقرير_عوينات_النهرين_${report.dateLabel}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('تم حفظ التقرير كملف HTML جاهز للطباعة.', 'success');
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-[1px] p-3 sm:p-6">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        {/* شريط أدوات المعاينة */}
        <div className="bg-[#0f2942] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Printer className="w-5 h-5 text-teal-300" />
            <div>
              <h3 className="font-bold text-sm sm:text-base">
                معاينة التقرير الرسمي قبل الطباعة أو التحميل
              </h3>
              <p className="text-[11px] text-slate-300">
                يمكنك طباعة التقرير مباشرة أو تحميله كملف PDF أو HTML
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'جاري إنشاء PDF...' : 'تحميل PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleTriggerPrint}
              className="inline-flex items-center gap-2 bg-[#0f766e] hover:bg-[#115e59] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الآن</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPrintableHtml}
              className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-teal-300" />
              <span>حفظ HTML</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="إغلاق المعاينة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ورقة التقرير */}
        <div className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-6">
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5 sm:p-8 min-w-[760px]">
            <ReportDocument report={report} />
          </div>
        </div>
      </div>
    </div>
  );
};
