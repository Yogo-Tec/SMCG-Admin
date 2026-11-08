/**
 * Sri Mahavishnu Colour Graphicz - Professional GST Tax Invoice Generator & Printable PDF Modal
 * Generates print-ready, high-resolution tax invoices compliant with Indian GST (HSN/SAC),
 * using Sivakasi press trade details, bank accounts, and order records.
 */

export const DEFAULT_BILL_SETTINGS = {
  company_name: "Sri Mahavishnu Colour Graphicz",
  company_logo: "/assets/images/logo/colour-graphicz.webp",
  gstin: "33AAYFS8344M1ZV",
  tagline: "Designs That Speak; Prints That Impress",
  address_line1: "1073/3 P.K.N. Road, Near Bus Stand",
  address_line2: "Sivakasi - 626123, Virudhunagar District, Tamil Nadu",
  city: "Sivakasi",
  state: "Tamil Nadu",
  state_code: "33",
  pincode: "626123",
  contact_phone: "+91 84382 83441",
  alt_phone: "+91 94431 22890",
  contact_email: "srimahavishnutraders56@gmail.com",
  bank_name: "State Bank of India (SBI)",
  bank_branch: "Sivakasi Main Branch",
  bank_account: "38120098456",
  bank_ifsc: "SBIN0000921",
  upi_id: "8438283441@sbi",
  default_gst_percent: 18
};

/**
 * Converts numbers into Indian Currency Words (Lakh, Crore, Thousand)
 */
export function numberToWordsINR(amount) {
  if (isNaN(amount) || amount === 0) return "Zero Rupees Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function numToWords(n) {
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10] : "");
    if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " and " + numToWords(n % 100) : "");
    if (n < 100000) return numToWords(Math.floor(n / 1000)) + " Thousand" + (n % 1000 !== 0 ? " " + numToWords(n % 1000) : "");
    if (n < 10000000) return numToWords(Math.floor(n / 100000)) + " Lakh" + (n % 100000 !== 0 ? " " + numToWords(n % 100000) : "");
    return numToWords(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 !== 0 ? " " + numToWords(n % 10000000) : "");
  }

  const rounded = Math.round(Number(amount) * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  let result = "INR " + numToWords(rupees) + " Rupees";
  if (paise > 0) {
    result += " and " + numToWords(paise) + " Paise";
  }
  return result + " Only";
}

/**
 * Generates the clean HTML string for the printable GST Tax Invoice
 */
