import React, { useState } from 'react';
import {
  Boxes,
  FileDown,
  Pencil,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatIQD, getTodayISO, MATERIAL_CATEGORIES } from '../data/defaults';
import { MaterialCategory, MaterialItem } from '../types';
import { downloadReportPdf } from '../utils/pdfExport';

interface MaterialsViewProps {
  materials: MaterialItem[];
  onAddMaterial: (mat: Omit<MaterialItem, 'id'>) => void;
  onUpdateMaterial: (id: string, mat: Omit<MaterialItem, 'id'>) => void;
  onDeleteMaterial: (mat: MaterialItem) => void;
  onPrintMaterials: (filteredMaterials: MaterialItem[]) => void;
  onNotify: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const MaterialsView: React.FC<MaterialsViewProps> = ({
  materials,
  onAddMaterial,
  onUpdateMaterial,
  onDeleteMaterial,
  onPrintMaterials,
  onNotify,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('نظارة كاملة');
  const [wholesale, setWholesale] = useState('');
  const [selling, setSelling] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const numWholesale = Math.max(0, Number(wholesale) || 0);
  const numSelling = Math.max(0, Number(selling) || 0);
  const previewProfit = numSelling - numWholesale;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('نظارة كاملة');
    setWholesale('');
    setSelling('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      onNotify('يرجى إدخال اسم المادة.', 'error');
      return;
    }

    if (!editingId) {
      const duplicate = materials.some(
        (m) => m.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) {
        onNotify('هذه المادة موجودة مسبقاً في القائمة.', 'error');
        return;
      }
      onAddMaterial({
        name: trimmed,
        category,
        wholesale: numWholesale,
        selling: numSelling,
      });
    } else {
      onUpdateMaterial(editingId, {
        name: trimmed,
        category,
        wholesale: numWholesale,
        selling: numSelling,
      });
    }

    resetForm();
  };

  const startEdit = (mat: MaterialItem) => {
    setEditingId(mat.id);
    setName(mat.name);
    setCategory(mat.category);
    setWholesale(String(mat.wholesale));
    setSelling(String(mat.selling));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filtered = materials.filter((m) => {
    const matchesSearch =
      !searchQuery.trim() ||
      m.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesCategory =
      categoryFilter === 'الكل' || m.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const handleDownloadMaterialsPdf = async () => {
    if (filtered.length === 0) {
      onNotify('لا توجد مواد في العرض الحالي لتصديرها إلى PDF.', 'error');
      return;
    }
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const materialsTotals = filtered.reduce(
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
      await downloadReportPdf({
        type: 'materials',
        title: 'تقرير قائمة المواد والأسعار',
        subtitle:
          categoryFilter === 'الكل'
            ? 'كشف جميع المواد وأسعار الجملة والبيع وهامش الربح'
            : `كشف مواد تصنيف: ${categoryFilter}`,
        dateLabel: getTodayISO(),
        sales: [],
        totals: { frame: 0, lens: 0, total: 0, paid: 0, remaining: 0 },
        materials: filtered,
        materialsTotals,
      });
      onNotify('تم تحميل تقرير المواد والأسعار بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* نموذج إضافة / تعديل مادة */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0f2942] flex items-center gap-2">
            {editingId ? (
              <>
                <Pencil className="w-4 h-4 text-amber-600" />
                <span>تعديل المادة: {name}</span>
              </>
            ) : (
              <>
                <Boxes className="w-4 h-4 text-[#0f766e]" />
                <span>إضافة مادة جديدة وتحديد الأسعار والتصنيف</span>
              </>
            )}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>إلغاء التعديل</span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              اسم المادة <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: نظارة فوتوبلوكات"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              التصنيف <span className="text-rose-600">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-[#0f2942] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            >
              {MATERIAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              سعر الجملة (د.ع) <span className="text-rose-600">*</span>
            </label>
            <input
              type="number"
              required
              min="0"
              step="any"
              value={wholesale}
              onChange={(e) => setWholesale(e.target.value)}
              placeholder="0"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5 gap-1">
              <label className="text-xs font-bold text-slate-700">
                سعر البيع (د.ع) <span className="text-rose-600">*</span>
              </label>
              {(wholesale !== '' || selling !== '') && (
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    previewProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  ربح: {formatIQD(previewProfit)}
                </span>
              )}
            </div>
            <input
              type="number"
              required
              min="0"
              step="any"
              value={selling}
              onChange={(e) => setSelling(e.target.value)}
              placeholder="0"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
            />
          </div>

          <div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{editingId ? 'حفظ التعديلات' : 'حفظ المادة'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* جدول المواد والأسعار */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[#0f2942]">
              قائمة المواد وأسعار الجملة والبيع
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              إجمالي المواد المسجلة: <strong>{materials.length}</strong> مادة ·
              المعروض: <strong>{filtered.length}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {['الكل', ...MATERIAL_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-white text-[#0f2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المادة..."
                className="w-full pr-9 pl-3.5 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadMaterialsPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'جاري التحميل...' : 'تحميل PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => onPrintMaterials(filtered)}
              className="inline-flex items-center gap-1.5 bg-[#0f2942] hover:bg-[#091b2d] text-white px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 text-teal-300" />
              <span>طباعة القائمة</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-extrabold text-slate-600">
                <th className="py-3 px-4 text-center w-14">ت</th>
                <th className="py-3 px-4">اسم المادة</th>
                <th className="py-3 px-4 whitespace-nowrap">التصنيف</th>
                <th className="py-3 px-4 whitespace-nowrap">سعر الجملة</th>
                <th className="py-3 px-4 whitespace-nowrap">سعر البيع</th>
                <th className="py-3 px-4 whitespace-nowrap">
                  هامش الربح المتوقع
                </th>
                <th className="py-3 px-4 text-center whitespace-nowrap">
                  إجراءات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-slate-500 text-xs sm:text-sm"
                  >
                    لا توجد مواد مطابقة لمعايير البحث الحالية.
                  </td>
                </tr>
              ) : (
                filtered.map((m, idx) => {
                  const profit =
                    (Number(m.selling) || 0) - (Number(m.wholesale) || 0);
                  return (
                    <tr
                      key={m.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4 text-center font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#0f2942]">
                        {m.name}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-slate-600">
                        {m.category}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-semibold">
                        {formatIQD(m.wholesale)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[#0f766e] font-extrabold">
                        {formatIQD(m.selling)}
                      </td>
                      <td
                        className={`py-3 px-4 whitespace-nowrap font-extrabold ${
                          profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {formatIQD(profit)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(m)}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                            title="تعديل"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMaterial(m)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
