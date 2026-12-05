import { jsPDF } from 'jspdf';
import { BillRecord, SystemSettings } from '../types';
import { formatPKR } from './validation';

export function downloadBillSlipPDF(bill: BillRecord, settings?: SystemSettings | null): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const projectName = settings?.projectName || 'Smart Electricity Bill Predictor';
  const feederRegion = settings?.feederRegion || 'MEPCO 11kV Feeder Circle, Sahiwal';
  const officeLocation =
    settings?.officeLocation ||
    'MEPCO Circle & 11kV Feeder Operations Office, High Street, Farid Town, Sahiwal, Punjab, Pakistan';
  const helpline = settings?.customerHelpline || '+92 300 6900118';

  // Navy Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 96, 'F');

  // Green Accent Stripe
  doc.setFillColor(22, 163, 74);
  doc.rect(0, 96, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(projectName.toUpperCase(), 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(`${feederRegion}  |  ESTIMATED BILL SLIP (PKR)`, 40, 62);
  doc.text(`Ref: ${bill.billRef}`, pageWidth - 40, 42, { align: 'right' });
  doc.text(`Billing Date: ${bill.billingDate}`, pageWidth - 40, 62, { align: 'right' });

  // Warning Banner
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.rect(40, 120, pageWidth - 80, 34, 'FD');
  doc.setTextColor(21, 128, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    'ESTIMATED BILL NOTICE: This slip is an estimated electricity bill calculation, NOT an official utility company invoice.',
    pageWidth / 2,
    141,
    { align: 'center' }
  );

  // Customer & Meter Metadata
  let y = 182;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CONSUMER & METER DETAILS', 40, y);

  doc.setDrawColor(226, 232, 240);
  doc.line(40, y + 8, pageWidth - 40, y + 8);

  y += 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  const leftRows: Array<[string, string]> = [
    ['Customer Name:', bill.customerName],
    ['Customer Email:', bill.customerEmail],
    ['Consumer Category:', `${bill.category} Meter`],
  ];
  const rightRows: Array<[string, string]> = [
    ['Bill Reference:', bill.billRef],
    ['Billing Month:', bill.billingMonth],
    ['Rate Source:', bill.rateSource],
  ];

  leftRows.forEach(([label, val], i) => {
    const rowY = y + i * 20;
    doc.setTextColor(100, 116, 139);
    doc.text(label, 40, rowY);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(val, 145, rowY);
    doc.setFont('helvetica', 'normal');
  });

  rightRows.forEach(([label, val], i) => {
    const rowY = y + i * 20;
    doc.setTextColor(100, 116, 139);
    doc.text(label, pageWidth / 2 + 20, rowY);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.text(val, pageWidth / 2 + 115, rowY);
    doc.setFont('helvetica', 'normal');
  });

  // Breakdown Table
  y += 88;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('CHARGES & CONSUMPTION BREAKDOWN (PKR)', 40, y);

  y += 14;
  doc.setFillColor(241, 245, 249);
  doc.rect(40, y, pageWidth - 80, 26, 'F');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Description', 52, y + 17);
  doc.text('Metric / Rate', 290, y + 17);
  doc.text('Amount (PKR)', pageWidth - 52, y + 17, { align: 'right' });

  const tableRows: Array<[string, string, string]> = [
    ['Units Consumed', `${bill.units.toLocaleString()} kWh`, '—'],
    ['Applicable Per-Unit Rate', `${bill.rateName}`, `${formatPKR(bill.perUnitRate)} / kWh`],
    ['Base Energy Charges (Units × Rate)', `${bill.units} × ${bill.perUnitRate}`, formatPKR(bill.baseCharges)],
    ['Fixed Meter / Service Charges', `${bill.category} Schedule`, formatPKR(bill.fixedCharges)],
    ['Taxes & FPA / Regulatory Surcharges', 'Estimated Levy', formatPKR(bill.taxCharges)],
    ['Additional / Custom Charges', 'Optional Adjustments', formatPKR(bill.additionalCharges)],
  ];

  y += 26;
  doc.setFont('helvetica', 'normal');
  tableRows.forEach(([desc, meta, amt], idx) => {
    const rowY = y + idx * 28;
    doc.setDrawColor(226, 232, 240);
    doc.line(40, rowY + 28, pageWidth - 40, rowY + 28);
    doc.setTextColor(15, 23, 42);
    doc.text(desc, 52, rowY + 18);
    doc.setTextColor(100, 116, 139);
    doc.text(meta, 290, rowY + 18);
    doc.setTextColor(15, 23, 42);
    doc.text(amt, pageWidth - 52, rowY + 18, { align: 'right' });
  });

  // Total Box
  y += tableRows.length * 28 + 20;
  doc.setFillColor(15, 23, 42);
  doc.rect(40, y, pageWidth - 80, 48, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('ESTIMATED TOTAL PAYABLE BILL (PKR)', 56, y + 29);
  doc.setTextColor(74, 222, 128);
  doc.setFontSize(16);
  doc.text(formatPKR(bill.totalAmount), pageWidth - 56, y + 30, { align: 'right' });

  if (typeof bill.monthlyBudget === 'number' && typeof bill.budgetRemaining === 'number') {
    y += 66;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const balanceLabel =
      bill.budgetRemaining >= 0
        ? `Remaining Balance: +${formatPKR(bill.budgetRemaining)}`
        : `Over Budget Deficit: -${formatPKR(Math.abs(bill.budgetRemaining))}`;
    doc.text(
      `Monthly Budget: ${formatPKR(bill.monthlyBudget)}   |   ${balanceLabel}`,
      40,
      y
    );
  }

  if (bill.applianceSummary) {
    y += 18;
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Appliances:', 40, y);
    doc.setFont('helvetica', 'normal');
    doc.text(bill.applianceSummary, 100, y, { maxWidth: pageWidth - 140 });
  }

  if (bill.notes) {
    y += 28;
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Notes:', 40, y);
    doc.setFont('helvetica', 'normal');
    doc.text(bill.notes, 80, y, { maxWidth: pageWidth - 120 });
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 60;
  doc.setDrawColor(226, 232, 240);
  doc.line(40, footerY - 14, pageWidth - 40, footerY - 14);
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8.5);
  doc.text(`Operations Office: ${officeLocation}`, 40, footerY);
  doc.text(`Helpline: ${helpline}  |  Generated on ${new Date().toLocaleString('en-PK')}`, 40, footerY + 14);
  doc.text('ESTIMATED BILL — NOT AN OFFICIAL UTILITY INVOICE', pageWidth - 40, footerY + 14, { align: 'right' });

  doc.save(`${bill.billRef}.pdf`);
}