export function generateInvoiceHtml(order, customSettings = {}) {
  const settings = { ...DEFAULT_BILL_SETTINGS, ...customSettings };

  const orderId = order.order_id || order.id || `ORD-${Date.now().toString().slice(-4)}`;
  const rawDate = order.date || order.orderDate || new Date().toISOString();
  let displayDate = rawDate;
  try {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      displayDate = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    }
  } catch (_) {}

  const customerName = order.customer_name || order.customer || "Valued Client";
  const customerPhone = order.phone || "+91 94431 00000";
  const customerAddress = order.address || "Sivakasi, Tamil Nadu";
  const customerGstin = order.customer_gstin || order.gstin || "URP (Unregistered Commercial Client)";

  const grandTotal = Number(order.grand_total || order.grandTotal || order.amount || 0);
  const taxableSubtotal = Number(order.subtotal || Math.round(grandTotal / 1.18));
  const totalTax = grandTotal - taxableSubtotal;
  const cgst = Math.round((totalTax / 2) * 100) / 100;
  const sgst = Math.round((totalTax - cgst) * 100) / 100;

  const statusRaw = String(order.status || "CONFIRMED").toUpperCase();
  const isConfirmed = statusRaw.includes("CONFIRM") || statusRaw.includes("PROCESS") || statusRaw.includes("PROD") || statusRaw.includes("READY") || statusRaw.includes("DELIVER") || statusRaw.includes("SHIP");

  const itemsDesc = order.items_summary || order.jobDescription || "Commercial Offset Printing & Packaging Cartons";
  const quantity = order.quantity || (order.items && order.items[0]?.quantity) || 1000;
  const unit = order.unit || "PCS";
  const hsnCode = order.hsn_code || "4819"; // Standard HSN for cartons & boxes

  const ratePerUnit = quantity > 0 ? (taxableSubtotal / quantity).toFixed(2) : taxableSubtotal.toFixed(2);
  const amountWords = numberToWordsINR(grandTotal);

  return `
    <div class="print-invoice-sheet" id="invoicePaperSheet" style="background:#ffffff; color:#0f172a; font-family:'Manrope',-apple-system,BlinkMacSystemFont,sans-serif; max-width:820px; margin:0 auto; padding:28px 32px; border:1px solid #e2e8f0; border-radius:16px;">
      
      <!-- INVOICE TOP BAR -->
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:18px; margin-bottom:18px;">
        <div style="display:flex; align-items:center; gap:14px;">
          ${settings.company_logo ? `
            <div style="width:58px; height:58px; border-radius:12px; overflow:hidden; display:flex; align-items:center; justify-content:center; background:#ffffff; border:1px solid #e2e8f0; padding:3px; flex-shrink:0;">
              <img src="${settings.company_logo}" alt="${settings.company_name}" style="max-width:100%; max-height:100%; object-fit:contain;" onerror="this.parentElement.innerHTML='<div style=\\\'width:48px;height:48px;border-radius:12px;background:#ff5426;color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;\\\'><i class=\\\'bi bi-printer-fill\\\'></i></div>';">
            </div>
          ` : `
            <div style="width:48px; height:48px; border-radius:12px; background:#ff5426; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:24px; font-weight:800; flex-shrink:0;">
              <i class="bi bi-printer-fill"></i>
            </div>
          `}
          <div>
            <h2 style="font-family:'Space Grotesk',sans-serif; font-size:1.35rem; font-weight:800; color:#0f172a; margin:0 0 2px 0; letter-spacing:-0.02em;">
              ${settings.company_name}
            </h2>
            <div style="font-size:0.75rem; color:#ff5426; font-weight:700; text-transform:uppercase; letter-spacing:0.04em;">
              ${settings.tagline}
            </div>
            <div style="font-size:0.78rem; color:#475569; margin-top:2px;">
              ${settings.address_line1}, ${settings.address_line2}
            </div>
            <div style="font-size:0.75rem; color:#64748b;">
              Ph: ${settings.contact_phone} | Email: ${settings.contact_email}
            </div>
          </div>
        </div>

        <div style="text-align:right;">
          <div style="display:inline-block; background:${isConfirmed ? '#ecfdf5' : '#eff6ff'}; color:${isConfirmed ? '#047857' : '#1d4ed8'}; border:1px solid ${isConfirmed ? '#a7f3d0' : '#bfdbfe'}; padding:4px 10px; border-radius:8px; font-size:0.75rem; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px;">
            <i class="bi bi-patch-check-fill me-1"></i> ${isConfirmed ? 'TAX INVOICE (CONFIRMED)' : 'PRO-FORMA INVOICE'}
          </div>
          <div style="font-size:1.05rem; font-weight:800; color:#0f172a; font-family:monospace;">
            ${orderId}
          </div>
          <div style="font-size:0.78rem; color:#475569; margin-top:2px;">
            Invoice Date: <strong>${displayDate}</strong>
          </div>
          <div style="font-size:0.75rem; color:#64748b; font-family:monospace;">
            GSTIN: <strong>${settings.gstin}</strong>
          </div>
          <div style="font-size:0.75rem; color:#64748b;">
            State: Tamil Nadu (Code 33)
          </div>
        </div>
      </div>

      <!-- BILL TO / DISPATCH DETAILS -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 18px; margin-bottom:20px; font-size:0.82rem;">
        <div>
          <div style="font-size:0.7rem; font-weight:800; color:#ff5426; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:4px;">
            Billed To & Customer Contact
          </div>
          <div style="font-size:0.95rem; font-weight:700; color:#0f172a;">${customerName}</div>
          <div style="color:#475569; margin-top:2px;"><i class="bi bi-telephone-fill text-muted me-1"></i> ${customerPhone}</div>
          <div style="color:#475569; margin-top:2px;"><i class="bi bi-geo-alt-fill text-muted me-1"></i> ${customerAddress}</div>
          <div style="color:#64748b; font-family:monospace; margin-top:3px;">GSTIN/UIN: ${customerGstin}</div>
        </div>
        <div style="border-left:1px solid #e2e8f0; padding-left:16px;">
          <div style="font-size:0.7rem; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:4px;">
            Order & Dispatch Particulars
          </div>
          <div style="color:#334155;">Place of Supply: <strong>Tamil Nadu (33)</strong></div>
          <div style="color:#334155; margin-top:2px;">Production Status: <strong>${isConfirmed ? 'Confirmed & Scheduled in Factory' : 'Order Recorded'}</strong></div>
          <div style="color:#334155; margin-top:2px;">Payment Terms: <strong>${order.paymentStatus || 'Confirmed Commercial Advance'}</strong></div>
          ${order.bill_drive_link ? `<div style="margin-top:4px;"><a href="${order.bill_drive_link}" target="_blank" style="color:#0284c7; text-decoration:none; font-size:0.75rem;"><i class="bi bi-cloud-arrow-down-fill me-1"></i> Cloud Drive PDF Copy</a></div>` : ''}
        </div>
      </div>

      <!-- ITEMIZED GOODS / PRINT SPECIFICATIONS TABLE -->
      <table style="width:100%; border-collapse:collapse; margin-bottom:18px; font-size:0.82rem;">
        <thead>
          <tr style="background:#0f172a; color:#ffffff; font-weight:700; text-align:left;">
            <th style="padding:10px 12px; border-radius:8px 0 0 0; width:45px;">#</th>
            <th style="padding:10px 12px;">Job Description & Technical Specs</th>
            <th style="padding:10px 12px; text-align:center; width:70px;">HSN</th>
            <th style="padding:10px 12px; text-align:right; width:80px;">Qty</th>
            <th style="padding:10px 12px; text-align:right; width:90px;">Rate (₹)</th>
            <th style="padding:10px 12px; text-align:right; border-radius:0 8px 0 0; width:110px;">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:12px; vertical-align:top; font-weight:700; color:#64748b;">1</td>
            <td style="padding:12px; vertical-align:top;">
              <div style="font-weight:700; color:#0f172a; font-size:0.88rem;">${itemsDesc}</div>
              <div style="font-size:0.75rem; color:#64748b; margin-top:4px;">
                ${order.category ? `Category: ${order.category} &bull; ` : ''}
                Full Color High-Def Offset Printing with Thermal Lamination & Precision Die-Cut Finishing
              </div>
              ${order.notes ? `<div style="font-size:0.72rem; color:#b45309; background:#fef3c7; display:inline-block; padding:2px 8px; border-radius:4px; margin-top:4px;">Job Note: ${order.notes}</div>` : ''}
            </td>
            <td style="padding:12px; vertical-align:top; text-align:center; font-family:monospace; color:#475569;">${hsnCode}</td>
            <td style="padding:12px; vertical-align:top; text-align:right; font-family:monospace; font-weight:600;">${Number(quantity).toLocaleString('en-IN')} ${unit}</td>
            <td style="padding:12px; vertical-align:top; text-align:right; font-family:monospace;">₹${ratePerUnit}</td>
            <td style="padding:12px; vertical-align:top; text-align:right; font-family:monospace; font-weight:700; color:#0f172a;">₹${taxableSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          </tr>
        </tbody>
      </table>

      <!-- TAX BREAKDOWN & FINANCIAL TOTALS -->
      <div style="display:grid; grid-template-columns:1.2fr 1fr; gap:20px; align-items:start; margin-bottom:20px;">
        
        <!-- Left: Bank Accounts & Words -->
        <div style="border:1px solid #e2e8f0; border-radius:12px; padding:14px 16px; background:#ffffff; font-size:0.78rem;">
          <div style="font-weight:800; color:#0f172a; margin-bottom:6px; font-size:0.82rem;">
            Amount Chargeable (in words):
          </div>
          <div style="font-weight:700; color:#ff5426; font-style:italic; margin-bottom:12px; line-height:1.3;">
            ${amountWords}
          </div>

          <div style="border-top:1px solid #e2e8f0; pt-2; margin-top:8px; padding-top:8px;">
            <div style="font-weight:800; color:#0f172a; margin-bottom:4px; font-size:0.75rem; text-transform:uppercase;">
              <i class="bi bi-bank2 me-1 text-primary"></i> Company Bank Details for NEFT / RTGS / IMPS
            </div>
            <div style="color:#475569; font-size:0.75rem; line-height:1.4;">
              <div>Bank Name: <strong>${settings.bank_name}</strong></div>
              <div>Branch: <strong>${settings.bank_branch}</strong></div>
              <div>A/C Number: <strong style="font-family:monospace; font-size:0.85rem;">${settings.bank_account}</strong></div>
              <div>IFSC Code: <strong style="font-family:monospace;">${settings.bank_ifsc}</strong></div>
              <div>UPI VPA: <strong style="color:#047857; font-family:monospace;">${settings.upi_id}</strong></div>
            </div>
          </div>
        </div>

        <!-- Right: Totals Box -->
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 18px; font-size:0.82rem;">
          <div style="display:flex; justify-content:space-between; margin-bottom:6px; color:#475569;">
            <span>Taxable Subtotal:</span>
            <span style="font-family:monospace; font-weight:600;">₹${taxableSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:6px; color:#475569;">
            <span>CGST (9.0%):</span>
            <span style="font-family:monospace; font-weight:600;">₹${cgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:8px; color:#475569; padding-bottom:8px; border-bottom:1px dashed #cbd5e1;">
            <span>SGST (9.0%):</span>
            <span style="font-family:monospace; font-weight:600;">₹${sgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:1.1rem; font-weight:800; color:#0f172a; padding-top:4px;">
            <span>Invoice Total:</span>
            <span style="font-family:monospace; color:#047857;">₹${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

      </div>

      <!-- FOOTER: TERMS & AUTHORIZED SIGNATURE -->
      <div style="display:flex; justify-content:space-between; align-items:flex-end; border-top:1px solid #e2e8f0; padding-top:14px; font-size:0.72rem; color:#64748b;">
        <div style="max-width:440px; line-height:1.35;">
          <strong>Terms & Conditions:</strong><br>
          1. Goods once manufactured as per approved proof will not be accepted back.<br>
          2. Any manufacturing discrepancy must be reported within 48 hours of dispatch delivery.<br>
          3. Subject to Sivakasi Jurisdiction only.
        </div>
        <div style="text-align:center;">
          <div style="font-size:0.75rem; font-weight:700; color:#0f172a; margin-bottom:28px;">
            For ${settings.company_name}
          </div>
          <div style="border-top:1px solid #94a3b8; width:170px; padding-top:4px; font-size:0.7rem; font-weight:700; color:#475569;">
            Authorized Signatory
          </div>
        </div>
      </div>

    </div>
  `;
}

