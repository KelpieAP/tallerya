import { Printer, X } from 'lucide-react';

export interface ReceiptRow {
  label: string;
  value: string;
  bold?: boolean;
}

export interface ReceiptItem {
  label: string;
  amount: string;
}

interface ReceiptModalProps {
  onClose: () => void;
  accentColor?: string;
  badgeText: string;
  title: string;
  subtitle?: string;
  folio?: string;
  rows: ReceiptRow[];
  items?: ReceiptItem[];
  totalLabel?: string;
  totalValue: string;
  qrDataUrl?: string;
  qrCaption?: string;
  note?: string;
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printIsolatedHtml(docTitle: string, bodyHtml: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8" />
  <title>${esc(docTitle)}</title>
  <style>
    @page { margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      background: #ffffff;
    }
    .sheet {
      max-width: 440px;
      margin: 0 auto;
      border: 1px solid #d1d5db;
      border-radius: 16px;
      padding: 24px;
    }
    .badge {
      display: inline-block;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 999px;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    h1 { margin: 12px 0 4px; font-size: 20px; line-height: 1.2; }
    .sub { margin: 0 0 14px; font-size: 12px; color: #6b7280; }
    .divider { border-top: 1px dashed #d1d5db; margin: 14px 0; }
    .row { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; padding: 4px 0; }
    .row .lbl { color: #6b7280; }
    .row .val { font-weight: 600; text-align: right; }
    .items-title { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #6b7280; margin-bottom: 6px; }
    .total-box {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 12px 14px;
      margin-top: 14px;
    }
    .total-lbl { font-size: 12px; font-weight: 700; }
    .total-val { font-size: 22px; font-weight: 800; }
    .qr-wrap { text-align: center; margin-top: 16px; }
    .qr-wrap img { width: 150px; height: 150px; border: 1px solid #e5e7eb; border-radius: 12px; padding: 6px; }
    .qr-cap { font-size: 11px; color: #4b5563; margin-top: 6px; font-weight: 600; }
    .foot { margin-top: 16px; text-align: center; font-size: 10px; color: #6b7280; line-height: 1.5; }
  </style>
</head>
<body>${bodyHtml}</body>
</html>`);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  const imgs = Array.from(doc.images);
  if (imgs.length === 0) {
    window.setTimeout(triggerPrint, 80);
    return;
  }

  let settled = 0;
  const done = () => {
    settled += 1;
    if (settled >= imgs.length) window.setTimeout(triggerPrint, 80);
  };
  imgs.forEach((img) => {
    if (img.complete) done();
    else {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  });
}

export function ReceiptModal({
  onClose,
  accentColor = '#1C1917',
  badgeText,
  title,
  subtitle,
  folio,
  rows,
  items,
  totalLabel = 'Total pagado con CoDi®',
  totalValue,
  qrDataUrl,
  qrCaption,
  note,
}: ReceiptModalProps) {
  const handlePrint = () => {
    const rowsHtml = rows
      .map(
        (r) =>
          `<div class="row"><span class="lbl">${esc(r.label)}</span><span class="val" style="${
            r.bold ? 'font-weight:800;' : ''
          }">${esc(r.value)}</span></div>`
      )
      .join('');

    const itemsHtml =
      items && items.length > 0
        ? `<div class="divider"></div><div class="items-title">Detalle</div>${items
            .map(
              (it) =>
                `<div class="row"><span>${esc(it.label)}</span><span class="val">${esc(it.amount)}</span></div>`
            )
            .join('')}`
        : '';

    const qrHtml = qrDataUrl
      ? `<div class="qr-wrap"><img src="${qrDataUrl}" alt="QR" />${
          qrCaption ? `<div class="qr-cap">${esc(qrCaption)}</div>` : ''
        }</div>`
      : '';

    const bodyHtml = `<div class="sheet">
      <span class="badge">${esc(badgeText)}</span>
      <h1>${esc(title)}</h1>
      ${subtitle ? `<p class="sub">${esc(subtitle)}</p>` : ''}
      ${folio ? `<p class="sub" style="font-family:monospace;">Folio: ${esc(folio)}</p>` : ''}
      <div class="divider"></div>
      ${rowsHtml}
      ${itemsHtml}
      <div class="total-box">
        <span class="total-lbl">${esc(totalLabel)}</span>
        <span class="total-val" style="color:${esc(accentColor)};">${esc(totalValue)}</span>
      </div>
      ${qrHtml}
      ${note ? `<p class="foot">${esc(note)}</p>` : ''}
      <p class="foot">Comprobante demostrativo · Hackatón México 2026 · Kelpie Alcalá<br/>Liquidación SPEI vía pey ($0.00 comisión)</p>
    </div>`;

    printIsolatedHtml(`${title} — Comprobante`, bodyHtml);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-black/10 bg-white p-6 text-[#111827] shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-4 right-4 cursor-pointer rounded-full border border-black/10 bg-black/5 p-1.5 text-slate-600 hover:bg-black/10"
        >
          <X className="h-4 w-4" />
        </button>

        <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[10px] font-extrabold tracking-wider text-emerald-800 uppercase">
          {badgeText}
        </span>

        <h3 className="mt-3 text-xl font-extrabold">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        {folio && <p className="mt-1 font-mono text-[11px] text-slate-500">Folio: {folio}</p>}

        <div className="my-4 border-t border-dashed border-slate-300" />

        <div className="space-y-2 text-xs">
          {rows.map((r, idx) => (
            <div key={idx} className="flex items-start justify-between gap-3">
              <span className="text-slate-500">{r.label}</span>
              <span className={`text-right ${r.bold ? 'font-bold text-slate-900' : 'font-medium text-slate-800'}`}>
                {r.value}
              </span>
            </div>
          ))}
        </div>

        {items && items.length > 0 && (
          <div className="mt-4 border-t border-dashed border-slate-300 pt-3">
            <p className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">Detalle</p>
            <div className="space-y-1.5 text-xs">
              {items.map((it, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <span className="text-slate-700">{it.label}</span>
                  <span className="font-mono font-semibold">{it.amount}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex items-baseline justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <span className="text-xs font-bold text-slate-700">{totalLabel}</span>
          <span className="text-2xl font-extrabold" style={{ color: accentColor }}>
            {totalValue}
          </span>
        </div>

        {qrDataUrl && (
          <div className="mt-4 text-center">
            <img
              src={qrDataUrl}
              alt="QR comprobante"
              className="mx-auto h-36 w-36 rounded-2xl border border-slate-200 bg-white p-1.5"
            />
            {qrCaption && <p className="mt-1.5 text-[11px] font-semibold text-slate-600">{qrCaption}</p>}
          </div>
        )}

        {note && <p className="mt-3 text-center text-[11px] text-slate-500">{note}</p>}

        <p className="mt-3 text-center text-[10px] text-slate-400">
          Comprobante demostrativo · Hackatón México 2026 · Kelpie Alcalá
        </p>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            style={{ backgroundColor: accentColor }}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-bold text-white shadow-sm hover:opacity-90"
          >
            <Printer className="h-4 w-4" />
            Imprimir / Guardar PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
