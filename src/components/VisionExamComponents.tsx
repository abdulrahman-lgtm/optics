import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  FileDown,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { EyeMeasurement, SaleRecord, VisionExamRecord } from '../types';
import { downloadVisionExamPdf } from '../utils/pdfExport';

export function createEmptyEye(): EyeMeasurement {
  return { sph: '', cyl: '', axis: '' };
}

export function createEmptyVisionExam(): VisionExamRecord {
  return {
    distance: {
      right: createEmptyEye(),
      left: createEmptyEye(),
      ipd: '',
    },
    near: {
      right: createEmptyEye(),
      left: createEmptyEye(),
      add: '',
    },
    examPhotoDataUrl: '',
  };
}

function normalizeArabicDigits(str: string): string {
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return str
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/،/g, '.');
}

export function parseDiopterValue(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = normalizeArabicDigits(raw).trim().toLowerCase();
  if (!cleaned) return null;
  if (cleaned === 'plano' || cleaned === 'pl' || cleaned === '0') {
    return 0;
  }
  const normalized = cleaned.replace(/\s+/g, '');
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(normalized)) {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function formatDiopterValue(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  if (Math.abs(rounded) < 0.001) {
    return '0.00';
  }
  return rounded > 0 ? `+${rounded.toFixed(2)}` : rounded.toFixed(2);
}

export function computeNearFromDistanceAndAdd(
  distance: VisionExamRecord['distance'],
  addRaw?: string,
  treatEmptyDistanceAsPlano = false
): {
  right: EyeMeasurement;
  left: EyeMeasurement;
  usedPlanoFallback: boolean;
} | null {
  const addVal = parseDiopterValue(addRaw);
  if (addVal === null) return null;

  const hasEyeInput = (eye?: EyeMeasurement) =>
    Boolean(eye && (eye.sph.trim() || eye.cyl.trim() || eye.axis.trim()));

  const hasRight = hasEyeInput(distance?.right);
  const hasLeft = hasEyeInput(distance?.left);

  if (!hasRight && !hasLeft && !treatEmptyDistanceAsPlano) {
    return null;
  }

  const calcEye = (distEye?: EyeMeasurement): EyeMeasurement => {
    const eyeHasAny = hasEyeInput(distEye);
    if (!eyeHasAny && !treatEmptyDistanceAsPlano) {
      return createEmptyEye();
    }
    const distSphRaw = distEye?.sph.trim() || '';
    const distSph = distSphRaw ? parseDiopterValue(distSphRaw) : 0;
    if (distSph === null) {
      return {
        sph: distEye?.sph || '',
        cyl: distEye?.cyl || '',
        axis: distEye?.axis || '',
      };
    }
    return {
      sph: formatDiopterValue(distSph + addVal),
      cyl: distEye?.cyl || '',
      axis: distEye?.axis || '',
    };
  };

  return {
    right: calcEye(distance?.right),
    left: calcEye(distance?.left),
    usedPlanoFallback: !hasRight && !hasLeft && treatEmptyDistanceAsPlano,
  };
}

export function hasVisionExamContent(exam?: VisionExamRecord): boolean {
  if (!exam) return false;
  if (exam.examPhotoDataUrl) return true;
  const checkEye = (eye?: EyeMeasurement) =>
    Boolean(eye && (eye.sph.trim() || eye.cyl.trim() || eye.axis.trim()));
  if (
    exam.distance &&
    (checkEye(exam.distance.right) ||
      checkEye(exam.distance.left) ||
      Boolean(exam.distance.ipd?.trim()))
  ) {
    return true;
  }
  if (
    exam.near &&
    (checkEye(exam.near.right) ||
      checkEye(exam.near.left) ||
      Boolean(exam.near.add?.trim()))
  ) {
    return true;
  }
  return false;
}

export function hasVisionTextMeasurements(exam?: VisionExamRecord): boolean {
  if (!exam) return false;
  const checkEye = (eye?: EyeMeasurement) =>
    Boolean(eye && (eye.sph.trim() || eye.cyl.trim() || eye.axis.trim()));
  return Boolean(
    (exam.distance &&
      (checkEye(exam.distance.right) ||
        checkEye(exam.distance.left) ||
        exam.distance.ipd?.trim())) ||
      (exam.near &&
        (checkEye(exam.near.right) ||
          checkEye(exam.near.left) ||
          exam.near.add?.trim()))
  );
}

function formatEyeInline(eye?: EyeMeasurement): string {
  if (!eye) return '';
  const parts: string[] = [];
  if (eye.sph.trim()) parts.push(`SPH:${eye.sph.trim()}`);
  if (eye.cyl.trim()) parts.push(`CYL:${eye.cyl.trim()}`);
  if (eye.axis.trim()) parts.push(`AXIS:${eye.axis.trim()}`);
  return parts.join(' ');
}

export function formatVisionExamSummary(exam?: VisionExamRecord): string {
  if (!exam) return '';
  const sections: string[] = [];

  if (exam.distance) {
    const r = formatEyeInline(exam.distance.right);
    const l = formatEyeInline(exam.distance.left);
    const dParts: string[] = [];
    if (r) dParts.push(`R(${r})`);
    if (l) dParts.push(`L(${l})`);
    if (exam.distance.ipd?.trim())
      dParts.push(`IPD:${exam.distance.ipd.trim()}`);
    if (dParts.length > 0) sections.push(`بعيد: ${dParts.join(' | ')}`);
  }

  if (exam.near) {
    const r = formatEyeInline(exam.near.right);
    const l = formatEyeInline(exam.near.left);
    const nParts: string[] = [];
    if (r) nParts.push(`R(${r})`);
    if (l) nParts.push(`L(${l})`);
    if (exam.near.add?.trim()) nParts.push(`ADD:${exam.near.add.trim()}`);
    if (nParts.length > 0) sections.push(`قريب: ${nParts.join(' | ')}`);
  }

  if (exam.examPhotoDataUrl) {
    sections.push('صورة فحص مرفقة');
  }

  return sections.join(' — ');
}

export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1000;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

/* ================= 1. نافذة الكاميرا والتقاط صورة الفحص ================= */
interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string) => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setCameraError(null);
      setIsStarting(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setIsStarting(false);
        setCameraError(
          'المتصفح لا يدعم فتح الكاميرا مباشرة هنا. يمكنك استخدام زر اختيار صورة من الجهاز أدناه.'
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraError(
          'تعذر الوصول إلى الكاميرا. تأكد من منح إذن الكاميرا للمتصفح أو استخدم اختيار صورة من الجهاز.'
        );
      } finally {
        setIsStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (isOpen) {
      setCapturedUrl(null);
      startCamera(facingMode);
    } else {
      stopStream();
      setCapturedUrl(null);
      setCameraError(null);
    }
    return () => {
      stopStream();
    };
  }, [isOpen, facingMode, startCamera, stopStream]);

  if (!isOpen) return null;

  const handleSnapPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxWidth = 1000;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
    setCapturedUrl(dataUrl);
    stopStream();
  };

  const handleRetake = () => {
    setCapturedUrl(null);
    startCamera(facingMode);
  };

  const handleConfirm = () => {
    if (!capturedUrl) return;
    onCapture(capturedUrl);
    onClose();
  };

  const handleFallbackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      onCapture(dataUrl);
      onClose();
    } catch {
      setCameraError('تعذر قراءة ملف الصورة المختار.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-[1px] p-3 sm:p-5">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
        <div className="bg-[#0f2942] text-white px-5 py-3.5 flex items-center justify-between">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
            <Camera className="w-5 h-5 text-teal-300" />
            <span>التقاط صورة فحص البصر</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
            aria-label="إغلاق الكاميرا"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="relative bg-slate-950 rounded-xl overflow-hidden aspect-[4/3] flex items-center justify-center border border-slate-200">
            {capturedUrl ? (
              <img
                src={capturedUrl}
                alt="معاينة صورة فحص البصر"
                className="w-full h-full object-contain"
              />
            ) : cameraError ? (
              <div className="p-6 text-center text-slate-200 space-y-3 max-w-md">
                <Camera className="w-10 h-10 text-rose-400 mx-auto" />
                <p className="text-xs sm:text-sm leading-relaxed">
                  {cameraError}
                </p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className="w-full h-full object-cover"
                />
                {isStarting && (
                  <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center text-white text-xs sm:text-sm font-bold">
                    جاري تشغيل الكاميرا...
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {capturedUrl ? (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة الالتقاط</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>اعتماد الصورة</span>
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) =>
                        prev === 'environment' ? 'user' : 'environment'
                      )
                    }
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>تبديل الكاميرا</span>
                  </button>

                  <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer">
                    <Upload className="w-4 h-4 text-[#0f766e]" />
                    <span>اختيار صورة من الجهاز</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFallbackFile}
                      className="hidden"
                    />
                  </label>
                </div>

                {!cameraError && (
                  <button
                    type="button"
                    onClick={handleSnapPhoto}
                    disabled={isStarting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>التقاط الصورة</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= 2. نافذة عرض تفاصيل فحص البصر للمريض ================= */
interface VisionExamViewerModalProps {
  sale: SaleRecord | null;
  onClose: () => void;
  onNotify?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const VisionExamViewerModal: React.FC<VisionExamViewerModalProps> = ({
  sale,
  onClose,
  onNotify,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!sale || !sale.visionExam) return null;
  const exam = sale.visionExam;
  const hasText = hasVisionTextMeasurements(exam);

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadVisionExamPdf(sale);
      onNotify?.('تم تحميل بطاقة فحص البصر بصيغة PDF بنجاح.', 'success');
    } catch {
      onNotify?.('حدث خطأ أثناء إنشاء ملف PDF.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
        <div className="bg-[#0f2942] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
            <Eye className="w-5 h-5 text-teal-300" />
            <span>فحص البصر — {sale.customerName}</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'جاري التحميل...' : 'تحميل PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 border-b border-slate-200 pb-3 tabular-nums">
            <span>
              المادة: <strong className="text-[#0f2942]">{sale.material}</strong>
            </span>
            <span>
              تاريخ البيع:{' '}
              <strong className="text-[#0f2942]">{sale.saleDate}</strong>
            </span>
          </div>

          {hasText && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
              {/* فحص البعيد */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0f2942]">
                    فحص البعيد (Distance)
                  </span>
                  {exam.distance?.ipd && (
                    <span className="text-xs font-bold text-[#0f766e]">
                      IPD: {exam.distance.ipd}
                    </span>
                  )}
                </div>
                <table className="w-full text-center text-xs border-collapse" dir="ltr">
                  <thead>
                    <tr className="bg-slate-50/70 text-slate-500 border-b border-slate-200">
                      <th className="py-1.5 px-2">Eye</th>
                      <th className="py-1.5 px-2">SPH</th>
                      <th className="py-1.5 px-2">CYL</th>
                      <th className="py-1.5 px-2">AXIS</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-100">
                      <td className="py-2 px-2 font-extrabold text-[#0f2942]">
                        R (OD)
                      </td>
                      <td className="py-2 px-2">
                        {exam.distance?.right.sph || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.distance?.right.cyl || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.distance?.right.axis || '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-2 font-extrabold text-[#0f2942]">
                        L (OS)
                      </td>
                      <td className="py-2 px-2">
                        {exam.distance?.left.sph || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.distance?.left.cyl || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.distance?.left.axis || '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* فحص القريب */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0f2942]">
                    فحص القريب (Near)
                  </span>
                  {exam.near?.add && (
                    <span className="text-xs font-bold text-[#0f766e]">
                      ADD: {exam.near.add}
                    </span>
                  )}
                </div>
                <table className="w-full text-center text-xs border-collapse" dir="ltr">
                  <thead>
                    <tr className="bg-slate-50/70 text-slate-500 border-b border-slate-200">
                      <th className="py-1.5 px-2">Eye</th>
                      <th className="py-1.5 px-2">SPH</th>
                      <th className="py-1.5 px-2">CYL</th>
                      <th className="py-1.5 px-2">AXIS</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-slate-100">
                      <td className="py-2 px-2 font-extrabold text-[#0f2942]">
                        R (OD)
                      </td>
                      <td className="py-2 px-2">
                        {exam.near?.right.sph || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.near?.right.cyl || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.near?.right.axis || '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 px-2 font-extrabold text-[#0f2942]">
                        L (OS)
                      </td>
                      <td className="py-2 px-2">
                        {exam.near?.left.sph || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.near?.left.cyl || '—'}
                      </td>
                      <td className="py-2 px-2">
                        {exam.near?.left.axis || '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {exam.examPhotoDataUrl && (
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#0f2942]">
                صورة ورقة / جهاز فحص البصر الملتقطة:
              </p>
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 p-2">
                <img
                  src={exam.examPhotoDataUrl}
                  alt={`فحص البصر للزبون ${sale.customerName}`}
                  className="max-h-[420px] w-full object-contain mx-auto rounded-lg"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
