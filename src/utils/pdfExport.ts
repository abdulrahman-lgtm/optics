import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { formatIQD, getTodayISO } from '../data/defaults';
import { PrintReportPayload, SaleRecord } from '../types';
import {
  formatVisionExamSummary,
  hasVisionTextMeasurements,
} from '../components/VisionExamComponents';

function escapeHtml(str: string | number): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildReportBodyHtml(report: PrintReportPayload): string {
  const isDaily = report.type === 'daily';
  const isMaterials = report.type === 'materials';
  const isPaidDebts = report.type === 'paid_debts';
  const isExternalExams = report.type === 'external_exams';
  const count = isMaterials
    ? (report.materials || []).length
    : isPaidDebts
    ? (report.paidDebtsItems || []).length
    : isExternalExams
    ? (report.externalExams || []).length
    : report.sales.length;

  let tableHtml = '';
  let summaryHtml = '';

  if (isExternalExams) {
    const exams = report.externalExams || [];
    const eTotals = report.externalExamsTotals || {
      count: exams.length,
      totalFee: exams.reduce((s, item) => s + (Number(item.fee) || 0), 0),
    };

    const rowsHtml = exams
      .map(
        (item, idx) => `<tr>
          <td style="text-align:center">${idx + 1}</td>
          <td><strong>${escapeHtml(item.patientName)}</strong></td>
          <td style="color:#047857"><strong>${escapeHtml(formatIQD(item.fee))}</strong></td>
          <td>${escapeHtml(item.examDate)}</td>
          <td>${escapeHtml(item.notes || '—')}</td>
        </tr>`
      )
      .join('');

    tableHtml = `<table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center">ت</th>
          <th>اسم المريض</th>
          <th>سعر الفحص</th>
          <th>تاريخ الفحص</th>
          <th>الملاحظات</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="2">المجموع الكلي للقائمة (${exams.length} مريض)</td>
          <td style="color:#047857">${escapeHtml(formatIQD(eTotals.totalFee))}</td>
          <td colspan="2">التاريخ: ${escapeHtml(report.dateLabel)}</td>
        </tr>
      </tfoot>
    </table>`;

    summaryHtml = `<div class="summary">
      <div>عدد مرضى الفحص الخارجي: <strong>${exams.length}</strong></div>
      <div style="color:#047857">إجمالي مبالغ الفحص الخارجي: <strong>${escapeHtml(formatIQD(eTotals.totalFee))}</strong></div>
    </div>`;
  } else if (isPaidDebts) {
    const items = report.paidDebtsItems || [];
    const pTotals = report.paidDebtsTotals || {
      paidAmount: 0,
      invoiceTotal: 0,
      invoiceRemaining: 0,
      settledCount: 0,
    };

    const rowsHtml = items
      .map((item, idx) => {
        const statusText = item.isFullySettled
          ? 'مسدد بالكامل'
          : `متبقي: ${formatIQD(item.invoiceRemaining)}`;
        return `<tr>
          <td style="text-align:center">${idx + 1}</td>
          <td><strong>${escapeHtml(item.customerName)}</strong></td>
          <td>${escapeHtml(item.material)}</td>
          <td>${escapeHtml(item.saleDate)}</td>
          <td><strong>${escapeHtml(item.paymentDate)}</strong></td>
          <td style="color:#047857"><strong>${escapeHtml(formatIQD(item.paidAmount))}</strong></td>
          <td>${escapeHtml(formatIQD(item.invoiceTotal))}</td>
          <td style="color:${item.isFullySettled ? '#047857' : '#be123c'}"><strong>${escapeHtml(statusText)}</strong></td>
          <td>${escapeHtml(item.note || '—')}</td>
        </tr>`;
      })
      .join('');

    tableHtml = `<table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center">ت</th>
          <th>اسم الزبون</th>
          <th>المادة</th>
          <th>تاريخ البيع</th>
          <th>تاريخ التسديد</th>
          <th>المبلغ المسدد</th>
          <th>إجمالي الفاتورة</th>
          <th>الحالة / المتبقي</th>
          <th>ملاحظات التسديد</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="5">المجموع الكلي (${items.length} عملية تسديد)</td>
          <td style="color:#047857">${escapeHtml(formatIQD(pTotals.paidAmount))}</td>
          <td colspan="3">الفواتير المسددة بالكامل: ${pTotals.settledCount}</td>
        </tr>
      </tfoot>
    </table>`;

    summaryHtml = `<div class="summary">
      <div>عدد عمليات التسديد: <strong>${items.length}</strong></div>
      <div style="color:#047857">إجمالي المبالغ المسددة: <strong>${escapeHtml(formatIQD(pTotals.paidAmount))}</strong></div>
      <div>فواتير مسددة بالكامل: <strong>${pTotals.settledCount}</strong></div>
    </div>`;
  } else if (isMaterials) {
    const mats = report.materials || [];
    const mTotals = report.materialsTotals || {
      wholesale: 0,
      selling: 0,
      profit: 0,
    };

    const rowsHtml = mats
      .map((m, idx) => {
        const profit = (Number(m.selling) || 0) - (Number(m.wholesale) || 0);
        return `<tr>
          <td style="text-align:center">${idx + 1}</td>
          <td><strong>${escapeHtml(m.name)}</strong></td>
          <td>${escapeHtml(m.category)}</td>
          <td>${escapeHtml(formatIQD(m.wholesale))}</td>
          <td style="color:#0f766e"><strong>${escapeHtml(formatIQD(m.selling))}</strong></td>
          <td style="color:${profit >= 0 ? '#047857' : '#be123c'}"><strong>${escapeHtml(formatIQD(profit))}</strong></td>
        </tr>`;
      })
      .join('');

    tableHtml = `<table>
      <thead>
        <tr>
          <th style="width:40px;text-align:center">ت</th>
          <th>اسم المادة</th>
          <th>التصنيف</th>
          <th>سعر الجملة</th>
          <th>سعر البيع</th>
          <th>هامش الربح المتوقع</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="3">المجموع (${mats.length} مادة)</td>
          <td>${escapeHtml(formatIQD(mTotals.wholesale))}</td>
          <td style="color:#0f766e">${escapeHtml(formatIQD(mTotals.selling))}</td>
          <td style="color:#047857">${escapeHtml(formatIQD(mTotals.profit))}</td>
        </tr>
      </tfoot>
    </table>`;

    summaryHtml = `<div class="summary">
      <div>عدد المواد: <strong>${mats.length}</strong></div>
      <div>مجموع أسعار الجملة: <strong>${escapeHtml(formatIQD(mTotals.wholesale))}</strong></div>
      <div style="color:#0f766e">مجموع أسعار البيع: <strong>${escapeHtml(formatIQD(mTotals.selling))}</strong></div>
      <div style="color:#047857">إجمالي هامش الربح: <strong>${escapeHtml(formatIQD(mTotals.profit))}</strong></div>
    </div>`;
  } else if (isDaily) {
    const rowsHtml = report.sales
      .map((s, idx) => {
        const examAndNotes =
          [formatVisionExamSummary(s.visionExam), s.notes]
            .filter(Boolean)
            .join(' · ') || '—';
        return `<tr>
          <td style="text-align:center">${idx + 1}</td>
          <td><strong>${escapeHtml(s.customerName)}</strong></td>
          <td>${escapeHtml(s.material)}</td>
          <td>${escapeHtml(formatIQD(s.framePrice))}</td>
          <td>${escapeHtml(formatIQD(s.lensPrice))}</td>
          <td><strong>${escapeHtml(formatIQD(s.total))}</strong></td>
          <td style="color:#047857"><strong>${escapeHtml(formatIQD(s.paid))}</strong></td>
          <td style="color:#be123c"><strong>${escapeHtml(formatIQD(s.remaining))}</strong></td>
          <td>${escapeHtml(s.saleDate)}</td>
          <td>${escapeHtml(examAndNotes)}</td>
        </tr>`;
      })
      .join('');

    tableHtml = `<table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center">ت</th>
          <th>اسم الزبون</th>
          <th>المادة</th>
          <th>سعر الإطار</th>
          <th>سعر العدسات</th>
          <th>المجموع</th>
          <th>الواصل</th>
          <th>الباقي</th>
          <th>تاريخ البيع</th>
          <th>الملاحظات</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="3">المجموع الكلي للقائمة</td>
          <td>${escapeHtml(formatIQD(report.totals.frame))}</td>
          <td>${escapeHtml(formatIQD(report.totals.lens))}</td>
          <td>${escapeHtml(formatIQD(report.totals.total))}</td>
          <td style="color:#047857">${escapeHtml(formatIQD(report.totals.paid))}</td>
          <td style="color:#be123c">${escapeHtml(formatIQD(report.totals.remaining))}</td>
          <td colspan="2"></td>
        </tr>
      </tfoot>
    </table>`;

    summaryHtml = `<div class="summary">
      <div>إجمالي المبيعات: <strong>${escapeHtml(formatIQD(report.totals.total))}</strong></div>
      <div style="color:#047857">مجموع الواصل: <strong>${escapeHtml(formatIQD(report.totals.paid))}</strong></div>
      <div style="color:#be123c">مجموع المتبقي: <strong>${escapeHtml(formatIQD(report.totals.remaining))}</strong></div>
    </div>`;
  } else {
    const rowsHtml = report.sales
      .map((s, idx) => {
        const payText =
          s.payments && s.payments.length > 0
            ? s.payments
                .map(
                  (p) =>
                    `${formatIQD(p.amount)} (${p.date}${p.note ? ' - ' + p.note : ''})`
                )
                .join(' | ')
            : 'لا توجد تسديدات لاحقة';
        return `<tr>
          <td style="text-align:center">${idx + 1}</td>
          <td><strong>${escapeHtml(s.customerName)}</strong></td>
          <td>${escapeHtml(s.material)}</td>
          <td>${escapeHtml(s.saleDate)}</td>
          <td>${escapeHtml(formatIQD(s.total))}</td>
          <td style="color:#047857"><strong>${escapeHtml(formatIQD(s.paid))}</strong></td>
          <td style="color:#be123c"><strong>${escapeHtml(formatIQD(s.remaining))}</strong></td>
          <td>${escapeHtml(payText)}</td>
        </tr>`;
      })
      .join('');

    tableHtml = `<table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center">ت</th>
          <th>اسم الزبون</th>
          <th>المادة</th>
          <th>تاريخ البيع</th>
          <th>المجموع الكلي</th>
          <th>الواصل الكلي</th>
          <th>الباقي</th>
          <th>سجل وتواريخ التسديدات السابقة</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="4">المجموع الكلي</td>
          <td>${escapeHtml(formatIQD(report.totals.total))}</td>
          <td style="color:#047857">${escapeHtml(formatIQD(report.totals.paid))}</td>
          <td style="color:#be123c">${escapeHtml(formatIQD(report.totals.remaining))}</td>
          <td></td>
        </tr>
      </tfoot>
    </table>`;

    summaryHtml = `<div class="summary">
      <div>إجمالي المبيعات: <strong>${escapeHtml(formatIQD(report.totals.total))}</strong></div>
      <div style="color:#047857">مجموع الواصل: <strong>${escapeHtml(formatIQD(report.totals.paid))}</strong></div>
      <div style="color:#be123c">مجموع المتبقي: <strong>${escapeHtml(formatIQD(report.totals.remaining))}</strong></div>
    </div>`;
  }

  return `
    <style>
      .pdf-root { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #0f172a; direction: rtl; background: #ffffff; }
      .pdf-root * { box-sizing: border-box; }
      .pdf-root .header { display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #0f2942; padding-bottom:12px; margin-bottom:16px; gap:16px; }
      .pdf-root .header h1 { margin:0; font-size:20px; font-weight:800; color:#0f2942; }
      .pdf-root .header p { margin:4px 0 0; font-size:12px; color:#475569; }
      .pdf-root table { width:100%; border-collapse:collapse; font-size:12px; }
      .pdf-root th, .pdf-root td { border:1px solid #cbd5e1; padding:7px 9px; text-align:right; vertical-align:middle; }
      .pdf-root th { background:#f1f5f9; font-weight:700; color:#0f2942; }
      .pdf-root tfoot td { background:#e2e8f0; font-weight:800; }
      .pdf-root .summary { margin-top:16px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px; padding:10px 14px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; font-size:13px; }
    </style>
    <div class="pdf-root">
      <div class="header">
        <div>
          <h1>عوينات النهرين — ${escapeHtml(report.title)}</h1>
          <p>${escapeHtml(report.subtitle)}</p>
        </div>
        <div style="text-align:left; font-size:11px; color:#475569; flex-shrink:0;">
          <div>تاريخ الإصدار: ${escapeHtml(getTodayISO())}</div>
          <div>عدد السجلات: <strong>${count}</strong></div>
        </div>
      </div>
      ${tableHtml}
      ${summaryHtml}
    </div>
  `;
}

