/* ==========================================================================
   SplitSmart Export Module: Direct PDF Generator, Print Report & CSV Export
   ========================================================================== */

(function (global) {
  'use strict';

  function sanitizeFilename(name) {
    return (name || 'Group').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Report';
  }

  function csvEscape(val) {
    const str = String(val == null ? '' : val);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 150);
  }

  /**
   * Exports group summary, member balances, settlements, and transactions as CSV.
   */
  function exportGroupCSV(group, expenses, settlements, balanceSummary, simplifiedTx, currencySymbol) {
    const Calc = global.SplitSmart.Calc;
    const sym = currencySymbol || '₹';
    const memberName = function (id) {
      const m = group.members.find(function (x) { return x.id === id; });
      return m ? m.name : 'Unknown';
    };

    const rows = [];
    rows.push(['SplitSmart Expense Report']);
    rows.push(['Group Name', group.name]);
    rows.push(['Group Type', group.type || 'General']);
    rows.push(['Description', group.description || '']);
    rows.push(['Generated On', new Date().toLocaleDateString('en-IN')]);
    rows.push(['Total Group Expenses', Calc.formatINR(balanceSummary.totalExpenses, sym)]);
    rows.push([]);

    rows.push(['MEMBER BALANCES SUMMARY']);
    rows.push(['Member', 'Total Paid', 'Total Share', 'Settlements Paid', 'Settlements Received', 'Pending Balance', 'Status']);
    balanceSummary.members.forEach(function (b) {
      const status = b.netPaise > 1 ? 'Is Owed' : (b.netPaise < -1 ? 'Owes' : 'Settled');
      rows.push([
        b.member.name,
        b.paid.toFixed(2),
        b.share.toFixed(2),
        b.settlementsPaid.toFixed(2),
        b.settlementsReceived.toFixed(2),
        b.netBalance.toFixed(2),
        status
      ]);
    });
    rows.push([]);

    rows.push(['SUGGESTED SETTLEMENTS (MINIMIZED TRANSACTIONS)']);
    if (simplifiedTx.length === 0) {
      rows.push(['All group balances are settled!']);
    } else {
      rows.push(['From (Payer)', 'To (Receiver)', 'Amount (' + sym + ')']);
      simplifiedTx.forEach(function (tx) {
        rows.push([tx.fromName, tx.toName, tx.amount.toFixed(2)]);
      });
    }
    rows.push([]);

    rows.push(['EXPENSE TRANSACTION DETAILS']);
    rows.push(['Date', 'Expense Title', 'Category', 'Paid By', 'Split Method', 'Total Amount (' + sym + ')', 'Participants & Shares', 'Description']);
    expenses.forEach(function (exp) {
      const shareBreakdown = Object.keys(exp.shares || {})
        .filter(function (id) { return exp.shares[id] > 0; })
        .map(function (id) { return memberName(id) + ': ' + Calc.formatINR(exp.shares[id], sym); })
        .join(' | ');
      rows.push([
        exp.date,
        exp.title,
        exp.category,
        memberName(exp.paidBy),
        exp.splitMethod.toUpperCase(),
        Number(exp.amount).toFixed(2),
        shareBreakdown,
        exp.description || ''
      ]);
    });

    if (settlements.length > 0) {
      rows.push([]);
      rows.push(['RECORDED SETTLEMENTS']);
      rows.push(['Date', 'From', 'To', 'Amount (' + sym + ')', 'Note']);
      settlements.forEach(function (s) {
        rows.push([s.date, memberName(s.fromId), memberName(s.toId), Number(s.amount).toFixed(2), s.note || '']);
      });
    }

    const csvContent = '\uFEFF' + rows.map(function (r) {
      return r.map(csvEscape).join(',');
    }).join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, 'SplitSmart_' + sanitizeFilename(group.name) + '_Expenses.csv');
  }

  /* --------------------------------------------------------------------------
     Pure-JS PDF 1.4 Writer (Zero external libs, works offline & online)
     -------------------------------------------------------------------------- */
  function toPdfAscii(str) {
    return String(str || '')
      .replace(/₹/g, 'Rs. ')
      .replace(/[^\x20-\x7E]/g, ' ');
  }

  function pdfEscapeText(str) {
    return toPdfAscii(str)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function truncateStr(str, maxLen) {
    const s = toPdfAscii(str);
    return s.length > maxLen ? s.slice(0, maxLen - 3) + '...' : s;
  }

  function downloadGroupPDF(group, expenses, settlements, balanceSummary, simplifiedTx) {
    const Calc = global.SplitSmart.Calc;
    const memberName = function (id) {
      const m = group.members.find(function (x) { return x.id === id; });
      return m ? m.name : 'Unknown';
    };

    const pageW = 595.28; // A4 width pt
    const pageH = 841.89; // A4 height pt
    const margin = 42;
    const contentW = pageW - margin * 2;

    const pages = [];
    let cmds = [];
    let y = pageH - margin;

    function startNewPage(isFirst) {
      if (cmds.length > 0) pages.push(cmds.join('\n'));
      cmds = [];
      y = pageH - margin;

      if (isFirst) {
        // Purple banner header
        cmds.push('0.357 0.129 0.714 rg');
        cmds.push(margin + ' ' + (y - 54) + ' ' + contentW + ' 54 re f');
        cmds.push('1 1 1 rg');
        cmds.push('BT /F2 17 Tf ' + (margin + 16) + ' ' + (y - 24) + ' Td (SplitSmart - Expense Summary Report) Tj ET');
        cmds.push('BT /F1 9.5 Tf ' + (margin + 16) + ' ' + (y - 41) + ' Td (' +
          pdfEscapeText('Group: ' + group.name + ' (' + (group.type || 'General') + ')  |  Generated: ' + new Date().toLocaleDateString('en-IN')) +
          ') Tj ET');
        y -= 72;
      } else {
        cmds.push('0.357 0.129 0.714 rg');
        cmds.push('BT /F2 10 Tf ' + margin + ' ' + y + ' Td (' + pdfEscapeText('SplitSmart Report - ' + group.name + ' (continued)') + ') Tj ET');
        cmds.push('0.867 0.839 0.996 RG 1 w ' + margin + ' ' + (y - 8) + ' m ' + (pageW - margin) + ' ' + (y - 8) + ' l S');
        y -= 26;
      }
    }

    function ensureSpace(needed) {
      if (y - needed < margin + 24) {
        startNewPage(false);
      }
    }

    function drawSectionTitle(title) {
      ensureSpace(34);
      cmds.push('0.941 0.922 1.0 rg');
      cmds.push(margin + ' ' + (y - 18) + ' ' + contentW + ' 20 re f');
      cmds.push('0.298 0.114 0.584 rg');
      cmds.push('BT /F2 10.5 Tf ' + (margin + 8) + ' ' + (y - 12) + ' Td (' + pdfEscapeText(title) + ') Tj ET');
      y -= 28;
    }

    function drawTextLine(x, curY, text, font, size, r, g, b) {
      cmds.push((r || 0.118) + ' ' + (g || 0.106) + ' ' + (b || 0.294) + ' rg');
      cmds.push('BT /' + (font || 'F1') + ' ' + (size || 9.5) + ' Tf ' + x + ' ' + curY + ' Td (' + pdfEscapeText(text) + ') Tj ET');
    }

    startNewPage(true);

    // Overview Summary Box
    ensureSpace(58);
    cmds.push('0.98 0.973 1.0 rg');
    cmds.push(margin + ' ' + (y - 46) + ' ' + contentW + ' 46 re f');
    cmds.push('0.867 0.839 0.996 RG 0.8 w ' + margin + ' ' + (y - 46) + ' ' + contentW + ' 46 re S');

    drawTextLine(margin + 12, y - 16, 'Total Group Expenses: ' + Calc.formatPlainINR(balanceSummary.totalExpenses), 'F2', 10.5, 0.298, 0.114, 0.584);
    drawTextLine(margin + 290, y - 16, 'Members: ' + group.members.length + '   |   Total Entries: ' + expenses.length, 'F1', 9.5, 0.28, 0.33, 0.41);
    drawTextLine(margin + 12, y - 34, 'Members: ' + truncateStr(group.members.map(function (m) { return m.name; }).join(', '), 88), 'F1', 8.8, 0.35, 0.4, 0.48);
    y -= 62;

    // Member Balances Table
    drawSectionTitle('1. Member Payments, Shares & Pending Balances');
    ensureSpace(22);
    drawTextLine(margin + 6, y, 'Member', 'F2', 8.8);
    drawTextLine(margin + 170, y, 'Paid', 'F2', 8.8);
    drawTextLine(margin + 255, y, 'Share', 'F2', 8.8);
    drawTextLine(margin + 340, y, 'Net Balance', 'F2', 8.8);
    drawTextLine(margin + 440, y, 'Status', 'F2', 8.8);
    y -= 6;
    cmds.push('0.85 0.82 0.95 RG 0.7 w ' + margin + ' ' + y + ' m ' + (pageW - margin) + ' ' + y + ' l S');
    y -= 14;

    balanceSummary.members.forEach(function (b) {
      ensureSpace(18);
      const status = b.netPaise > 1 ? 'Owed to member' : (b.netPaise < -1 ? 'Member owes' : 'Settled up');
      const color = b.netPaise > 1 ? [0.02, 0.59, 0.41] : (b.netPaise < -1 ? [0.88, 0.11, 0.28] : [0.39, 0.45, 0.55]);
      drawTextLine(margin + 6, y, truncateStr(b.member.name, 26), 'F1', 9);
      drawTextLine(margin + 170, y, Calc.formatPlainINR(b.paid), 'F1', 9);
      drawTextLine(margin + 255, y, Calc.formatPlainINR(b.share), 'F1', 9);
      drawTextLine(margin + 340, y, Calc.formatPlainINR(b.netBalance), 'F2', 9, color[0], color[1], color[2]);
      drawTextLine(margin + 440, y, status, 'F1', 8.5, color[0], color[1], color[2]);
      y -= 16;
    });
    y -= 10;

    // Suggested Settlements
    drawSectionTitle('2. Recommended Settlements (Minimized Transactions)');
    if (simplifiedTx.length === 0) {
      ensureSpace(18);
      drawTextLine(margin + 8, y, 'All group debts are settled! No pending transfers.', 'F1', 9.2, 0.02, 0.59, 0.41);
      y -= 20;
    } else {
      simplifiedTx.forEach(function (tx, i) {
        ensureSpace(18);
        const line = (i + 1) + '. ' + tx.fromName + '  -->  pays ' + Calc.formatPlainINR(tx.amount) + '  -->  ' + tx.toName;
        drawTextLine(margin + 8, y, truncateStr(line, 92), 'F1', 9.2);
        y -= 16;
      });
      y -= 8;
    }

    // Expense Ledger
    drawSectionTitle('3. Detailed Expense History (' + expenses.length + ' Transactions)');
    if (expenses.length === 0) {
      ensureSpace(18);
      drawTextLine(margin + 8, y, 'No expenses recorded in this group yet.', 'F1', 9.2);
      y -= 18;
    } else {
      ensureSpace(22);
      drawTextLine(margin + 4, y, 'Date', 'F2', 8.5);
      drawTextLine(margin + 68, y, 'Expense Title', 'F2', 8.5);
      drawTextLine(margin + 245, y, 'Category', 'F2', 8.5);
      drawTextLine(margin + 312, y, 'Paid By', 'F2', 8.5);
      drawTextLine(margin + 398, y, 'Split', 'F2', 8.5);
      drawTextLine(margin + 445, y, 'Amount', 'F2', 8.5);
      y -= 6;
      cmds.push('0.85 0.82 0.95 RG 0.7 w ' + margin + ' ' + y + ' m ' + (pageW - margin) + ' ' + y + ' l S');
      y -= 14;

      expenses.forEach(function (exp) {
        ensureSpace(18);
        drawTextLine(margin + 4, y, exp.date, 'F1', 8.4, 0.35, 0.4, 0.48);
        drawTextLine(margin + 68, y, truncateStr(exp.title, 32), 'F1', 8.6);
        drawTextLine(margin + 245, y, exp.category, 'F1', 8.4);
        drawTextLine(margin + 312, y, truncateStr(memberName(exp.paidBy), 15), 'F1', 8.4);
        drawTextLine(margin + 398, y, exp.splitMethod.toUpperCase(), 'F1', 7.8, 0.42, 0.16, 0.85);
        drawTextLine(margin + 445, y, Calc.formatPlainINR(exp.amount), 'F2', 8.6);
        y -= 15;
      });
    }

    if (settlements.length > 0) {
      y -= 10;
      drawSectionTitle('4. Recorded Settlements');
      settlements.forEach(function (s) {
        ensureSpace(16);
        drawTextLine(
          margin + 8,
          y,
          truncateStr(s.date + '  |  ' + memberName(s.fromId) + ' settled ' + Calc.formatPlainINR(s.amount) + ' with ' + memberName(s.toId) + (s.note ? ' (' + s.note + ')' : ''), 92),
          'F1',
          8.6
        );
        y -= 15;
      });
    }

    pages.push(cmds.join('\n'));

    // Build PDF objects with page footers
    const totalPages = pages.length;
    const objects = [];
    // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    const pageObjNums = [];
    let nextObj = 5;

    const contentObjects = [];
    const pageObjects = [];

    pages.forEach(function (streamBody, idx) {
      const footer = '\n0.55 0.58 0.65 rg\nBT /F1 8 Tf ' + margin + ' 22 Td (SplitSmart - Smart Split & Expense Tracker) Tj ET\n' +
        'BT /F1 8 Tf ' + (pageW - margin - 55) + ' 22 Td (Page ' + (idx + 1) + ' of ' + totalPages + ') Tj ET';
      const fullStream = streamBody + footer;
      const contentObjNum = nextObj++;
      const pageObjNum = nextObj++;
      pageObjNums.push(pageObjNum);

      contentObjects.push(
        contentObjNum + ' 0 obj\n<< /Length ' + fullStream.length + ' >>\nstream\n' + fullStream + '\nendstream\nendobj\n'
      );
      pageObjects.push(
        pageObjNum + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] ' +
        '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + contentObjNum + ' 0 R >>\nendobj\n'
      );
    });

    objects.push('2 0 obj\n<< /Type /Pages /Kids [' + pageObjNums.map(function (n) { return n + ' 0 R'; }).join(' ') + '] /Count ' + totalPages + ' >>\nendobj\n');
    objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
    objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

    for (let i = 0; i < contentObjects.length; i++) {
      objects.push(contentObjects[i]);
      objects.push(pageObjects[i]);
    }

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach(function (objStr) {
      offsets.push(pdf.length);
      pdf += objStr;
    });

    const xrefStart = pdf.length;
    pdf += 'xref\n0 ' + (objects.length + 1) + '\n';
    pdf += '0000000000 65535 f \n';
    for (let k = 1; k < offsets.length; k++) {
      pdf += String(offsets[k]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF';

    const bytes = new Uint8Array(pdf.length);
    for (let b = 0; b < pdf.length; b++) {
      bytes[b] = pdf.charCodeAt(b) & 0xff;
    }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    triggerDownload(blob, 'SplitSmart_' + sanitizeFilename(group.name) + '_Report.pdf');
  }

  /**
   * Populates the hidden print container and invokes window.print().
   */
  function printGroupReport(group, expenses, settlements, balanceSummary, simplifiedTx, currencySymbol) {
    const Calc = global.SplitSmart.Calc;
    const sym = currencySymbol || '₹';
    const container = document.getElementById('printReportContainer');
    if (!container) return;

    const memberName = function (id) {
      const m = group.members.find(function (x) { return x.id === id; });
      return m ? m.name : 'Unknown';
    };

    const escapeHtml = function (s) {
      return String(s || '').replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };

    let html =
      '<div style="border-bottom:3px solid #5B21B6;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end;">' +
      '<div>' +
      '<h1 style="font-size:22px;color:#2E1065;margin:0;">SplitSmart Expense Report</h1>' +
      '<p style="color:#475569;margin:4px 0 0;font-size:13px;"><strong>' + escapeHtml(group.name) + '</strong> (' + escapeHtml(group.type || 'Group') + ') — ' + escapeHtml(group.description || 'Shared expenses summary') + '</p>' +
      '</div>' +
      '<div style="text-align:right;font-size:12px;color:#64748B;">Generated on ' + new Date().toLocaleDateString('en-IN') + '<br/>Total: <strong style="color:#2E1065;font-size:15px;">' + Calc.formatINR(balanceSummary.totalExpenses, sym) + '</strong></div>' +
      '</div>';

    html += '<h3 style="font-size:14px;color:#4C1D95;margin:0 0 8px;">Member Shares, Payments & Pending Balances</h3>' +
      '<table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:12px;">' +
      '<thead><tr style="background:#F5F3FF;text-align:left;">' +
      '<th style="padding:8px;border:1px solid #DDD6FE;">Member</th>' +
      '<th style="padding:8px;border:1px solid #DDD6FE;">Paid</th>' +
      '<th style="padding:8px;border:1px solid #DDD6FE;">Share</th>' +
      '<th style="padding:8px;border:1px solid #DDD6FE;">Net Balance</th>' +
      '</tr></thead><tbody>';

    balanceSummary.members.forEach(function (b) {
      const label = b.netPaise > 1 ? ('+' + Calc.formatINR(b.netBalance, sym) + ' (Owed)') : (b.netPaise < -1 ? (Calc.formatINR(b.netBalance, sym) + ' (Owes)') : 'Settled');
      html += '<tr>' +
        '<td style="padding:8px;border:1px solid #E9E4F8;">' + escapeHtml(b.member.name) + '</td>' +
        '<td style="padding:8px;border:1px solid #E9E4F8;">' + Calc.formatINR(b.paid, sym) + '</td>' +
        '<td style="padding:8px;border:1px solid #E9E4F8;">' + Calc.formatINR(b.share, sym) + '</td>' +
        '<td style="padding:8px;border:1px solid #E9E4F8;font-weight:700;">' + label + '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';

    html += '<h3 style="font-size:14px;color:#4C1D95;margin:0 0 8px;">Recommended Settlements</h3>';
    if (simplifiedTx.length === 0) {
      html += '<p style="font-size:12px;color:#059669;margin-bottom:18px;">All balances are settled.</p>';
    } else {
      html += '<ul style="font-size:12px;margin:0 0 18px 18px;">';
      simplifiedTx.forEach(function (tx) {
        html += '<li style="margin-bottom:4px;"><strong>' + escapeHtml(tx.fromName) + '</strong> pays <strong>' + Calc.formatINR(tx.amount, sym) + '</strong> to <strong>' + escapeHtml(tx.toName) + '</strong></li>';
      });
      html += '</ul>';
    }

    html += '<h3 style="font-size:14px;color:#4C1D95;margin:0 0 8px;">Expense Transactions (' + expenses.length + ')</h3>' +
      '<table style="width:100%;border-collapse:collapse;font-size:12px;">' +
      '<thead><tr style="background:#F5F3FF;text-align:left;">' +
      '<th style="padding:7px;border:1px solid #DDD6FE;">Date</th>' +
      '<th style="padding:7px;border:1px solid #DDD6FE;">Title</th>' +
      '<th style="padding:7px;border:1px solid #DDD6FE;">Category</th>' +
      '<th style="padding:7px;border:1px solid #DDD6FE;">Paid By</th>' +
      '<th style="padding:7px;border:1px solid #DDD6FE;">Split</th>' +
      '<th style="padding:7px;border:1px solid #DDD6FE;">Amount</th>' +
      '</tr></thead><tbody>';

    expenses.forEach(function (exp) {
      html += '<tr>' +
        '<td style="padding:7px;border:1px solid #E9E4F8;">' + escapeHtml(exp.date) + '</td>' +
        '<td style="padding:7px;border:1px solid #E9E4F8;">' + escapeHtml(exp.title) + '</td>' +
        '<td style="padding:7px;border:1px solid #E9E4F8;">' + escapeHtml(exp.category) + '</td>' +
        '<td style="padding:7px;border:1px solid #E9E4F8;">' + escapeHtml(memberName(exp.paidBy)) + '</td>' +
        '<td style="padding:7px;border:1px solid #E9E4F8;text-transform:capitalize;">' + escapeHtml(exp.splitMethod) + '</td>' +
        '<td style="padding:7px;border:1px solid #E9E4F8;font-weight:700;">' + Calc.formatINR(exp.amount, sym) + '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';

    container.innerHTML = html;
    window.print();
  }

  global.SplitSmart = global.SplitSmart || {};
  global.SplitSmart.Export = {
    exportGroupCSV: exportGroupCSV,
    downloadGroupPDF: downloadGroupPDF,
    printGroupReport: printGroupReport
  };
})(window);
