import React, { useEffect, useState } from 'react';
import {
  Banknote,
  Calculator,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Eye,
  FileDown,
  FileSpreadsheet,
  Pencil,
  PlusCircle,
  Printer,
  Receipt,
  Save,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  downloadCSV,
  formatIQD,
  getSmartPricesForMaterial,
  shiftDateISO,
} from '../data/defaults';
import {
  EyeMeasurement,
  MaterialItem,
  SaleRecord,
  VisionExamRecord,
} from '../types';
import { downloadReportPdf } from '../utils/pdfExport';
import {
  CameraCaptureModal,
  compressImageFile,
  computeNearFromDistanceAndAdd,
  createEmptyVisionExam,
  formatVisionExamSummary,
  hasVisionExamContent,
  hasVisionTextMeasurements,
  parseDiopterValue,
  VisionExamViewerModal,
} from './VisionExamComponents';

interface DailySalesViewProps {
  sales: SaleRecord[];
  materials: MaterialItem[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onAddSale: (sale: Omit<SaleRecord, 'id' | 'payments' | 'hadDebt'>) => void;
  onUpdateSale: (
    id: string,
    sale: Omit<SaleRecord, 'id' | 'payments' | 'hadDebt'>
  ) => void;
  onDeleteSale: (sale: SaleRecord) => void;
  onQuickPay: (sale: SaleRecord) => void;
  onPrintDaily: (daySales: SaleRecord[]) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const DailySalesView: React.FC<DailySalesViewProps> = ({
  sales,
  materials,
  selectedDate,
  onSelectDate,
  onAddSale,
  onUpdateSale,
  onDeleteSale,
  onQuickPay,
  onPrintDaily,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [selectedMaterialName, setSelectedMaterialName] = useState(
    materials[0]?.name || ''
  );
  const [framePrice, setFramePrice] = useState<string>('0');
  const [lensPrice, setLensPrice] = useState<string>('0');
  const [paid, setPaid] = useState<string>('0');
  const [saleDate, setSaleDate] = useState<string>(selectedDate);
  const [notes, setNotes] = useState('');
  const [autoFillHint, setAutoFillHint] = useState('');
  const [visionExam, setVisionExam] = useState<VisionExamRecord>(
    createEmptyVisionExam
  );
  const [isExamPanelOpen, setIsExamPanelOpen] = useState(false);
  const [autoCalcNear, setAutoCalcNear] = useState(true);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [viewingExamSale, setViewingExamSale] = useState<SaleRecord | null>(
    null
  );

  // مزامنة تاريخ البيع في النموذج عند تغيير اليوم المختار في غير وضع التعديل
  useEffect(() => {
    if (!editingId) {
      setSaleDate(selectedDate);
    }
  }, [selectedDate, editingId]);

  // تعبئة ذكية أولية عند تحميل المواد لأول مرة
  useEffect(() => {
    if (!editingId && materials.length > 0 && !selectedMaterialName) {
      const first = materials[0];
      setSelectedMaterialName(first.name);
      const smart = getSmartPricesForMaterial(first);
      setFramePrice(String(smart.framePrice));
      setLensPrice(String(smart.lensPrice));
      setAutoFillHint(smart.hint);
    }
  }, [materials, editingId, selectedMaterialName]);

  const handleMaterialChange = (matName: string) => {
    setSelectedMaterialName(matName);
    const mat = materials.find((m) => m.name === matName);
    if (mat) {
      const smart = getSmartPricesForMaterial(mat);
      setFramePrice(String(smart.framePrice));
      setLensPrice(String(smart.lensPrice));
      setAutoFillHint(smart.hint);
    } else {
      setAutoFillHint('');
    }
  };

  const numFrame = Math.max(0, Number(framePrice) || 0);
  const numLens = Math.max(0, Number(lensPrice) || 0);
  const total = numFrame + numLens;
  const numPaid = Math.max(0, Number(paid) || 0);
  const remaining = Math.max(0, total - numPaid);

  const selectedMatObj = materials.find(
    (m) => m.name === selectedMaterialName
  );

  // الأيام المسجل بها مبيعات
  const recordedDatesMap: Record<string, number> = {};
  sales.forEach((s) => {
    recordedDatesMap[s.saleDate] = (recordedDatesMap[s.saleDate] || 0) + 1;
  });
  const recordedDates = Object.keys(recordedDatesMap).sort((a, b) =>
    b.localeCompare(a)
  );

  // مبيعات اليوم المحدد
  const daySales = sales.filter((s) => s.saleDate === selectedDate);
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

  const resetForm = (targetDate = selectedDate) => {
    setEditingId(null);
    setCustomerName('');
    const first = materials[0];
    if (first) {
      setSelectedMaterialName(first.name);
      const smart = getSmartPricesForMaterial(first);
      setFramePrice(String(smart.framePrice));
      setLensPrice(String(smart.lensPrice));
      setAutoFillHint(smart.hint);
    } else {
      setSelectedMaterialName('');
      setFramePrice('0');
      setLensPrice('0');
      setAutoFillHint('');
    }
    setPaid('0');
    setSaleDate(targetDate);
    setNotes('');
    setVisionExam(createEmptyVisionExam());
    setIsExamPanelOpen(false);
    setAutoCalcNear(true);
  };

  const updateExamMeasurement = (
    section: 'distance' | 'near',
    eye: 'right' | 'left',
    field: keyof EyeMeasurement,
    value: string
  ) => {
    if (section === 'near') {
      setAutoCalcNear(false);
    }
    setVisionExam((prev) => {
      const currentSection = prev[section] || {
        right: { sph: '', cyl: '', axis: '' },
        left: { sph: '', cyl: '', axis: '' },
      };
      const updatedSection = {
        ...currentSection,
        [eye]: {
          ...currentSection[eye],
          [field]: value,
        },
      };

      const nextExam: VisionExamRecord = {
        ...prev,
        [section]: updatedSection,
      };

      if (
        section === 'distance' &&
        autoCalcNear &&
        parseDiopterValue(prev.near?.add) !== null
      ) {
        const calculated = computeNearFromDistanceAndAdd(
          updatedSection as VisionExamRecord['distance'],
          prev.near?.add,
          false
        );
        if (calculated) {
          nextExam.near = {
            ...(prev.near || {
              right: { sph: '', cyl: '', axis: '' },
              left: { sph: '', cyl: '', axis: '' },
              add: '',
            }),
            right: calculated.right,
            left: calculated.left,
          };
        }
      }

      return nextExam;
    });
  };

  const handleAddChange = (nextAdd: string) => {
    setVisionExam((prev) => {
      const baseNear = prev.near || {
        right: { sph: '', cyl: '', axis: '' },
        left: { sph: '', cyl: '', axis: '' },
        add: '',
      };
      const nextExam: VisionExamRecord = {
        ...prev,
        near: {
          ...baseNear,
          add: nextAdd,
        },
      };

      if (autoCalcNear) {
        const calculated = computeNearFromDistanceAndAdd(
          prev.distance,
          nextAdd,
          false
        );
        if (calculated) {
          nextExam.near = {
            ...nextExam.near,
            right: calculated.right,
            left: calculated.left,
            add: nextAdd,
          };
        }
      }

      return nextExam;
    });
  };

  const calculateNearFromAdd = () => {
    if (parseDiopterValue(visionExam.near?.add) === null) {
      onNotify('يرجى إدخال درجة ADD أولاً (مثال: +2.00).', 'error');
      return;
    }
    const calculated = computeNearFromDistanceAndAdd(
      visionExam.distance,
      visionExam.near?.add,
      true
    );
    if (!calculated) {
      onNotify('يرجى إدخال درجة ADD صحيحة.', 'error');
      return;
    }

    setAutoCalcNear(true);
    setVisionExam((prev) => ({
      ...prev,
      near: {
        right: calculated.right,
        left: calculated.left,
        add: prev.near?.add || '',
      },
    }));

    onNotify(
      calculated.usedPlanoFallback
        ? 'تم حساب قياسات القريب (على اعتبار البعيد 0.00 + ADD).'
        : 'تم حساب درجة القريب بدمج درجة البعيد مع ADD بنجاح.',
      'success'
    );
  };

  const copyDistanceToNear = () => {
    setAutoCalcNear(false);
    setVisionExam((prev) => {
      const dist = prev.distance || {
        right: { sph: '', cyl: '', axis: '' },
        left: { sph: '', cyl: '', axis: '' },
        ipd: '',
      };
      return {
        ...prev,
        near: {
          right: { ...dist.right },
          left: { ...dist.left },
          add: prev.near?.add || '',
        },
      };
    });
    onNotify('تم نسخ قياسات البعيد إلى حقول القريب بدون إضافة ADD.', 'info');
  };

  const handleUploadExamPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setVisionExam((prev) => ({ ...prev, examPhotoDataUrl: dataUrl }));
      onNotify('تم إرفاق صورة فحص البصر بنجاح.', 'success');
    } catch {
      onNotify('تعذر قراءة ملف الصورة.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customerName.trim();
    if (!trimmedName) {
      onNotify('يرجى إدخال اسم الزبون.', 'error');
      return;
    }
    if (!selectedMaterialName) {
      onNotify('يرجى اختيار المادة.', 'error');
      return;
    }
    if (numPaid > total) {
      onNotify('المبلغ الواصل لا يمكن أن يكون أكبر من المجموع الكلي.', 'error');
      return;
    }

    const payload: Omit<SaleRecord, 'id' | 'payments' | 'hadDebt'> = {
      customerName: trimmedName,
      material: selectedMaterialName,
      framePrice: numFrame,
      lensPrice: numLens,
      total,
      paid: numPaid,
      remaining: total - numPaid,
      saleDate: saleDate || selectedDate,
      notes: notes.trim(),
      visionExam: hasVisionExamContent(visionExam) ? visionExam : undefined,
    };

    if (editingId) {
      onUpdateSale(editingId, payload);
    } else {
      onAddSale(payload);
    }

    onSelectDate(payload.saleDate);
    resetForm(payload.saleDate);
  };

  const startEdit = (sale: SaleRecord) => {
    setEditingId(sale.id);
    setCustomerName(sale.customerName);
    setSelectedMaterialName(sale.material);
    setFramePrice(String(sale.framePrice));
    setLensPrice(String(sale.lensPrice));
    setPaid(String(sale.paid));
    setSaleDate(sale.saleDate);
    setNotes(sale.notes || '');
    const empty = createEmptyVisionExam();
    if (sale.visionExam) {
      setVisionExam({
        distance: {
          right: { ...empty.distance!.right, ...sale.visionExam.distance?.right },
          left: { ...empty.distance!.left, ...sale.visionExam.distance?.left },
          ipd: sale.visionExam.distance?.ipd || '',
        },
        near: {
          right: { ...empty.near!.right, ...sale.visionExam.near?.right },
          left: { ...empty.near!.left, ...sale.visionExam.near?.left },
          add: sale.visionExam.near?.add || '',
        },
        examPhotoDataUrl: sale.visionExam.examPhotoDataUrl || '',
      });
      setIsExamPanelOpen(hasVisionTextMeasurements(sale.visionExam));
      const hasSavedNear = Boolean(
        sale.visionExam.near?.right?.sph?.trim() ||
          sale.visionExam.near?.left?.sph?.trim() ||
          sale.visionExam.near?.right?.cyl?.trim() ||
          sale.visionExam.near?.left?.cyl?.trim()
      );
      setAutoCalcNear(!hasSavedNear);
    } else {
      setVisionExam(empty);
      setIsExamPanelOpen(false);
      setAutoCalcNear(true);
    }
    setAutoFillHint('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportCSV = () => {
    if (daySales.length === 0) {
      onNotify('لا توجد مبيعات في هذا اليوم لتصديرها.', 'error');
      return;
    }
    const headers = [
      'ت',
      'اسم الزبون',
      'المادة',
      'سعر الإطار (د.ع)',
      'سعر العدسات (د.ع)',
      'المجموع (د.ع)',
      'الواصل (د.ع)',
      'الباقي (د.ع)',
      'تاريخ البيع',
      'فحص البصر (بعيد / قريب)',
      'الملاحظات',
    ];
    const rows: (string | number)[][] = daySales.map((s, idx) => [
      idx + 1,
      s.customerName,
      s.material,
      s.framePrice,
      s.lensPrice,
      s.total,
      s.paid,
      s.remaining,
      s.saleDate,
      formatVisionExamSummary(s.visionExam),
      s.notes || '',
    ]);
    rows.push([
      '',
      'المجموع الكلي',
      '',
      totals.frame,
      totals.lens,
      totals.total,
      totals.paid,
      totals.remaining,
      '',
      '',
      '',
    ]);
    downloadCSV(`عوينات_النهرين_مبيعات_${selectedDate}.csv`, headers, rows);
    onNotify('تم تصدير قائمة اليوم إلى ملف Excel (CSV) بنجاح.', 'success');
  };

  const handleDownloadDailyPdf = async () => {
    if (daySales.length === 0) {
      onNotify('لا توجد مبيعات في هذا اليوم لتصديرها إلى PDF.', 'error');
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadReportPdf({
        type: 'daily',
        title: `تقرير مبيعات يوم ${selectedDate}`,
        subtitle: 'كشف المبيعات اليومية التفصيلي والمجاميع النهائية',
        dateLabel: selectedDate,
        sales: daySales,
        totals,
      });
      onNotify('تم تحميل تقرير اليوم بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* شريط اختيار اليوم والتنقل */}
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-[#0f2942] flex items-center gap-2 ml-1 whitespace-nowrap">
            <Calendar className="w-4 h-4 text-[#0f766e]" />
            قائمة يوم:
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
            onClick={() => onSelectDate(shiftDateISO(selectedDate, 0).slice(0, 0) || new Date().toISOString().slice(0, 10))}
            onMouseDown={(e) => {
              e.preventDefault();
              const now = new Date();
              const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
              onSelectDate(iso);
            }}
            className="px-3.5 py-2 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            اليوم الحالي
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

        <div className="flex flex-wrap items-center gap-2.5">
          <label
            htmlFor="recordedDatesSelect"
            className="text-xs font-bold text-slate-600 whitespace-nowrap"
          >
            الأيام المسجلة:
          </label>
          <select
            id="recordedDatesSelect"
            value={recordedDates.includes(selectedDate) ? selectedDate : ''}
            onChange={(e) => e.target.value && onSelectDate(e.target.value)}
            className="flex-1 sm:flex-none min-w-[215px] px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 text-xs sm:text-sm font-semibold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
          >
            <option value="">
              -- اختر يوماً مسجلاً ({recordedDates.length}) --
            </option>
            {recordedDates.map((d) => (
              <option key={d} value={d}>
                {d} ({recordedDatesMap[d]} فاتورة)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 بطاقات إحصائية لليوم المحدد */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">إجمالي المبيعات</p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#0f2942] mt-1 tabular-nums">
              {formatIQD(totals.total)}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              إطارات + عدسات
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-[#0f766e] flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-emerald-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-emerald-700">إجمالي الواصل</p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {formatIQD(totals.paid)}
            </h3>
            <p className="text-[11px] text-emerald-600/80 mt-1">
              المقبوض النقدي لليوم
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-rose-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-rose-700">إجمالي المتبقي</p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">
              {formatIQD(totals.remaining)}
            </h3>
            <p className="text-[11px] text-rose-500/80 mt-1">
              الذمم والديون المسجلة
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">
              عدد الزبائن / الفواتير
            </p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#0f2942] mt-1 tabular-nums">
              {daySales.length}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              تاريخ {selectedDate}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-[#0f2942] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* نموذج إضافة / تعديل عملية بيع لزبون */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0f2942] flex items-center gap-2">
            {editingId ? (
              <>
                <Pencil className="w-4 h-4 text-amber-600" />
                <span>تعديل قيد الزبون: {customerName}</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4 text-[#0f766e]" />
                <span>إضافة عملية بيع جديدة لقائمة اليوم</span>
              </>
            )}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="text-xs font-bold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>إلغاء التعديل</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* اسم الزبون */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم الزبون <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="أدخل اسم الزبون الكامل..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>

            {/* المادة */}
            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label className="text-xs font-bold text-slate-700">
                  المادة <span className="text-rose-600">*</span>
                </label>
                {selectedMatObj && (
                  <span className="text-[11px] font-semibold text-[#0f766e] tabular-nums truncate">
                    {selectedMatObj.category} · {formatIQD(selectedMatObj.selling)}
                  </span>
                )}
              </div>
              <select
                required
                value={selectedMaterialName}
                onChange={(e) => handleMaterialChange(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              >
                {materials.length === 0 && (
                  <option value="">-- أضف مواد أولاً --</option>
                )}
                {materials.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} ({m.category})
                  </option>
                ))}
                {selectedMaterialName &&
                  !materials.some((m) => m.name === selectedMaterialName) && (
                    <option value={selectedMaterialName}>
                      {selectedMaterialName}
                    </option>
                  )}
              </select>
              {autoFillHint && (
                <p className="text-[11px] text-slate-500 mt-1">{autoFillHint}</p>
              )}
            </div>

            {/* سعر الإطار */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                سعر الإطار (د.ع)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={framePrice}
                onChange={(e) => setFramePrice(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>

            {/* سعر العدسات */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                سعر العدسات (د.ع)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={lensPrice}
                onChange={(e) => setLensPrice(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-end">
            {/* المجموع الكلي */}
            <div>
              <label className="block text-xs font-bold text-[#0f2942] mb-1.5">
                المجموع الكلي (تلقائي)
              </label>
              <input
                type="text"
                readOnly
                value={formatIQD(total)}
                className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-lg text-sm font-extrabold text-[#0f2942] tabular-nums cursor-not-allowed"
              />
            </div>

            {/* الواصل */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-emerald-700">
                  الواصل (د.ع)
                </label>
                <button
                  type="button"
                  onClick={() => setPaid(String(total))}
                  className="text-[11px] font-bold text-[#0f766e] hover:underline cursor-pointer whitespace-nowrap"
                >
                  واصل كامل
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="any"
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 bg-emerald-50/40 border border-emerald-300 rounded-lg text-sm font-bold text-emerald-700 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
              />
            </div>

            {/* الباقي */}
            <div>
              <label className="block text-xs font-bold text-rose-700 mb-1.5">
                الباقي (تلقائي)
              </label>
              <input
                type="text"
                readOnly
                value={formatIQD(remaining)}
                className="w-full px-3.5 py-2.5 bg-rose-50/60 border border-rose-200 rounded-lg text-sm font-extrabold text-rose-600 tabular-nums cursor-not-allowed"
              />
            </div>

            {/* تاريخ البيع */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                تاريخ البيع <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-[#0f2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>
          </div>

          {/* فحص البصر (للبعيد وللقريب أو التقاط صورة بالكاميرا) */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-700">
              فحص البصر (كتابة قياسات البعيد والقريب أو التقاط صورة)
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsExamPanelOpen((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  isExamPanelOpen || hasVisionTextMeasurements(visionExam)
                    ? 'bg-[#0f2942] text-white border-[#0f2942]'
                    : 'bg-slate-50 hover:bg-slate-100 text-[#0f2942] border-slate-300'
                }`}
              >
                <Eye className="w-4 h-4 text-teal-400" />
                <span>
                  {isExamPanelOpen
                    ? 'إخفاء حقول فحص البصر (بعيد / قريب)'
                    : 'كتابة فحص البصر (للبعيد وللقريب)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#0f766e] hover:bg-[#115e59] text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                <span>فتح الكاميرا والتقاط صورة الفحص</span>
              </button>

              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap">
                <Upload className="w-4 h-4 text-[#0f766e]" />
                <span>اختيار صورة من الجهاز</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleUploadExamPhoto}
                  className="hidden"
                />
              </label>

              {hasVisionExamContent(visionExam) && (
                <span className="text-xs font-bold text-[#0f766e] mr-auto">
                  {hasVisionTextMeasurements(visionExam) && 'تم إدخال قياسات الفحص'}
                  {hasVisionTextMeasurements(visionExam) &&
                    visionExam.examPhotoDataUrl &&
                    ' · '}
                  {visionExam.examPhotoDataUrl && 'صورة الفحص مرفقة'}
                </span>
              )}
            </div>

            {/* لوحة كتابة فحص البصر للبعيد وللقريب */}
            {isExamPanelOpen && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <span className="text-xs sm:text-sm font-extrabold text-[#0f2942] flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#0f766e]" />
                    <span>بيانات فحص البصر (للبعيد وللقريب)</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={calculateNearFromAdd}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>حساب القريب (البعيد + ADD)</span>
                    </button>
                    <button
                      type="button"
                      onClick={copyDistanceToNear}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#0f766e] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ البعيد فقط</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 tabular-nums">
                  {/* فحص البعيد */}
                  <div className="bg-white rounded-lg border border-slate-200 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-extrabold text-[#0f2942]">
                        فحص البعيد (Distance)
                      </h4>
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <label className="text-[11px] font-bold text-slate-500">
                          IPD
                        </label>
                        <input
                          type="text"
                          value={visionExam.distance?.ipd || ''}
                          onChange={(e) =>
                            setVisionExam((prev) => ({
                              ...prev,
                              distance: {
                                ...(prev.distance || {
                                  right: { sph: '', cyl: '', axis: '' },
                                  left: { sph: '', cyl: '', axis: '' },
                                }),
                                ipd: e.target.value,
                              },
                            }))
                          }
                          placeholder="64 mm"
                          className="w-20 px-2 py-1 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2" dir="ltr">
                      <div className="grid grid-cols-4 gap-2 text-[11px] font-bold text-slate-500 text-center">
                        <span>Eye</span>
                        <span>SPH</span>
                        <span>CYL</span>
                        <span>AXIS</span>
                      </div>

                      {(['right', 'left'] as const).map((eye) => (
                        <div
                          key={`dist-${eye}`}
                          className="grid grid-cols-4 gap-2 items-center"
                        >
                          <span className="text-xs font-extrabold text-[#0f2942] text-center">
                            {eye === 'right' ? 'R (OD)' : 'L (OS)'}
                          </span>
                          <input
                            type="text"
                            value={visionExam.distance?.[eye]?.sph || ''}
                            onChange={(e) =>
                              updateExamMeasurement(
                                'distance',
                                eye,
                                'sph',
                                e.target.value
                              )
                            }
                            placeholder="-1.25"
                            className="px-2 py-1.5 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                          />
                          <input
                            type="text"
                            value={visionExam.distance?.[eye]?.cyl || ''}
                            onChange={(e) =>
                              updateExamMeasurement(
                                'distance',
                                eye,
                                'cyl',
                                e.target.value
                              )
                            }
                            placeholder="-0.50"
                            className="px-2 py-1.5 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                          />
                          <input
                            type="text"
                            value={visionExam.distance?.[eye]?.axis || ''}
                            onChange={(e) =>
                              updateExamMeasurement(
                                'distance',
                                eye,
                                'axis',
                                e.target.value
                              )
                            }
                            placeholder="90"
                            className="px-2 py-1.5 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* فحص القريب */}
                  <div className="bg-white rounded-lg border border-slate-200 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-extrabold text-[#0f2942]">
                          فحص القريب (Near)
                        </h4>
                        <label className="inline-flex items-center gap-1.5 mt-1 text-[11px] font-semibold text-slate-500 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={autoCalcNear}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setAutoCalcNear(checked);
                              if (
                                checked &&
                                parseDiopterValue(visionExam.near?.add) !== null
                              ) {
                                const calculated = computeNearFromDistanceAndAdd(
                                  visionExam.distance,
                                  visionExam.near?.add,
                                  false
                                );
                                if (calculated) {
                                  setVisionExam((prev) => ({
                                    ...prev,
                                    near: {
                                      ...(prev.near || {
                                        right: { sph: '', cyl: '', axis: '' },
                                        left: { sph: '', cyl: '', axis: '' },
                                        add: '',
                                      }),
                                      right: calculated.right,
                                      left: calculated.left,
                                    },
                                  }));
                                }
                              }
                            }}
                            className="accent-[#0f766e] rounded cursor-pointer"
                          />
                          <span>حساب تلقائي (البعيد + ADD)</span>
                        </label>
                      </div>
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <label className="text-[11px] font-bold text-slate-500">
                          ADD
                        </label>
                        <input
                          type="text"
                          value={visionExam.near?.add || ''}
                          onChange={(e) => handleAddChange(e.target.value)}
                          placeholder="+2.00"
                          className="w-20 px-2 py-1 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                        />
                      </div>
                    </div>

                    <div className="space-y-2" dir="ltr">
                      <div className="grid grid-cols-4 gap-2 text-[11px] font-bold text-slate-500 text-center">
                        <span>Eye</span>
                        <span>SPH</span>
                        <span>CYL</span>
                        <span>AXIS</span>
                      </div>

                      {(['right', 'left'] as const).map((eye) => (
                        <div
                          key={`near-${eye}`}
                          className="grid grid-cols-4 gap-2 items-center"
                        >
                          <span className="text-xs font-extrabold text-[#0f2942] text-center">
                            {eye === 'right' ? 'R (OD)' : 'L (OS)'}
                          </span>
                          <input
                            type="text"
                            value={visionExam.near?.[eye]?.sph || ''}
                            onChange={(e) =>
                              updateExamMeasurement(
                                'near',
                                eye,
                                'sph',
                                e.target.value
                              )
                            }
                            placeholder="+1.00"
                            className="px-2 py-1.5 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                          />
                          <input
                            type="text"
                            value={visionExam.near?.[eye]?.cyl || ''}
                            onChange={(e) =>
                              updateExamMeasurement(
                                'near',
                                eye,
                                'cyl',
                                e.target.value
                              )
                            }
                            placeholder="-0.50"
                            className="px-2 py-1.5 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                          />
                          <input
                            type="text"
                            value={visionExam.near?.[eye]?.axis || ''}
                            onChange={(e) =>
                              updateExamMeasurement(
                                'near',
                                eye,
                                'axis',
                                e.target.value
                              )
                            }
                            placeholder="90"
                            className="px-2 py-1.5 text-xs text-center bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#0f766e]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* معاينة صورة الفحص الملتقطة بالكاميرا */}
            {visionExam.examPhotoDataUrl && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={visionExam.examPhotoDataUrl}
                    alt="صورة فحص البصر الملتقطة"
                    className="w-16 h-16 object-cover rounded-lg border border-slate-300 bg-white"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[#0f2942]">
                      صورة فحص البصر جاهزة للحفظ
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      سيتم حفظ الصورة مع فاتورة الزبون وإمكانية عرضها من الجدول
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCameraOpen(true)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    إعادة التقاط
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVisionExam((prev) => ({
                        ...prev,
                        examPhotoDataUrl: '',
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-600 transition-colors cursor-pointer"
                  >
                    حذف الصورة
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* الملاحظات */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              الملاحظات (رقم الهاتف أو تفاصيل الاستلام)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: رقم الهاتف، موعد التسليم الساعة 5 عصراً..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          {/* زر الحفظ في نهاية النموذج */}
          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto sm:min-w-[220px] py-2.5 px-6 rounded-lg bg-[#0f2942] hover:bg-[#091b2d] text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {editingId ? (
                <>
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات</span>
                </>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  <span>إضافة للقائمة</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* جدول مبيعات اليوم */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#0f2942] tabular-nums">
              جدول مبيعات يوم{' '}
              <span className="text-[#0f766e]">{selectedDate}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              جميع الفواتير المسجلة في هذا اليوم مع المجموع الختامي والتسديد السريع
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadDailyPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'جاري التحميل...' : 'تحميل PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => onPrintDaily(daySales)}
              className="inline-flex items-center gap-2 bg-[#0f2942] hover:bg-[#091b2d] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-teal-300" />
              <span>طباعة تقرير اليوم</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 bg-[#0f766e] hover:bg-[#115e59] text-white px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تصدير إلى Excel (CSV)</span>
            </button>
          </div>
        </div>

        {daySales.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Receipt className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-slate-700 text-sm sm:text-base">
              لا توجد مبيعات مسجلة في هذا اليوم
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              يمكنك إضافة أول فاتورة من النموذج أعلاه أو اختيار تاريخ آخر من القائمة المنسدلة.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                  <th className="py-3 px-3 text-center whitespace-nowrap">ت</th>
                  <th className="py-3 px-3 whitespace-nowrap">اسم الزبون</th>
                  <th className="py-3 px-3 whitespace-nowrap">المادة</th>
                  <th className="py-3 px-3 whitespace-nowrap">سعر الإطار</th>
                  <th className="py-3 px-3 whitespace-nowrap">سعر العدسات</th>
                  <th className="py-3 px-3 whitespace-nowrap">المجموع</th>
                  <th className="py-3 px-3 whitespace-nowrap text-emerald-700">
                    الواصل
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap text-rose-700">
                    الباقي
                  </th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ البيع</th>
                  <th className="py-3 px-3 whitespace-nowrap">فحص البصر</th>
                  <th className="py-3 px-3 min-w-[150px]">الملاحظات</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">
                    إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm tabular-nums">
                {daySales.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3 text-center font-bold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-[#0f2942] whitespace-nowrap">
                      {s.customerName}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-semibold">
                      {s.material}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {formatIQD(s.framePrice)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      {formatIQD(s.lensPrice)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-extrabold text-[#0f2942]">
                      {formatIQD(s.total)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-extrabold text-emerald-700">
                      {formatIQD(s.paid)}
                    </td>
                    <td
                      className={`py-2.5 px-3 whitespace-nowrap font-extrabold ${
                        s.remaining > 0 ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    >
                      {formatIQD(s.remaining)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-500 text-xs">
                      {s.saleDate}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {hasVisionExamContent(s.visionExam) ? (
                        <button
                          type="button"
                          onClick={() => setViewingExamSale(s)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0f2942] text-xs font-bold transition-colors cursor-pointer"
                          title={formatVisionExamSummary(s.visionExam)}
                        >
                          {s.visionExam?.examPhotoDataUrl ? (
                            <Camera className="w-3.5 h-3.5 text-[#0f766e]" />
                          ) : (
                            <Eye className="w-3.5 h-3.5 text-[#0f766e]" />
                          )}
                          <span>عرض الفحص</span>
                        </button>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>
                    <td
                      className="py-2.5 px-3 text-xs text-slate-600 max-w-[200px] truncate"
                      title={s.notes}
                    >
                      {s.notes || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {s.remaining > 0 && (
                          <button
                            type="button"
                            onClick={() => onQuickPay(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                            title="تسديد سريع للمبلغ المتبقي"
                          >
                            <Banknote className="w-3.5 h-3.5" />
                            <span>تسديد سريع</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(s)}
                          className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                          title="تعديل"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSale(s)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-extrabold text-xs sm:text-sm tabular-nums">
                <tr>
                  <td colSpan={3} className="py-3.5 px-3 text-[#0f2942]">
                    المجموع الختامي للقائمة ({daySales.length} فاتورة)
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-[#0f2942]">
                    {formatIQD(totals.frame)}
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap text-[#0f2942]">
                    {formatIQD(totals.lens)}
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
                  <td colSpan={4} className="py-3.5 px-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* نافذة التقاط صورة فحص البصر بالكاميرا */}
      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(dataUrl) => {
          setVisionExam((prev) => ({ ...prev, examPhotoDataUrl: dataUrl }));
          onNotify('تم التقاط صورة فحص البصر وإرفاقها بنجاح.', 'success');
        }}
      />

      {/* نافذة عرض فحص البصر للزبون */}
      <VisionExamViewerModal
        sale={viewingExamSale}
        onClose={() => setViewingExamSale(null)}
        onNotify={onNotify}
      />
    </div>
  );
};