/**
 * Triggers modal popup showing the printable invoice, wiring Print and PDF Download
 */
export function openPrintableInvoiceModal(order, customSettings = {}) {
  let modalEl = document.getElementById("modalPrintableInvoice");
  if (!modalEl) {
    modalEl = document.createElement("div");
    modalEl.id = "modalPrintableInvoice";
    modalEl.className = "modal fade";
    modalEl.setAttribute("tabindex", "-1");
    modalEl.setAttribute("aria-hidden", "true");
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
        <div class="modal-content border-0 rounded-4 shadow-lg overflow-hidden">
          <div class="modal-header bg-dark text-white border-0 py-3 px-4 d-flex align-items-center justify-content-between no-print flex-wrap gap-2">
            <div class="d-flex align-items-center gap-2">
              <span class="badge bg-success-subtle text-success border border-success extra-small fw-bold px-2 py-1">GST Tax Invoice</span>
              <h5 class="modal-title fw-bold mb-0 text-white" id="invoiceModalTitle">Printable Invoice</h5>
            </div>
            <div class="d-flex align-items-center gap-2 flex-wrap" id="invoiceModalActionsBar">
              <button type="button" class="btn btn-sm btn-light fw-bold rounded-3 px-3 shadow-sm" id="btnPrintModalInvoice">
                <i class="bi bi-printer-fill me-1 text-primary"></i> Print Invoice
              </button>
              <button type="button" class="btn btn-sm btn-danger fw-bold rounded-3 px-3 shadow-sm" id="btnDownloadModalPdf">
                <i class="bi bi-file-earmark-pdf-fill me-1"></i> Download PDF
              </button>
              <span id="invoiceModalDriveLinkContainer"></span>
              <button type="button" class="btn-close btn-close-white ms-2" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
          </div>
          <div class="modal-body p-4 bg-light" id="invoiceModalBody">
            <!-- Rendered Sheet -->
          </div>
          <div class="modal-footer bg-white border-top py-2 px-4 d-flex justify-content-between no-print">
            <span class="extra-small text-muted">Sri Mahavishnu Colour Graphicz &bull; Sivakasi Print Hub &bull; Direct Factory Hotline: +91 84382 83441</span>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-outline-dark rounded-3 px-3" id="btnDownloadModalPdfFooter">
                <i class="bi bi-download me-1"></i> Download Invoice PDF
              </button>
              <button type="button" class="btn btn-sm btn-secondary rounded-3 px-3" data-bs-dismiss="modal">Close</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
  }

  // Populate HTML
  const bodyEl = modalEl.querySelector("#invoiceModalBody");
  const titleEl = modalEl.querySelector("#invoiceModalTitle");
  const orderId = order.order_id || order.id || "INV";
  if (titleEl) titleEl.textContent = `Invoice for ${orderId}`;
  if (bodyEl) bodyEl.innerHTML = generateInvoiceHtml(order, customSettings);

  // Drive link container
  const driveContainer = modalEl.querySelector("#invoiceModalDriveLinkContainer");
  if (driveContainer) {
    if (order.bill_drive_link && order.bill_drive_link.trim() && !order.bill_drive_link.includes("Drive Error")) {
      driveContainer.innerHTML = `
        <a href="${order.bill_drive_link}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-info rounded-3 px-2 text-white" title="Open Google Drive File Backup">
          <i class="bi bi-google me-1"></i> Drive File
        </a>
      `;
    } else {
      driveContainer.innerHTML = "";
    }
  }

  // Wire Print Button
  const btnPrint = modalEl.querySelector("#btnPrintModalInvoice");
  if (btnPrint) {
    btnPrint.onclick = () => {
      printInvoiceDocument(orderId);
    };
  }

  // Wire Download PDF buttons
  const wireDownload = (btn) => {
    if (btn) {
      btn.onclick = async () => {
        const origText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status"></span> Generating PDF...`;
        try {
          await downloadInvoicePdf(orderId);
        } finally {
          setTimeout(() => {
            btn.disabled = false;
            btn.innerHTML = origText;
          }, 1500);
        }
      };
    }
  };
  wireDownload(modalEl.querySelector("#btnDownloadModalPdf"));
  wireDownload(modalEl.querySelector("#btnDownloadModalPdfFooter"));

  // Show Modal using Bootstrap
  if (window.bootstrap) {
    const modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
  }

  // Auto-download if requested
  if (customSettings && customSettings.autoDownload) {
    setTimeout(() => {
      downloadInvoicePdf(orderId);
    }, 700);
  }
}