export function buildStandaloneReportHtml(report: PrintReportPayload): string {
  const bodyHtml = buildReportBodyHtml(report);
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>عوينات النهرين — ${escapeHtml(report.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #0f172a; margin: 20px; background:#fff; }
  .no-print-bar { margin-bottom:16px; display:flex; gap:10px; }
  .btn { padding:8px 16px; border:none; border-radius:8px; font-family:inherit; font-weight:700; cursor:pointer; background:#0f2942; color:#fff; }
  @media print { .no-print-bar { display:none; } body { margin:0; } }
</style>
</head>
<body>
  <div class="no-print-bar">
    <button class="btn" onclick="window.print()">طباعة التقرير</button>
  </div>
  ${bodyHtml}
  <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 250); });<\/script>
</body>
</html>`;
}

async function renderHtmlToPdfFile(
  innerHtml: string,
  filename: string,
  orientation: 'landscape' | 'portrait' = 'landscape'
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const containerWidth = orientation === 'landscape' ? 1060 : 750;
  const wrapper = document.createElement('div');
  wrapper.setAttribute('dir', 'rtl');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-99999px';
  wrapper.style.top = '0';
  wrapper.style.width = `${containerWidth}px`;
  wrapper.style.background = '#ffffff';
  wrapper.style.padding = '24px';
  wrapper.style.boxSizing = 'border-box';
  wrapper.style.zIndex = '-1';
  wrapper.innerHTML = innerHtml;
  document.body.appendChild(wrapper);

  try {
    // Wait for any embedded images (such as vision exam photos)
    const imgs = Array.from(wrapper.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
        });
      })
    );

    const wrapperRect = wrapper.getBoundingClientRect();
    const breakBottoms = Array.from(
      wrapper.querySelectorAll('tr, .pdf-break-block')
    )
      .map((el) => Math.round(el.getBoundingClientRect().bottom - wrapperRect.top))
      .filter((y) => y > 0)
      .sort((a, b) => a - b);

    const scale = 2;
    const canvas = await html2canvas(wrapper, {
      scale,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });

    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();
    const pageHeightMm = pdf.internal.pageSize.getHeight();
    const marginMm = 10;
    const usableWidthMm = pageWidthMm - marginMm * 2;
    const usableHeightMm = pageHeightMm - marginMm * 2;

    const pxPerMm = canvas.width / usableWidthMm;
    const maxSliceHeightPx = Math.floor(usableHeightMm * pxPerMm);

    let currentY = 0;
    let pageIndex = 0;

    while (currentY < canvas.height) {
      let targetEndY = Math.min(currentY + maxSliceHeightPx, canvas.height);

      // Snap cut boundary to the bottom of the last complete table row/block so rows are never sliced in half
      if (targetEndY < canvas.height && breakBottoms.length > 0) {
        const scaledBottoms = breakBottoms.map((y) => Math.round(y * scale));
        const candidate = scaledBottoms
          .filter((y) => y > currentY + 40 && y <= targetEndY)
          .pop();
        if (candidate && candidate > currentY + 40) {
          targetEndY = candidate;
        }
      }

      const sliceHeight = targetEndY - currentY;
      if (sliceHeight <= 0) break;

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceHeight;
      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          currentY,
          canvas.width,
          sliceHeight,
          0,
          0,
          canvas.width,
          sliceHeight
        );
      }

      if (pageIndex > 0) {
        pdf.addPage();
      }

      const sliceDataUrl = sliceCanvas.toDataURL('image/png');
      const sliceHeightMm = sliceHeight / pxPerMm;
      pdf.addImage(
        sliceDataUrl,
        'PNG',
        marginMm,
        marginMm,
        usableWidthMm,
        sliceHeightMm
      );

      currentY = targetEndY;
      pageIndex++;
    }

    pdf.save(filename);
  } finally {
    document.body.removeChild(wrapper);
  }
}

export async function downloadReportPdf(
  report: PrintReportPayload
): Promise<void> {
  const html = buildReportBodyHtml(report);
  const safeDate = (report.dateLabel || getTodayISO()).replace(/[^\w\u0600-\u06FF-]+/g, '_');
  const prefixMap: Record<PrintReportPayload['type'], string> = {
    daily: 'تقرير_مبيعات_عوينات_النهرين',
    debts: 'تقرير_ديون_عوينات_النهرين',
    materials: 'تقرير_مواد_عوينات_النهرين',
    paid_debts: 'تقرير_الديون_المسددة_عوينات_النهرين',
    external_exams: 'تقرير_الفحص_الخارجي_عوينات_النهرين',
  };
  await renderHtmlToPdfFile(
    html,
    `${prefixMap[report.type]}_${safeDate}.pdf`,
    'landscape'
  );
}

export async function downloadVisionExamPdf(sale: SaleRecord): Promise<void> {
  const ex = sale.visionExam;
  if (!ex) return;
  const hasText = hasVisionTextMeasurements(ex);

  const textGridHtml = hasText
    ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px;">
        <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
          <div style="background:#f8fafc;padding:8px 12px;border-bottom:1px solid #cbd5e1;display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12px;color:#0f2942;">فحص البعيد (Distance)</strong>
            ${ex.distance?.ipd ? `<span style="font-size:11px;font-weight:700;color:#0f766e;">IPD: ${escapeHtml(ex.distance.ipd)}</span>` : ''}
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;direction:ltr;text-align:center;">
            <thead><tr style="background:#f1f5f9;"><th>Eye</th><th>SPH</th><th>CYL</th><th>AXIS</th></tr></thead>
            <tbody>
              <tr>
                <td><strong>R (OD)</strong></td>
                <td>${escapeHtml(ex.distance?.right.sph || '—')}</td>
                <td>${escapeHtml(ex.distance?.right.cyl || '—')}</td>
                <td>${escapeHtml(ex.distance?.right.axis || '—')}</td>
              </tr>
              <tr>
                <td><strong>L (OS)</strong></td>
                <td>${escapeHtml(ex.distance?.left.sph || '—')}</td>
                <td>${escapeHtml(ex.distance?.left.cyl || '—')}</td>
                <td>${escapeHtml(ex.distance?.left.axis || '—')}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
          <div style="background:#f8fafc;padding:8px 12px;border-bottom:1px solid #cbd5e1;display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12px;color:#0f2942;">فحص القريب (Near)</strong>
            ${ex.near?.add ? `<span style="font-size:11px;font-weight:700;color:#0f766e;">ADD: ${escapeHtml(ex.near.add)}</span>` : ''}
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;direction:ltr;text-align:center;">
            <thead><tr style="background:#f1f5f9;"><th>Eye</th><th>SPH</th><th>CYL</th><th>AXIS</th></tr></thead>
            <tbody>
              <tr>
                <td><strong>R (OD)</strong></td>
                <td>${escapeHtml(ex.near?.right.sph || '—')}</td>
                <td>${escapeHtml(ex.near?.right.cyl || '—')}</td>
                <td>${escapeHtml(ex.near?.right.axis || '—')}</td>
              </tr>
              <tr>
                <td><strong>L (OS)</strong></td>
                <td>${escapeHtml(ex.near?.left.sph || '—')}</td>
                <td>${escapeHtml(ex.near?.left.cyl || '—')}</td>
                <td>${escapeHtml(ex.near?.left.axis || '—')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>`
    : '';

  const photoHtml = ex.examPhotoDataUrl
    ? `<div class="pdf-break-block" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc;text-align:center;">
        <div style="font-size:12px;font-weight:700;color:#0f2942;margin-bottom:8px;text-align:right;">صورة وصفة / جهاز فحص البصر:</div>
        <img src="${ex.examPhotoDataUrl}" style="max-width:100%;max-height:460px;object-fit:contain;border-radius:6px;margin:0 auto;" />
      </div>`
    : '';

  const html = `
    <style>
      .pdf-root { font-family: 'Cairo', Tahoma, Arial, sans-serif; color: #0f172a; direction: rtl; background: #ffffff; }
      .pdf-root * { box-sizing: border-box; }
      .pdf-root th, .pdf-root td { border:1px solid #cbd5e1; padding:6px 8px; }
    </style>
    <div class="pdf-root">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f2942;padding-bottom:12px;margin-bottom:16px;">
        <div>
          <h1 style="margin:0;font-size:20px;font-weight:800;color:#0f2942;">عوينات النهرين — بطاقة فحص البصر</h1>
          <p style="margin:4px 0 0;font-size:13px;color:#334155;">الزبون: <strong>${escapeHtml(sale.customerName)}</strong> · المادة: ${escapeHtml(sale.material)}</p>
        </div>
        <div style="text-align:left;font-size:11px;color:#475569;">
          <div>تاريخ البيع: ${escapeHtml(sale.saleDate)}</div>
          <div>تاريخ الإصدار: ${escapeHtml(getTodayISO())}</div>
        </div>
      </div>
      ${textGridHtml}
      ${photoHtml}
      ${sale.notes ? `<div style="margin-top:14px;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;font-size:12px;"><strong>الملاحظات:</strong> ${escapeHtml(sale.notes)}</div>` : ''}
    </div>
  `;

  const safeName = sale.customerName.trim().replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'مريض';
  await renderHtmlToPdfFile(
    html,
    `فحص_بصر_${safeName}_${sale.saleDate}.pdf`,
    'portrait'
  );
}
