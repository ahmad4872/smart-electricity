import React from 'react';
import { Download, Printer, ShieldAlert, X, Zap } from 'lucide-react';
import { BillRecord, SystemSettings } from '../types';
import { formatPKR } from '../lib/validation';
import { downloadBillSlipPDF } from '../lib/pdfSlip';

interface BillSlipModalProps {
  bill: BillRecord | null;
  settings?: SystemSettings | null;
  onClose: () => void;
}

export const BillSlipModal: React.FC<BillSlipModalProps> = ({ bill, settings, onClose }) => {
  if (!bill) return null;

  const projectName = settings?.projectName || 'Smart Electricity Bill Predictor';
  const feederRegion = settings?.feederRegion || 'MEPCO Circle — Sahiwal 11kV Feeder';
  const officeLocation =
    settings?.officeLocation ||
    'MEPCO Circle & 11kV Feeder Operations Office, High Street, Farid Town, Sahiwal, Punjab, Pakistan';
  const helpline = settings?.customerHelpline || '+92 300 6900118';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
        {/* Action Toolbar (hidden in print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Zap className="w-5 h-5 text-emerald-600" />
            <span className="text-sm font-semibold text-slate-900">
              Estimated Bill Slip — {bill.billRef}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Slip
            </button>
            <button
              type="button"
              onClick={() => downloadBillSlipPDF(bill, settings)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bill slip"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Slip Body */}
        <div id="printable-bill-slip" className="p-6 sm:p-8 bg-white text-slate-900">
          <div className="bg-slate-900 text-white rounded-lg p-5 mb-5 border-b-4 border-emerald-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">{projectName}</h2>
              <p className="text-xs text-slate-300 mt-0.5">{feederRegion}</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-emerald-400 font-semibold tracking-wide">
                ESTIMATED BILL SLIP (PKR)
              </p>
              <p className="font-mono text-sm font-semibold mt-0.5 tabular-nums">{bill.billRef}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs mb-6">
            <ShieldAlert className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>
              <strong>Estimated Calculation Only:</strong> This bill slip is an estimated
              projection for budgeting and planning purposes. It is <strong>not</strong> an official
              electricity utility invoice.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 mb-5 border-b border-slate-200 text-sm">
            <div className="space-y-1.5">
              <div className="flex justify-between sm:justify-start sm:gap-3">
                <span className="text-slate-500">Customer Name:</span>
                <span className="font-semibold text-slate-900">{bill.customerName}</span>
              </div>
              <div className="flex justify-between sm:justify-start sm:gap-3">
                <span className="text-slate-500">Customer Email:</span>
                <span className="font-medium text-slate-800 break-all">{bill.customerEmail}</span>
              </div>
              <div className="flex justify-between sm:justify-start sm:gap-3">
                <span className="text-slate-500">Consumer Category:</span>
                <span className="font-semibold text-slate-900">{bill.category} Meter</span>
              </div>
            </div>
            <div className="space-y-1.5 sm:text-right">
              <div className="flex justify-between sm:justify-end sm:gap-3">
                <span className="text-slate-500">Billing Date:</span>
                <span className="font-mono font-medium tabular-nums">{bill.billingDate}</span>
              </div>
              <div className="flex justify-between sm:justify-end sm:gap-3">
                <span className="text-slate-500">Billing Period:</span>
                <span className="font-mono font-medium tabular-nums">{bill.billingMonth}</span>
              </div>
              <div className="flex justify-between sm:justify-end sm:gap-3">
                <span className="text-slate-500">Rate Basis:</span>
                <span className="font-medium text-slate-800">{bill.rateSource}</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto mb-6">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2.5 font-semibold">Line Item</th>
                  <th className="py-2.5 font-semibold">Detail</th>
                  <th className="py-2.5 font-semibold text-right">Amount (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 font-medium text-slate-900">Units Consumed</td>
                  <td className="py-3 text-slate-600 font-mono tabular-nums">
                    {bill.units.toLocaleString()} kWh
                  </td>
                  <td className="py-3 text-right text-slate-500">—</td>
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-900">Applied Per-Unit Rate</td>
                  <td className="py-3 text-slate-600">{bill.rateName}</td>
                  <td className="py-3 text-right font-mono tabular-nums">
                    {formatPKR(bill.perUnitRate)} / kWh
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-900">Base Energy Charges</td>
                  <td className="py-3 text-slate-600 font-mono text-xs tabular-nums">
                    {bill.units} × {bill.perUnitRate}
                  </td>
                  <td className="py-3 text-right font-mono font-medium tabular-nums">
                    {formatPKR(bill.baseCharges)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-900">Fixed Meter Charges</td>
                  <td className="py-3 text-slate-600">{bill.category} Schedule</td>
                  <td className="py-3 text-right font-mono tabular-nums">
                    {formatPKR(bill.fixedCharges)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-900">Estimated Taxes & Surcharges</td>
                  <td className="py-3 text-slate-600">Regulatory Levy</td>
                  <td className="py-3 text-right font-mono tabular-nums">
                    {formatPKR(bill.taxCharges)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 font-medium text-slate-900">Additional Charges</td>
                  <td className="py-3 text-slate-600">Optional / Custom</td>
                  <td className="py-3 text-right font-mono tabular-nums">
                    {formatPKR(bill.additionalCharges)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="bg-slate-900 text-white rounded-lg p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-300">Estimated Total Payable Amount</p>
              <p className="text-sm font-semibold">Currency: Pakistani Rupee (PKR)</p>
            </div>
            <p className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
              {formatPKR(bill.totalAmount)}
            </p>
          </div>

          {typeof bill.monthlyBudget === 'number' && typeof bill.budgetRemaining === 'number' && (
            <div className="mt-4 grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Monthly Budget Set</p>
                <p className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                  {formatPKR(bill.monthlyBudget)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-500">
                  {bill.budgetRemaining >= 0 ? 'Remaining Balance' : 'Over Budget Deficit'}
                </p>
                <p
                  className={`font-mono font-bold mt-0.5 tabular-nums ${
                    bill.budgetRemaining >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {bill.budgetRemaining >= 0 ? '+' : '-'}
                  {formatPKR(Math.abs(bill.budgetRemaining))}
                </p>
              </div>
            </div>
          )}

          {bill.applianceSummary && (
            <p className="mt-3 text-xs text-slate-600">
              <strong className="text-slate-800">Appliance Load:</strong> {bill.applianceSummary}
            </p>
          )}

          {bill.notes && (
            <p className="mt-2 text-xs text-slate-600">
              <strong className="text-slate-800">Notes:</strong> {bill.notes}
            </p>
          )}

          <div className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span>{officeLocation}</span>
            <span className="font-mono tabular-nums">Helpline: {helpline}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
