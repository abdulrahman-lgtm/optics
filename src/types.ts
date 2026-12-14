export type MaterialCategory = 'إطار' | 'عدسات' | 'نظارة كاملة' | 'أخرى';

export interface MaterialItem {
  id: string;
  name: string;
  category: MaterialCategory;
  wholesale: number;
  selling: number;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  date: string;
  note: string;
}

export interface EyeMeasurement {
  sph: string;
  cyl: string;
  axis: string;
}

export interface VisionExamRecord {
  distance?: {
    right: EyeMeasurement;
    left: EyeMeasurement;
    ipd?: string;
  };
  near?: {
    right: EyeMeasurement;
    left: EyeMeasurement;
    add?: string;
  };
  examPhotoDataUrl?: string;
}

export interface SaleRecord {
  id: string;
  customerName: string;
  material: string;
  framePrice: number;
  lensPrice: number;
  total: number;
  paid: number;
  remaining: number;
  saleDate: string;
  notes: string;
  hadDebt: boolean;
  payments: PaymentRecord[];
  visionExam?: VisionExamRecord;
}

export interface ExternalExamRecord {
  id: string;
  patientName: string;
  fee: number;
  examDate: string;
  notes: string;
}

export type ActiveTab =
  | 'daily'
  | 'materials'
  | 'debts'
  | 'paid_debts'
  | 'external_exams';

export type DebtFilterMode = 'unpaid' | 'all';

export interface PaidDebtEntry {
  paymentId: string;
  saleId: string;
  customerName: string;
  material: string;
  saleDate: string;
  paymentDate: string;
  paidAmount: number;
  invoiceTotal: number;
  invoicePaidTotal: number;
  invoiceRemaining: number;
  isFullySettled: boolean;
  note: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface PrintReportPayload {
  type: 'daily' | 'debts' | 'materials' | 'paid_debts' | 'external_exams';
  title: string;
  subtitle: string;
  dateLabel: string;
  sales: SaleRecord[];
  totals: {
    frame: number;
    lens: number;
    total: number;
    paid: number;
    remaining: number;
  };
  materials?: MaterialItem[];
  materialsTotals?: {
    wholesale: number;
    selling: number;
    profit: number;
  };
  paidDebtsItems?: PaidDebtEntry[];
  paidDebtsTotals?: {
    paidAmount: number;
    invoiceTotal: number;
    invoiceRemaining: number;
    settledCount: number;
  };
  externalExams?: ExternalExamRecord[];
  externalExamsTotals?: {
    count: number;
    totalFee: number;
  };
}
