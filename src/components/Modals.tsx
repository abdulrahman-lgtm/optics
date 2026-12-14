import React, { useEffect, useState } from 'react';
import {
  Banknote,
  Check,
  Database,
  Download,
  FileCode2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatIQD, getTodayISO } from '../data/defaults';
import { SaleRecord } from '../types';

/* ================= 1. نافذة تسديد الدين / التسديد السريع ================= */
interface PaymentModalProps {
  sale: SaleRecord | null;
  onClose: () => void;
  onConfirmPayment: (
    saleId: string,
    amount: number,
    date: string,
    note: string
  ) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  sale,
  onClose,
  onConfirmPayment,
  onNotify,
}) => {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');

  useEffect(() => {
    if (sale) {
      setAmount(String(sale.remaining));
      setDate(getTodayISO());
      setNote('');
    }
  }, [sale]);

  if (!sale) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount) || 0;
    if (numAmount <= 0) {
      onNotify('يرجى إدخال مبلغ تسديد أكبر من صفر.', 'error');
      return;
    }
    if (numAmount > sale.remaining) {
      onNotify(
        `مبلغ التسديد (${formatIQD(numAmount)}) أكبر من المتبقي (${formatIQD(
          sale.remaining
        )}).`,
        'error'
      );
      return;
    }
    onConfirmPayment(sale.id, numAmount, date || getTodayISO(), note.trim());
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
        <div className="bg-[#0f2942] text-white px-5 py-4 flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Banknote className="w-5 h-5 text-teal-300" />
            <span>تسديد دفعة دين</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs sm:text-sm tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-500">اسم الزبون:</span>
              <strong className="text-[#0f2942]">{sale.customerName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">المادة وتاريخ البيع:</span>
              <strong className="text-slate-700">
                {sale.material} · {sale.saleDate}
              </strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200">
              <span className="text-rose-700 font-bold">
                المبلغ المتبقي الحالي:
              </span>
              <strong className="text-rose-600 text-base">
                {formatIQD(sale.remaining)}
              </strong>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700">
                مبلغ التسديد (د.ع) <span className="text-rose-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAmount(String(sale.remaining))}
                className="text-xs font-bold text-[#0f766e] hover:underline cursor-pointer"
              >
                تسديد كامل المتبقي
              </button>
            </div>
            <input
              type="number"
              required
              min="1"
              max={sale.remaining}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="أدخل المبلغ المسدد..."
              className="w-full px-3.5 py-2.5 bg-emerald-50/40 border border-emerald-300 rounded-lg text-base font-extrabold text-emerald-700 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              تاريخ التسديد <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              ملاحظة التسديد (اختياري)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثال: دفعة نقدية / تحويل..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 text-sm font-bold transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>تأكيد التسديد</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ================= 2. نافذة النسخ الاحتياطي والاستعادة (JSON) ================= */
interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExportJSON: () => void;
  onImportJSON: (file: File) => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  onClose,
  onExportJSON,
  onImportJSON,
}) => {
  if (!isOpen) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="bg-[#0f2942] text-white px-5 py-4 flex items-center justify-between">
          <h3 className="font-bold text-base flex items-center gap-2">
            <Database className="w-5 h-5 text-teal-300" />
            <span>النسخ الاحتياطي والاستعادة</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            يمكنك حفظ نسخة احتياطية كاملة لجميع المبيعات والديون والمواد بصيغة{' '}
            <strong>JSON</strong> على جهازك، واستعادتها في أي وقت بدون الحاجة
            إلى خادم خلفي.
          </p>

          <button
            type="button"
            onClick={onExportJSON}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>تصدير نسخة احتياطية كاملة (JSON)</span>
          </button>

          <div className="pt-3 border-t border-slate-200">
            <label className="w-full py-2.5 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 border border-dashed border-slate-300 text-[#0f2942] text-sm font-bold transition-colors cursor-pointer flex items-center justify-center gap-2">
              <Upload className="w-4 h-4 text-[#0f766e]" />
              <span>استعادة نسخة احتياطية من ملف JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportJSON(file);
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />
            </label>
            <p className="text-[11px] text-rose-600 mt-2 text-center">
              ملاحظة: استعادة ملف سيستبدل البيانات الحالية بالبيانات الموجودة داخل
              الملف.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-200">
            <a
              href="/alnahrain-optics.html"
              download="نظام_مبيعات_عوينات_النهرين.html"
              className="w-full py-2.5 px-4 rounded-lg bg-[#0f2942] hover:bg-[#091b2d] text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2"
            >
              <FileCode2 className="w-4 h-4 text-teal-300" />
              <span>تحميل التطبيق كملف HTML واحد مستقل</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= 3. نافذة تأكيد الحذف ================= */
interface ConfirmModalProps {
  message: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  message,
  onCancel,
  onConfirm,
}) => {
  if (!message) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 text-center space-y-4 border border-slate-200">
        <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Trash2 className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-slate-800">
            تأكيد الحذف
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5">{message}</p>
        </div>
        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 text-sm font-bold transition-colors cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            نعم، احذف
          </button>
        </div>
      </div>
    </div>
  );
};
