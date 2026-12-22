const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");
const { readLogo } = require("../storage/logoStorage");

const COLORS = {
  brand: "#1b5642",
  brandDark: "#123b2d",
  brandSoft: "#edf6f1",
  brandTint: "#f6faf7",
  ink: "#1c2622",
  inkSoft: "#3c4a44",
  muted: "#627069",
  border: "#bcc8c1",
  borderLight: "#dce4df",
  stripe: "#f9fbfa",
  white: "#ffffff",
};

const formatMoney = (value) => `INR ${Number(value || 0).toLocaleString("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

const formatDate = (value) => {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value || "")
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

function getSubtotalLabel(items, isGst) {
  if (!isGst || !items.some((item) => item.priceIncludesGst)) return "Subtotal";
  if (items.every((item) => item.priceIncludesGst)) return "Subtotal (incl. GST)";
  return "Subtotal (GST included where marked)";
}

const wordsUnderThousand = (number) => {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  let value = number;
  const parts = [];
  if (value >= 100) {
    parts.push(`${ones[Math.floor(value / 100)]} Hundred`);
    value %= 100;
  }
  if (value >= 20) {
    parts.push(`${tens[Math.floor(value / 10)]}${value % 10 ? ` ${ones[value % 10]}` : ""}`);
  } else if (value > 0) {
    parts.push(ones[value]);
  }
  return parts.join(" ");
};

function amountInWords(value) {
  let number;
  try {
    number = Math.round(Number(value) * 100);
  } catch {
    return "";
  }
  if (!Number.isSafeInteger(number) || number < 0) return "";
  const rupees = Math.floor(number / 100);
  const paise = number % 100;
  if (!rupees && !paise) return "Zero Rupees Only";
  const scales = [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [1, ""]];
  let remaining = rupees;
  const parts = [];
  for (const [size, label] of scales) {
    const count = Math.floor(remaining / size);
    if (count) {
      parts.push(`${wordsUnderThousand(count)}${label ? ` ${label}` : ""}`);
      remaining %= size;
    }
  }
  let result = `${parts.join(" ")} Rupees`;
  if (paise) result += ` and ${wordsUnderThousand(paise)} Paise`;
  return `${result} Only`;
}

function snapshotFor(quotation, currentShop) {
  const saved = quotation.shopSnapshot || {};
  const current = currentShop || {};
  return {
    shopName: saved.shopName || current.shopName || "Your Shop",
    ownerName: saved.ownerName || current.ownerName || "",
    address: saved.address || current.address || "",
    mobile: saved.mobile || current.mobile || "",
    alternateMobile: saved.alternateMobile || current.alternateMobile || "",
    email: saved.email || current.email || "",
    gstin: saved.gstin || current.gstin || "",
    state: saved.state || current.state || "",
    stateCode: saved.stateCode || current.stateCode || "",
    logoUrl: saved.logoUrl || current.logoUrl || "",
    panNumber: saved.panNumber || current.panNumber || "",
    bankDetails: saved.bankDetails || current.bankDetails || {},
    upiId: saved.upiId || current.upiId || "",
    terms: saved.terms || current.terms || "",
    invoiceFooter: saved.invoiceFooter || current.invoiceFooter || "",
  };
}

function resolveLogo(logoUrl, shopId) {
  const match = /^\/uploads\/shops\/([0-9a-f-]{36})\/(logo(?:-[0-9a-f-]{36})?\.(?:png|jpe?g))$/i.exec(logoUrl || "");
  if (!match || match[1] !== shopId) return null;
  const logoPath = path.resolve(__dirname, "../../../uploads/shops", shopId, match[2]);
  return fs.existsSync(logoPath) ? logoPath : null;
}

function buildColumns(isGst, width) {
  if (isGst) {
    const fractions = [0.055, 0.285, 0.095, 0.095, 0.12, 0.075, 0.115, 0.16];
    return fractions.map((fraction) => width * fraction);
  }
  const fractions = [0.06, 0.36, 0.11, 0.11, 0.16, 0.20];
  return fractions.map((fraction) => width * fraction);
}

function getLineDisplayTotal(item, isGst) {
  if (item.lineTotal !== undefined && item.lineTotal !== null) return item.lineTotal;
  if (!isGst || item.priceIncludesGst) return item.lineSubtotal;
  const base = Number(item.taxableAmount ?? item.lineSubtotal ?? 0);
  const tax = Number(item.gstAmount ?? 0);
  return (base + tax).toFixed(2);
}

function renderDocument(doc, quotation, currentShop, shopId, documentType = "quotation", logoBuffer = null) {
  const isInvoice = documentType === "invoice";
  const documentNumber = isInvoice ? quotation.invoiceNumber : quotation.quotationNumber;
  const documentDate = isInvoice ? quotation.invoiceDate : quotation.quotationDate;
  const documentTitle = isInvoice ? (quotation.isGst ? "TAX INVOICE" : "INVOICE") : "QUOTATION";
  const shop = snapshotFor(quotation, currentShop);
  const items = quotation.items || [];

  const margin = 28;
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const contentWidth = pageWidth - margin * 2;
  const frameBottom = pageHeight - margin;
  const footerText = shop.invoiceFooter || (shop.upiId ? `UPI: ${shop.upiId}` : "");
  const footerReserved = footerText ? 18 : 0;
  const contentBottom = frameBottom - footerReserved;

  const columns = buildColumns(quotation.isGst, contentWidth);
  const headers = quotation.isGst
    ? ["No.", "Description", "HSN", "Qty", "Rate", "GST", "Tax Amt", "Amount"]
    : ["No.", "Description", "HSN", "Qty", "Rate", "Amount"];

  const safeText = (value, fallback = "—") => String(value || fallback);

  const drawPageFrame = () => {
    doc.save()
      .rect(margin, margin, contentWidth, frameBottom - margin)
      .lineWidth(1)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();
  };

  const drawPageFooterNote = () => {
    if (!footerText) return;
    doc.save()
      .moveTo(margin, contentBottom)
      .lineTo(margin + contentWidth, contentBottom)
      .lineWidth(0.6)
      .strokeColor(COLORS.borderLight)
      .stroke()
      .restore();
    doc.font("Helvetica").fontSize(7.2).fillColor(COLORS.muted)
      .text(footerText, margin + 8, contentBottom + 5, { width: contentWidth - 16, align: "center", ellipsis: true });
  };

  const addPageHeader = (compact = false) => {
    drawPageFrame();
    drawPageFooterNote();

    const headerTop = margin;
    const headerHeight = compact ? 64 : 102;
    doc.save().rect(margin, headerTop, contentWidth, headerHeight).fill(COLORS.brandTint).restore();
    doc.save().rect(margin, headerTop, contentWidth, 4).fill(COLORS.brand).restore();
    doc.save()
      .moveTo(margin, headerTop + headerHeight)
      .lineTo(margin + contentWidth, headerTop + headerHeight)
      .lineWidth(0.85)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();

    const badgeWidth = 114;
    const badgeX = margin + contentWidth - badgeWidth - 12;
    doc.save().roundedRect(badgeX, headerTop + 14, badgeWidth, 26, 4).fill(COLORS.brand).restore();
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.white)
      .text(documentTitle, badgeX, headerTop + 22, { width: badgeWidth, align: "center", characterSpacing: 0.7 });

    if (compact) {
      doc.font("Helvetica-Bold").fontSize(13).fillColor(COLORS.brandDark)
        .text(safeText(shop.shopName, "Your Shop"), margin + 12, headerTop + 15, { width: contentWidth - badgeWidth - 34, ellipsis: true });
      doc.font("Helvetica").fontSize(8).fillColor(COLORS.muted)
        .text(`${documentNumber}  ·  ${formatDate(documentDate)}  ·  ${quotation.customerName}`, margin + 12, headerTop + 36, { width: contentWidth - badgeWidth - 34, ellipsis: true });
      return headerTop + headerHeight;
    }

    const logo = logoBuffer || resolveLogo(shop.logoUrl, shopId);
    const logoBoxSize = 54;
    const titleX = margin + 14 + logoBoxSize + 13;
    const infoWidth = badgeX - titleX - 12;

    if (logo) {
      try {
        doc.save().roundedRect(margin + 14, headerTop + 18, logoBoxSize, logoBoxSize, 6).lineWidth(0.7).strokeColor(COLORS.borderLight).fillAndStroke(COLORS.white, COLORS.borderLight).restore();
        doc.image(logo, margin + 16, headerTop + 20, { fit: [logoBoxSize - 4, logoBoxSize - 4], align: "center", valign: "center" });
      } catch {
        doc.save().roundedRect(margin + 14, headerTop + 18, logoBoxSize, logoBoxSize, 6).fill(COLORS.brand).restore();
        doc.font("Helvetica-Bold").fontSize(20).fillColor(COLORS.white).text(shop.shopName.slice(0, 1).toUpperCase(), margin + 14, headerTop + 34, { width: logoBoxSize, align: "center" });
      }
    } else {
      doc.save().roundedRect(margin + 14, headerTop + 18, logoBoxSize, logoBoxSize, 6).fill(COLORS.brand).restore();
      doc.font("Helvetica-Bold").fontSize(20).fillColor(COLORS.white).text(shop.shopName.slice(0, 1).toUpperCase(), margin + 14, headerTop + 34, { width: logoBoxSize, align: "center" });
    }

    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.brand)
      .text("BOREWELL  ·  PUMPS  ·  MATERIALS", titleX, headerTop + 15, { width: infoWidth, characterSpacing: 0.6 });
    doc.font("Helvetica-Bold").fontSize(17.5).fillColor(COLORS.ink)
      .text(safeText(shop.shopName, "Your Shop"), titleX, headerTop + 28, { width: infoWidth, height: 22, ellipsis: true });

    const contact = [shop.mobile && `Ph: ${shop.mobile}`, shop.alternateMobile && `Alt: ${shop.alternateMobile}`].filter(Boolean).join("  ·  ");
    doc.font("Helvetica").fontSize(8.2).fillColor(COLORS.inkSoft)
      .text(safeText(shop.address, "Shop address — update this in Shop Profile"), titleX, headerTop + 53, { width: infoWidth, height: 20, ellipsis: true });
    doc.font("Helvetica").fontSize(7.8).fillColor(COLORS.muted)
      .text([contact, shop.email, quotation.isGst && shop.gstin && `GSTIN: ${shop.gstin}`].filter(Boolean).join("  ·  ") || "Contact details can be added in Shop Profile", titleX, headerTop + 76, { width: contentWidth - (titleX - margin) - 14, height: 15, ellipsis: true });

    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.brandDark)
      .text(safeText(documentNumber), badgeX, headerTop + 46, { width: badgeWidth, align: "center", ellipsis: true });
    doc.font("Helvetica").fontSize(7.5).fillColor(COLORS.muted)
      .text(formatDate(documentDate), badgeX, headerTop + 59, { width: badgeWidth, align: "center" });

    return headerTop + headerHeight;
  };

  const addDocumentMeta = (top) => {
    const leftWidth = contentWidth * 0.56;
    const rightX = margin + leftWidth;
    const rightWidth = contentWidth - leftWidth;

    const customerDetailRows = [
      quotation.customerMobile && `Phone: ${quotation.customerMobile}`,
      quotation.customerAddress,
      quotation.isGst && quotation.customerGstin && `Customer GSTIN: ${quotation.customerGstin}`,
    ].filter(Boolean);
    const customerText = customerDetailRows.join("\n");
    const customerHeight = customerText
      ? doc.heightOfString(customerText, { width: leftWidth - 22, fontSize: 8, lineGap: 2 })
      : 10;

    const metaRowHeight = Math.max(62, 38 + customerHeight + 12);

    doc.save()
      .moveTo(rightX, top)
      .lineTo(rightX, top + metaRowHeight)
      .lineWidth(0.75)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();
    doc.save()
      .moveTo(margin, top + metaRowHeight)
      .lineTo(margin + contentWidth, top + metaRowHeight)
      .lineWidth(0.85)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();

    doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand)
      .text(isInvoice ? "BILL TO" : "PREPARED FOR", margin + 11, top + 9, { characterSpacing: 0.6 });
    doc.font("Helvetica-Bold").fontSize(11).fillColor(COLORS.ink)
      .text(safeText(quotation.customerName), margin + 11, top + 20, { width: leftWidth - 22, height: 15, ellipsis: true });
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.inkSoft)
      .text(customerText || "Customer contact / address not provided", margin + 11, top + 37, { width: leftWidth - 22, lineGap: 2 });

    doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand)
      .text(isInvoice ? "INVOICE DETAILS" : "QUOTATION DETAILS", rightX + 11, top + 9, { characterSpacing: 0.6 });

    const metaPairs = [
      [isInvoice ? "Invoice No." : "Quotation No.", safeText(documentNumber)],
      ["Date", formatDate(documentDate)],
      [
        quotation.isGst ? "Place of Supply" : "Tax Mode",
        quotation.isGst
          ? `${quotation.placeOfSupply || shop.state || "—"}${quotation.placeOfSupplyStateCode ? ` (${quotation.placeOfSupplyStateCode})` : ""}`
          : `Non-GST ${isInvoice ? "Invoice" : "Quotation"}`,
      ],
    ];
    let metaY = top + 21;
    for (const [label, value] of metaPairs) {
      doc.font("Helvetica").fontSize(7.6).fillColor(COLORS.muted).text(label, rightX + 11, metaY, { width: 78 });
      doc.font("Helvetica-Bold").fontSize(7.8).fillColor(COLORS.ink).text(value, rightX + 90, metaY, { width: rightWidth - 101, align: "right", ellipsis: true });
      metaY += 12.5;
    }

    return top + metaRowHeight;
  };

  const drawTableHeader = (top) => {
    const height = 26;
    doc.save().rect(margin, top, contentWidth, height).fill(COLORS.brand).restore();
    let x = margin;
    for (let index = 0; index < headers.length; index += 1) {
      const align = index >= 3 ? "right" : "left";
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor(COLORS.white)
        .text(headers[index], x + 5, top + 9, { width: columns[index] - 10, align, lineBreak: false, ellipsis: true });
      if (index > 0) {
        doc.save().moveTo(x, top).lineTo(x, top + height).lineWidth(0.55).strokeColor("#ffffff55").stroke().restore();
      }
      x += columns[index];
    }
    doc.save()
      .moveTo(margin, top + height)
      .lineTo(margin + contentWidth, top + height)
      .lineWidth(0.85)
      .strokeColor(COLORS.brandDark)
      .stroke()
      .restore();
    return top + height;
  };

  const drawTotalsBlock = (top) => {
    const summaryRows = [{ label: getSubtotalLabel(items, quotation.isGst), value: quotation.subtotal, bold: false }];
    if (Number(quotation.discountAmount) > 0) {
      summaryRows.push({ label: "Discount", value: `− ${formatMoney(quotation.discountAmount)}`, bold: false });
    }
    if (quotation.isGst) {
      summaryRows.push({ label: "Taxable amount", value: quotation.taxableAmount, bold: true });
      if (Number(quotation.cgst) > 0) summaryRows.push({ label: "CGST", value: quotation.cgst, bold: false });
      if (Number(quotation.sgst) > 0) summaryRows.push({ label: "SGST", value: quotation.sgst, bold: false });
      if (Number(quotation.igst) > 0) summaryRows.push({ label: "IGST", value: quotation.igst, bold: false });
      summaryRows.push({ label: "Total GST", value: quotation.totalGst, bold: true });
    }

    const rowHeight = 19;
    const grandTotalHeight = 30;
    const totalsHeight = summaryRows.length * rowHeight + grandTotalHeight;

    const leftWidth = contentWidth * 0.56;
    const rightX = margin + leftWidth;
    const rightWidth = contentWidth - leftWidth;

    const bankEntries = Object.entries(shop.bankDetails || {}).filter(([, value]) => value);
    const bankLines = bankEntries.map(([key, value]) => `${key}: ${value}`);
    const paymentText = [...bankLines, shop.upiId && `UPI ID: ${shop.upiId}`].filter(Boolean).join("  ·  ");
    const paymentHeight = paymentText
      ? doc.heightOfString(paymentText, { width: leftWidth - 22, fontSize: 7.8 }) + 28
      : 38;

    const blockHeight = Math.max(totalsHeight, paymentHeight);
    const blockBottom = top + blockHeight;

    // Outer & divider borders for totals block
    doc.save()
      .moveTo(margin, top)
      .lineTo(margin + contentWidth, top)
      .lineWidth(0.9)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();
    doc.save()
      .moveTo(rightX, top)
      .lineTo(rightX, blockBottom)
      .lineWidth(0.85)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();
    doc.save()
      .moveTo(margin, blockBottom)
      .lineTo(margin + contentWidth, blockBottom)
      .lineWidth(0.9)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();

    // Left column: Payment details only when configured
    if (paymentText) {
      doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand)
        .text("PAYMENT & BANK DETAILS", margin + 11, top + 10, { characterSpacing: 0.5 });
      doc.font("Helvetica").fontSize(7.8).fillColor(COLORS.inkSoft)
        .text(paymentText, margin + 11, top + 23, { width: leftWidth - 22, lineGap: 1.5 });
    }

    // Right column: Bordered totals table aligned to bottom of block
    const totalsStartY = blockBottom - totalsHeight;
    let rowY = totalsStartY;
    const labelWidth = rightWidth * 0.52;
    const valWidth = rightWidth - labelWidth - 18;

    summaryRows.forEach((row, idx) => {
      if (idx > 0 || totalsStartY > top) {
        doc.save()
          .moveTo(rightX, rowY)
          .lineTo(margin + contentWidth, rowY)
          .lineWidth(0.55)
          .strokeColor(COLORS.borderLight)
          .stroke()
          .restore();
      }
      doc.font(row.bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.2)
        .fillColor(row.bold ? COLORS.ink : COLORS.muted)
        .text(row.label, rightX + 10, rowY + 5.5, { width: labelWidth - 8 });
      const formattedVal = typeof row.value === "string" && row.value.startsWith("−")
        ? row.value
        : formatMoney(row.value);
      doc.font(row.bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5)
        .fillColor(COLORS.ink)
        .text(formattedVal, rightX + labelWidth, rowY + 5.5, { width: valWidth + 8, align: "right" });
      rowY += rowHeight;
    });

    // Grand total row
    doc.save().rect(rightX + 0.5, rowY, rightWidth - 0.5, grandTotalHeight).fill(COLORS.brandSoft).restore();
    doc.save()
      .moveTo(rightX, rowY)
      .lineTo(margin + contentWidth, rowY)
      .lineWidth(0.95)
      .strokeColor(COLORS.brand)
      .stroke()
      .restore();
    doc.font("Helvetica-Bold").fontSize(9.5).fillColor(COLORS.brandDark)
      .text("GRAND TOTAL", rightX + 10, rowY + 10, { width: labelWidth - 6 });
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(COLORS.brandDark)
      .text(formatMoney(quotation.grandTotal), rightX + labelWidth, rowY + 9.5, { width: valWidth + 8, align: "right" });

    return blockBottom;
  };

  const drawWordsAndGstSummary = (startTop) => {
    let top = startTop;
    const wordsText = amountInWords(quotation.grandTotal);
    const wordsHeight = doc.heightOfString(wordsText, { width: contentWidth - 22, fontSize: 8.6 });
    const wordsBlockHeight = Math.max(34, wordsHeight + 22);

    if (top + wordsBlockHeight > contentBottom) {
      doc.addPage();
      top = addPageHeader(true);
    }

    doc.save().rect(margin + 0.5, top, contentWidth - 1, wordsBlockHeight).fill(COLORS.brandTint).restore();
    doc.save()
      .moveTo(margin, top + wordsBlockHeight)
      .lineTo(margin + contentWidth, top + wordsBlockHeight)
      .lineWidth(0.85)
      .strokeColor(COLORS.border)
      .stroke()
      .restore();
    doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand)
      .text("AMOUNT IN WORDS", margin + 11, top + 7, { characterSpacing: 0.5 });
    doc.font("Helvetica-Bold").fontSize(8.6).fillColor(COLORS.ink)
      .text(wordsText, margin + 11, top + 18, { width: contentWidth - 22, lineGap: 1.4 });
    top += wordsBlockHeight;

    const taxEntries = quotation.isGst ? Object.entries(quotation.taxBreakdown || {}) : [];
    if (taxEntries.length) {
      const gstHeaderHeight = 20;
      const gstRowHeight = 19;
      const gstTitleHeight = 18;
      const gstTableHeight = gstTitleHeight + gstHeaderHeight + taxEntries.length * gstRowHeight;

      if (top + gstTableHeight > contentBottom) {
        doc.addPage();
        top = addPageHeader(true);
      }

      doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand)
        .text("GST SUMMARY", margin + 11, top + 6, { characterSpacing: 0.5 });
      top += gstTitleHeight;

      const gstCols = [0.14, 0.22, 0.16, 0.16, 0.14, 0.18].map((f) => contentWidth * f);
      const gstHeaders = ["GST Rate", "Taxable Amount", "CGST", "SGST", "IGST", "Total GST"];

      doc.save().rect(margin + 0.5, top, contentWidth - 1, gstHeaderHeight).fill(COLORS.brandSoft).restore();
      doc.save()
        .moveTo(margin, top)
        .lineTo(margin + contentWidth, top)
        .lineWidth(0.75)
        .strokeColor(COLORS.border)
        .stroke()
        .restore();
      doc.save()
        .moveTo(margin, top + gstHeaderHeight)
        .lineTo(margin + contentWidth, top + gstHeaderHeight)
        .lineWidth(0.75)
        .strokeColor(COLORS.border)
        .stroke()
        .restore();

      let gx = margin;
      for (let i = 0; i < gstHeaders.length; i += 1) {
        if (i > 0) {
          doc.save().moveTo(gx, top).lineTo(gx, top + gstHeaderHeight).lineWidth(0.55).strokeColor(COLORS.borderLight).stroke().restore();
        }
        doc.font("Helvetica-Bold").fontSize(7.4).fillColor(COLORS.brandDark)
          .text(gstHeaders[i], gx + 6, top + 6, { width: gstCols[i] - 12, align: i === 0 ? "left" : "right" });
        gx += gstCols[i];
      }
      top += gstHeaderHeight;

      for (const [rate, values] of taxEntries) {
        const totalRowTax = Number(values.cgst || 0) + Number(values.sgst || 0) + Number(values.igst || 0);
        const cells = [
          `${Number(rate).toLocaleString("en-IN")}% GST`,
          formatMoney(values.taxableAmount),
          formatMoney(values.cgst),
          formatMoney(values.sgst),
          formatMoney(values.igst),
          formatMoney(totalRowTax),
        ];
        doc.save().rect(margin + 0.5, top, contentWidth - 1, gstRowHeight).fill(COLORS.white).restore();
        doc.save()
          .moveTo(margin, top + gstRowHeight)
          .lineTo(margin + contentWidth, top + gstRowHeight)
          .lineWidth(0.8)
          .strokeColor(COLORS.border)
          .stroke()
          .restore();

        let cx = margin;
        for (let i = 0; i < cells.length; i += 1) {
          if (i > 0) {
            doc.save().moveTo(cx, top).lineTo(cx, top + gstRowHeight).lineWidth(0.55).strokeColor(COLORS.borderLight).stroke().restore();
          }
          doc.font(i === 0 || i === cells.length - 1 ? "Helvetica-Bold" : "Helvetica").fontSize(7.8)
            .fillColor(COLORS.ink)
            .text(cells[i], cx + 6, top + 5.5, { width: gstCols[i] - 12, align: i === 0 ? "left" : "right" });
          cx += gstCols[i];
        }
        top += gstRowHeight;
      }
    }

    return top;
  };

  let currentY = addPageHeader(false);
  currentY = addDocumentMeta(currentY);
  currentY = drawTableHeader(currentY);

  const rowMinHeight = 25;

  items.forEach((item, index) => {
    const detail = Object.values(item.specification || {}).filter((value) => value !== null && value !== "").join(" · ");
    const description = [item.materialName, detail].filter(Boolean).join("\n");
    const descriptionWidth = columns[1] - 12;
    const descriptionHeight = doc.heightOfString(description, { width: descriptionWidth, font: "Helvetica", fontSize: 8.3, lineGap: 1 });
    const rowHeight = Math.max(rowMinHeight, descriptionHeight + 11);

    if (currentY + rowHeight > contentBottom - 16) {
      doc.addPage();
      currentY = addPageHeader(true);
      currentY = drawTableHeader(currentY);
    }

    doc.save().rect(margin + 0.5, currentY, contentWidth - 1, rowHeight).fill(index % 2 ? COLORS.stripe : COLORS.white).restore();
    doc.save()
      .moveTo(margin, currentY + rowHeight)
      .lineTo(margin + contentWidth, currentY + rowHeight)
      .lineWidth(0.55)
      .strokeColor(COLORS.borderLight)
      .stroke()
      .restore();

    let x = margin;
    for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
      const columnX = x;
      const align = columnIndex >= 3 ? "right" : "left";
      if (columnIndex > 0) {
        doc.save()
          .moveTo(columnX, currentY)
          .lineTo(columnX, currentY + rowHeight)
          .lineWidth(0.55)
          .strokeColor(COLORS.borderLight)
          .stroke()
          .restore();
      }
      if (columnIndex === 1) {
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.ink)
          .text(item.materialName, columnX + 6, currentY + 6, { width: columns[columnIndex] - 12, height: 12, ellipsis: true });
        if (detail) {
          doc.font("Helvetica").fontSize(7.1).fillColor(COLORS.muted)
            .text(detail, columnX + 6, currentY + 17, { width: columns[columnIndex] - 12, height: rowHeight - 19, ellipsis: true });
        }
        x += columns[columnIndex];
        continue;
      }

      let text = "";
      const qtyLabel = `${Number(item.quantity).toLocaleString("en-IN", { maximumFractionDigits: 3 })}${item.unitName ? ` ${item.unitName}` : ""}`;
      if (columnIndex === 0) text = String(index + 1);
      if (quotation.isGst) {
        if (columnIndex === 2) text = item.hsnCode || "—";
        if (columnIndex === 3) text = qtyLabel;
        if (columnIndex === 4) text = formatMoney(item.unitPrice);
        if (columnIndex === 5) text = `${Number(item.gstRate || 0).toLocaleString("en-IN")}%`;
        if (columnIndex === 6) text = formatMoney(item.gstAmount);
        if (columnIndex === 7) text = formatMoney(getLineDisplayTotal(item, true));
      } else {
        if (columnIndex === 2) text = item.hsnCode || "—";
        if (columnIndex === 3) text = qtyLabel;
        if (columnIndex === 4) text = formatMoney(item.unitPrice);
        if (columnIndex === 5) text = formatMoney(item.lineSubtotal);
      }
      const isAmountCol = columnIndex === columns.length - 1;
      doc.font(isAmountCol ? "Helvetica-Bold" : "Helvetica").fontSize(7.6)
        .fillColor(isAmountCol ? COLORS.ink : COLORS.inkSoft)
        .text(text, columnX + 5, currentY + (rowHeight - 9) / 2, { width: columns[columnIndex] - 10, align, ellipsis: true });
      x += columns[columnIndex];
    }
    currentY += rowHeight;
  });

  // Check space for Totals Block before rendering
  const estimatedTotalsHeight = quotation.isGst ? 155 : 90;
  if (currentY + estimatedTotalsHeight > contentBottom) {
    doc.addPage();
    currentY = addPageHeader(true);
  }
  currentY = drawTotalsBlock(currentY);
  currentY = drawWordsAndGstSummary(currentY);

  if (quotation.notes) {
    const noteHeight = doc.heightOfString(quotation.notes, { width: contentWidth - 22, fontSize: 8 });
    const noteBlockHeight = noteHeight + 24;
    if (currentY + noteBlockHeight + 65 > contentBottom) {
      doc.addPage();
      currentY = addPageHeader(true);
    }
    doc.save()
      .moveTo(margin, currentY + noteBlockHeight)
      .lineTo(margin + contentWidth, currentY + noteBlockHeight)
      .lineWidth(0.75)
      .strokeColor(COLORS.borderLight)
      .stroke()
      .restore();
    doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand).text("NOTES", margin + 11, currentY + 7, { characterSpacing: 0.5 });
    doc.font("Helvetica").fontSize(8).fillColor(COLORS.inkSoft).text(quotation.notes, margin + 11, currentY + 18, { width: contentWidth - 22, lineGap: 1.3 });
    currentY += noteBlockHeight;
  }

  const terms = shop.terms || (isInvoice
    ? "Please make payment using the agreed payment terms. Contact the shop if you have any questions about this invoice."
    : "This quotation is valid for the period agreed with the customer. Please confirm availability and final specifications before placing an order.");
  const termsWidth = contentWidth * 0.62 - 20;
  const termsHeight = doc.heightOfString(terms, { width: termsWidth, fontSize: 7.3 });
  const termsBlockHeight = Math.max(66, termsHeight + 28);

  if (currentY + termsBlockHeight > contentBottom) {
    doc.addPage();
    currentY = addPageHeader(true);
  }

  const termsDividerX = margin + contentWidth * 0.62;
  doc.save()
    .moveTo(termsDividerX, currentY)
    .lineTo(termsDividerX, currentY + termsBlockHeight)
    .lineWidth(0.75)
    .strokeColor(COLORS.border)
    .stroke()
    .restore();
  doc.save()
    .moveTo(margin, currentY + termsBlockHeight)
    .lineTo(margin + contentWidth, currentY + termsBlockHeight)
    .lineWidth(0.85)
    .strokeColor(COLORS.border)
    .stroke()
    .restore();

  doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.brand).text("TERMS & CONDITIONS", margin + 11, currentY + 9, { characterSpacing: 0.5 });
  doc.font("Helvetica").fontSize(7.3).fillColor(COLORS.muted).text(terms, margin + 11, currentY + 20, { width: termsWidth, lineGap: 1.3 });

  const sigWidth = contentWidth * 0.38 - 22;
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor(COLORS.ink)
    .text(`For ${shop.shopName}`, termsDividerX + 11, currentY + 10, { width: sigWidth, align: "right", ellipsis: true });
  doc.font("Helvetica").fontSize(7.3).fillColor(COLORS.muted)
    .text("Authorized Signatory", termsDividerX + 11, currentY + termsBlockHeight - 16, { width: sigWidth, align: "right" });
}

async function createDocumentPdf(quotation, currentShop, shopId, documentType = "quotation") {
  const shop = snapshotFor(quotation, currentShop);
  let logoBuffer = null;
  if (shop.logoUrl && shopId) {
    try {
      const loaded = await readLogo({ logoUrl: shop.logoUrl, shopId });
      logoBuffer = loaded?.buffer || null;
    } catch {
      logoBuffer = null;
    }
  }

  return new Promise((resolve, reject) => {
    const isInvoice = documentType === "invoice";
    const documentNumber = isInvoice ? quotation.invoiceNumber : quotation.quotationNumber;
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 28, right: 28, bottom: 28, left: 28 },
      info: {
        Title: `${isInvoice ? "Invoice" : "Quotation"} ${documentNumber}`,
        Author: shop.shopName,
        Subject: `${isInvoice ? "Invoice" : "Quotation"} for ${quotation.customerName}`,
      },
      bufferPages: false,
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    try {
      renderDocument(doc, quotation, currentShop, shopId, documentType, logoBuffer);
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

const createQuotationPdf = (quotation, currentShop, shopId) => createDocumentPdf(quotation, currentShop, shopId);
const createInvoicePdf = (invoice, currentShop, shopId) => createDocumentPdf(invoice, currentShop, shopId, "invoice");

module.exports = { createQuotationPdf, createInvoicePdf, amountInWords, getSubtotalLabel };
