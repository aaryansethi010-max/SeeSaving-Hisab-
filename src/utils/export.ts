import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ExportDataset } from '../types';
import { formatDisplayDate, formatMoney, formatMoneyPlain, sanitizeCsvCell } from './finance';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function makeSlug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hisabbook-report';
}

export function exportReportCsv(dataset: ExportDataset) {
  const headers = ['Date', 'Time', 'Type', 'Category', 'Payment Method', 'Description', `Amount (${dataset.currency})`, 'Receipt'];
  const rows = dataset.transactions.map((tx) => {
    const catName = tx.type === 'income' ? 'Income / Salary' : (dataset.categoriesById[tx.categoryId]?.name || 'Other Expenses');
    return [
      formatDisplayDate(tx.date, dataset.dateFormat),
      tx.time || '',
      tx.type === 'income' ? 'Income' : 'Expense',
      catName,
      tx.paymentMethod,
      tx.description || '',
      formatMoneyPlain(tx.amountMinor),
      tx.hasReceipt ? (tx.receiptName || 'Attached') : 'No',
    ].map(sanitizeCsvCell).join(',');
  });

  const csvLines = [
    sanitizeCsvCell(dataset.title),
    sanitizeCsvCell(dataset.subtitle),
    sanitizeCsvCell(`Total Expenses: ${formatMoney(dataset.totalExpenseMinor, dataset.currency)} | Total Income: ${formatMoney(dataset.totalIncomeMinor, dataset.currency)}`),
    '',
    headers.map(sanitizeCsvCell).join(','),
    ...rows,
  ];

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${makeSlug(dataset.title)}.csv`);
}

export function exportReportExcel(dataset: ExportDataset) {
  const workbook = XLSX.utils.book_new();

  const summaryRows = [
    ['HisabBook – Personal Expense Manager'],
    ['Report', dataset.title],
    ['Period', dataset.subtitle],
    ['Currency', dataset.currency],
    ['Total Expenses', formatMoneyPlain(dataset.totalExpenseMinor)],
    ['Total Income', formatMoneyPlain(dataset.totalIncomeMinor)],
    ['Net Balance', formatMoneyPlain(dataset.totalIncomeMinor - dataset.totalExpenseMinor)],
    ['Transaction Count', dataset.transactions.length],
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(summaryRows), 'Summary');

  const txRows = dataset.transactions.map((tx) => ({
    Date: formatDisplayDate(tx.date, dataset.dateFormat),
    Time: tx.time || '',
    Type: tx.type === 'income' ? 'Income' : 'Expense',
    Category: tx.type === 'income' ? 'Income / Salary' : (dataset.categoriesById[tx.categoryId]?.name || 'Other Expenses'),
    'Payment Method': tx.paymentMethod,
    Description: tx.description || '',
    [`Amount (${dataset.currency})`]: Number(formatMoneyPlain(tx.amountMinor)),
    Receipt: tx.hasReceipt ? (tx.receiptName || 'Attached') : 'No',
  }));
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(txRows), 'Transactions');

  if (dataset.categoryBreakdown.length > 0) {
    const catRows = dataset.categoryBreakdown.map((c) => ({
      Category: c.name,
      Transactions: c.count,
      [`Total (${dataset.currency})`]: Number(formatMoneyPlain(c.totalMinor)),
      'Share (%)': c.sharePercent,
    }));
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(catRows), 'By Category');
  }

  if (dataset.paymentBreakdown.length > 0) {
    const payRows = dataset.paymentBreakdown.map((p) => ({
      'Payment Method': p.method,
      Transactions: p.count,
      [`Total (${dataset.currency})`]: Number(formatMoneyPlain(p.totalMinor)),
      'Share (%)': p.sharePercent,
    }));
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(payRows), 'By Payment Method');
  }

  XLSX.writeFile(workbook, `${makeSlug(dataset.title)}.xlsx`);
}

export function exportReportPdf(dataset: ExportDataset) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('HisabBook', 40, 30);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${dataset.title}  ·  ${dataset.subtitle}`, 40, 48);

  // Use safe ASCII currency prefix in standard jsPDF fonts (₹ glyph isn't built into Helvetica)
  const pdfMoney = (minor: number) => `${dataset.currency} ${formatMoneyPlain(minor)}`;

  // Summary row
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Expenses: ${pdfMoney(dataset.totalExpenseMinor)}`, 40, 96);
  doc.text(`Total Income: ${pdfMoney(dataset.totalIncomeMinor)}`, 220, 96);
  doc.text(`Entries: ${dataset.transactions.length}`, 420, 96);

  let nextY = 114;

  if (dataset.categoryBreakdown.length > 0) {
    autoTable(doc, {
      startY: nextY,
      head: [['Category', 'Transactions', `Total (${dataset.currency})`, 'Share']],
      body: dataset.categoryBreakdown.slice(0, 18).map((c) => [
        c.name,
        String(c.count),
        formatMoneyPlain(c.totalMinor),
        `${c.sharePercent.toFixed(1)}%`,
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255 },
      margin: { left: 40, right: 40 },
    });
    nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY + 40;
    nextY += 18;
  }

  autoTable(doc, {
    startY: nextY,
    head: [['Date', 'Type', 'Category', 'Payment', 'Description', `Amount (${dataset.currency})`]],
    body: dataset.transactions.map((tx) => [
      formatDisplayDate(tx.date, dataset.dateFormat),
      tx.type === 'income' ? 'Income' : 'Expense',
      tx.type === 'income' ? 'Income / Salary' : (dataset.categoriesById[tx.categoryId]?.name || 'Other Expenses'),
      tx.paymentMethod,
      tx.description || '-',
      formatMoneyPlain(tx.amountMinor),
    ]),
    styles: { fontSize: 8, cellPadding: 4.5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    columnStyles: { 5: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  });

  doc.save(`${makeSlug(dataset.title)}.pdf`);
}
