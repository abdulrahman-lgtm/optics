import { MaterialCategory, MaterialItem, SaleRecord } from '../types';

export const STORAGE_SALES_KEY = 'alnahrain_optics_sales_v1';
export const STORAGE_MATERIALS_KEY = 'alnahrain_optics_materials_v1';
export const STORAGE_EXTERNAL_EXAMS_KEY = 'alnahrain_optics_external_exams_v1';
export const DEFAULT_EXTERNAL_EXAM_FEE = 5000;

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'إطار',
  'عدسات',
  'نظارة كاملة',
  'أخرى',
];

export const DEFAULT_MATERIALS: MaterialItem[] = [
  { id: 'mat-1',  name: 'اطار فقط',          category: 'إطار',         wholesale: 10000, selling: 20000 },
  { id: 'mat-2',  name: 'عدسات ملتي',        category: 'عدسات',        wholesale: 8000,  selling: 15000 },
  { id: 'mat-3',  name: 'عدسات بلوكات',      category: 'عدسات',        wholesale: 12000, selling: 25000 },
  { id: 'mat-4',  name: 'عدسات فوتو',        category: 'عدسات',        wholesale: 15000, selling: 30000 },
  { id: 'mat-5',  name: 'عدسات فوتوبلوكات',  category: 'عدسات',        wholesale: 20000, selling: 40000 },
  { id: 'mat-6',  name: 'نظارة ملتي',        category: 'نظارة كاملة',  wholesale: 18000, selling: 35000 },
  { id: 'mat-7',  name: 'نظارة بلوكات',      category: 'نظارة كاملة',  wholesale: 22000, selling: 45000 },
  { id: 'mat-8',  name: 'نظارة فوتو',        category: 'نظارة كاملة',  wholesale: 25000, selling: 50000 },
  { id: 'mat-9',  name: 'نظارة فوتوبلوكات',  category: 'نظارة كاملة',  wholesale: 30000, selling: 60000 },
  { id: 'mat-10', name: 'عدسات لاصقة',       category: 'عدسات',        wholesale: 10000, selling: 20000 },
  { id: 'mat-11', name: 'نظارة فيريلوكس',    category: 'نظارة كاملة',  wholesale: 45000, selling: 85000 },
  { id: 'mat-12', name: 'نظارة بايفوكال',    category: 'نظارة كاملة',  wholesale: 28000, selling: 55000 },
  { id: 'mat-13', name: 'اكسسوارات',         category: 'أخرى',         wholesale: 3000,  selling: 7000  },
  { id: 'mat-14', name: 'نظارة جلاتين',      category: 'نظارة كاملة',  wholesale: 8000,  selling: 15000 },
  { id: 'mat-15', name: 'قناع واقي',         category: 'أخرى',         wholesale: 5000,  selling: 10000 },
  { id: 'mat-16', name: 'عدسة لوكه',         category: 'عدسات',        wholesale: 12000, selling: 25000 },
];

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateISO(dateStr: string, deltaDays: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return getTodayISO();
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  dt.setDate(dt.getDate() + deltaDays);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIQD(amount: number): string {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('en-US')} د.ع`;
}

export function inferCategoryFromName(name: string): MaterialCategory {
  const n = name.trim();
  if (n.includes('اطار') || n.includes('إطار')) return 'إطار';
  if (n.includes('عدس')) return 'عدسات';
  if (n.includes('نظارة')) return 'نظارة كاملة';
  return 'أخرى';
}

export function getSmartPricesForMaterial(material: MaterialItem): {
  framePrice: number;
  lensPrice: number;
  hint: string;
} {
  const selling = Math.max(0, Number(material.selling) || 0);
  switch (material.category) {
    case 'إطار':
      return {
        framePrice: selling,
        lensPrice: 0,
        hint: 'تعبئة تلقائية: سعر الإطار',
      };
    case 'عدسات':
      return {
        framePrice: 0,
        lensPrice: selling,
        hint: 'تعبئة تلقائية: سعر العدسات',
      };
    case 'نظارة كاملة': {
      // Split cleanly ~40% frame / ~60% lens rounded to nearest 1,000 IQD so sum equals selling price
      const frame = selling >= 2000 ? Math.round((selling * 0.4) / 1000) * 1000 : 0;
      const lens = Math.max(0, selling - frame);
      return {
        framePrice: frame,
        lensPrice: lens,
        hint: 'تعبئة تلقائية: إطار + عدسات (نظارة كاملة)',
      };
    }
    case 'أخرى':
    default:
      return {
        framePrice: selling,
        lensPrice: 0,
        hint: 'تعبئة تلقائية: سعر المادة في حقل الإطار (قابل للتعديل)',
      };
  }
}

export function createInitialDemoSales(today: string): SaleRecord[] {
  return [
    {
      id: 'sale-demo-1',
      customerName: 'أحمد كريم الدليمي',
      material: 'نظارة فوتوبلوكات',
      framePrice: 25000,
      lensPrice: 35000,
      total: 60000,
      paid: 60000,
      remaining: 0,
      saleDate: today,
      notes: 'R: -1.25 / L: -1.50 — تسليم فوري',
      hadDebt: false,
      payments: [],
    },
    {
      id: 'sale-demo-2',
      customerName: 'سارة علي الجميلي',
      material: 'نظارة بلوكات',
      framePrice: 20000,
      lensPrice: 25000,
      total: 45000,
      paid: 25000,
      remaining: 20000,
      saleDate: today,
      notes: 'دفعة أولى والباقي عند الاستلام غداً',
      hadDebt: true,
      payments: [],
    },
    {
      id: 'sale-demo-3',
      customerName: 'مصطفى حسن العاني',
      material: 'نظارة فيريلوكس',
      framePrice: 30000,
      lensPrice: 55000,
      total: 85000,
      paid: 55000,
      remaining: 30000,
      saleDate: today,
      notes: 'عدسات قراءة ومسافات — مع علبة فاخرة',
      hadDebt: true,
      payments: [
        {
          id: 'pay-demo-1',
          amount: 15000,
          date: today,
          note: 'دفعة تسديد أولى نقداً',
        },
      ],
    },
  ];
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const esc = (val: string | number) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv =
    '\uFEFF' +
    [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join(
      '\r\n'
    );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