/**
 * Clean browser print function hiding surrounding UI and triggering window.print()
 */
export function printInvoiceDocument(orderId = "Invoice") {
  const invoiceSheet = document.getElementById("invoicePaperSheet");
  if (!invoiceSheet) {
    window.print();
    return;
  }

  // Open clean printable pop-up window
  const printWindow = window.open("", "_blank", "width=880,height=900");
  if (printWindow) {
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice - ${orderId} | Sri Mahavishnu Colour Graphicz</title>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
          <style>
            body { background: #ffffff; padding: 20px; font-family: 'Manrope', sans-serif; }
            @page { size: A4; margin: 10mm; }
            @media print {
              body { padding: 0; }
              .no-print { display: none !important; }
            }
          </style>
        </head>
        <body>
          ${invoiceSheet.outerHTML}
          <script>
            window.onload = function() {
              window.focus();
              setTimeout(function() { window.print(); }, 350);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  } else {
    // Fallback in-page print
    window.print();
  }
}

/**
 * Helper to ensure html2pdf is dynamically loaded
 */
async function ensureHtml2PdfBundle() {
  if (window.html2pdf) return window.html2pdf;
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    s.onload = () => resolve(window.html2pdf);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}

/**
 * Client-side crisp PDF file generation using html2pdf.js bundle
 */
export async function downloadInvoicePdf(orderId = "Invoice", targetEl = null) {
  const invoiceSheet = targetEl || document.getElementById("invoicePaperSheet") || document.querySelector(".print-invoice-sheet");
  if (!invoiceSheet) {
    console.warn("Invoice sheet not found for PDF download");
    return;
  }

  await ensureHtml2PdfBundle();

  if (window.html2pdf) {
    const opt = {
      margin: [6, 6, 6, 6],
      filename: `SMCG_Invoice_${orderId}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    };
    return window.html2pdf().set(opt).from(invoiceSheet).save();
  } else {
    printInvoiceDocument(orderId);
  }
}

// Global window exposure for cross-dashboard usage
if (typeof window !== "undefined") {
  window.openPrintableInvoiceModal = openPrintableInvoiceModal;
  window.printInvoiceDocument = printInvoiceDocument;
  window.downloadInvoicePdf = downloadInvoicePdf;
  window.generateInvoiceHtml = generateInvoiceHtml;
  window.DEFAULT_BILL_SETTINGS = DEFAULT_BILL_SETTINGS;
}
