function safeAscii(text) {
  if (text == null) return '';
  return String(text)
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/\u20b9/g, 'INR ')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\x20-\x7e\r\n]/g, '?');
}

function pdfEscape(text) {
  return safeAscii(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text, maxChars = 88) {
  const lines = [];
  const rawParagraphs = String(text || '').split(/\r?\n/);
  if (rawParagraphs.length === 0) return [''];
  for (const rawPara of rawParagraphs) {
    const para = rawPara.trim();
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let cur = '';
    for (const w of words) {
      if (!cur) {
        cur = w;
      } else if (cur.length + 1 + w.length <= maxChars) {
        cur += ' ' + w;
      } else {
        lines.push(cur);
        cur = w;
      }
      while (cur.length > maxChars) {
        lines.push(cur.slice(0, maxChars));
        cur = cur.slice(maxChars);
      }
    }
    if (cur) lines.push(cur);
  }
  return lines.length ? lines : [''];
}

function fmtDate(val) {
  if (!val) return 'Not specified';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val).slice(0, 16);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function generateContractPdfBuffer(contractData) {
  const pageW = 595;
  const pageH = 842;
  const marginX = 48;
  const topY = 792;
  const bottomY = 54;

  const pagesOps = [[]];
  let y = topY;

  const newPage = () => {
    pagesOps.push([]);
    y = topY;
  };

  const ensureSpace = (needed) => {
    if (y - needed < bottomY) newPage();
  };

  const drawText = (x, yPos, text, font = 'F1', size = 10, color = [0.12, 0.14, 0.16]) => {
    const [r, g, b] = color;
    pagesOps[pagesOps.length - 1].push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x.toFixed(1)} ${yPos.toFixed(1)} Tm (${pdfEscape(text)}) Tj ET`
    );
  };

  const drawRule = (yPos, color = [0.86, 0.88, 0.90]) => {
    const [r, g, b] = color;
    pagesOps[pagesOps.length - 1].push(
      `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG 0.6 w ${marginX} ${yPos.toFixed(1)} m ${pageW - marginX} ${yPos.toFixed(1)} l S`
    );
  };

  const addSection = (heading, bodyLines, spacingAfter = 10) => {
    ensureSpace(38);
    drawText(marginX, y, heading, 'F2', 11, [0.04, 0.35, 0.24]);
    y -= 6;
    drawRule(y);
    y -= 14;
    for (const line of bodyLines) {
      for (const wl of wrapText(line, 90)) {
        ensureSpace(16);
        drawText(marginX, y, wl, 'F1', 9.5, [0.18, 0.20, 0.22]);
        y -= 13.5;
      }
    }
    y -= spacingAfter;
  };

  const clientInfo = contractData.clientDetails || {};
  const freelancerInfo = contractData.freelancerDetails || {};
  const milestones = contractData.milestones || [];
  const acceptances = contractData.acceptances || [];
  const currency = contractData.currency || 'INR';
  const totalPrice = Number(contractData.totalPrice || 0);

  drawText(marginX, y, 'FREELANCE SERVICE AGREEMENT', 'F2', 16, [0.06, 0.09, 0.12]);
  y -= 18;
  drawText(
    marginX,
    y,
    `Contract #${contractData.contractId}  |  Version v${contractData.versionNumber}  |  Status: ${String(contractData.status || '').replace(/_/g, ' ')}`,
    'F1',
    9.5,
    [0.35, 0.38, 0.42]
  );
  y -= 14;
  drawText(
    marginX,
    y,
    `Project: ${contractData.projectTitle || 'Project'}  |  Generated: ${fmtDate(contractData.createdAt)}`,
    'F1',
    9.5,
    [0.35, 0.38, 0.42]
  );
  y -= 10;
  drawRule(y, [0.04, 0.55, 0.37]);
  y -= 18;

  addSection('1. Contracting Parties', [
    `Client: ${clientInfo.name || 'Client'} (${clientInfo.email || 'N/A'})${clientInfo.company_name ? ` - ${clientInfo.company_name}` : ''}`,
    `Client Location: ${clientInfo.location || 'Not specified'}`,
    `Freelancer: ${freelancerInfo.name || 'Freelancer'} (${freelancerInfo.email || 'N/A'})${freelancerInfo.title ? ` - ${freelancerInfo.title}` : ''}`,
    `Freelancer Location: ${freelancerInfo.location || 'Not specified'}`,
  ]);

  addSection('2. Project Scope & Deliverables', [
    `Scope Summary: ${contractData.scopeSummary || ''}`,
    `Deliverables: ${contractData.deliverables || ''}`,
  ]);

  addSection('3. Commercial Terms, Timeline & Payment Arrangement', [
    `Total Agreed Price: ${currency} ${totalPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    `Estimated Start Date: ${fmtDate(contractData.estimatedStartDate)}`,
    `Completion Deadline: ${fmtDate(contractData.completionDeadline)}`,
    `Payment Arrangement: ${contractData.paymentArrangement || ''}`,
    `Revision Policy: ${contractData.revisionPolicy || ''}`,
  ]);

  const msLines = [];
  milestones.forEach((ms, idx) => {
    const amt = Number(ms.amount || 0);
    const due = fmtDate(ms.due_date || ms.dueDate || ms.deadline);
    msLines.push(
      `${idx + 1}. ${ms.title || 'Milestone'}  |  ${currency} ${amt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}  |  Due: ${due}`
    );
    if (ms.deliverables || ms.description) {
      msLines.push(`   Deliverables: ${ms.deliverables || ms.description}`);
    }
  });
  if (msLines.length === 0) msLines.push('No milestones specified.');
  addSection('4. Agreed Milestone Schedule', msLines);

  addSection('5. Cancellation & Dispute Provisions', [
    contractData.cancellationTerms || '',
    contractData.disputeTerms || '',
  ]);
  addSection('6. Ownership & Transfer of Deliverables', [contractData.ipOwnershipTerms || '']);
  addSection('7. Confidentiality Terms', [contractData.confidentialityTerms || '']);
  if (contractData.additionalTerms) {
    addSection('8. Additional Terms', [contractData.additionalTerms]);
  }

  const accLines = [contractData.acceptanceMechanismNote || ''];
  if (acceptances.length > 0) {
    for (const a of acceptances) {
      accLines.push(
        `* ${String(a.role || '').toUpperCase()} (${a.userName || 'User'} #${a.userId}): ${String(a.status || '').toUpperCase()} on ${fmtDate(a.acceptedAt)} for Contract v${contractData.versionNumber}`
      );
    }
  } else {
    accLines.push('No party acceptances recorded on this version yet.');
  }
  addSection('9. Platform Acceptance Record & Disclosure', accLines);

  const totalPages = pagesOps.length;
  pagesOps.forEach((ops, idx) => {
    const footer = `Contract #${contractData.contractId} v${contractData.versionNumber}  --  Page ${idx + 1} of ${totalPages}`;
    ops.push(
      `BT /F1 8 Tf 0.500 0.530 0.560 rg 1 0 0 1 ${marginX} 28 Tm (${pdfEscape(footer)}) Tj ET`
    );
  });

  const objects = [];
  const pageObjIds = [];
  let nextId = 5;
  for (let i = 0; i < pagesOps.length; i++) {
    pageObjIds.push([nextId, nextId + 1]);
    nextId += 2;
  }

  const kidsStr = pageObjIds.map(([pid]) => `${pid} 0 R`).join(' ');
  objects.push(Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'latin1'));
  objects.push(Buffer.from(`<< /Type /Pages /Kids [ ${kidsStr} ] /Count ${pageObjIds.length} >>`, 'latin1'));
  objects.push(Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', 'latin1'));
  objects.push(Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>', 'latin1'));

  pageObjIds.forEach(([pid, cid], idx) => {
    const stream = Buffer.from(pagesOps[idx].join('\n'), 'latin1');
    const pageDict = Buffer.from(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`,
      'latin1'
    );
    const contentObj = Buffer.concat([
      Buffer.from(`<< /Length ${stream.length} >>\nstream\n`, 'latin1'),
      stream,
      Buffer.from('\nendstream', 'latin1'),
    ]);
    objects.push(pageDict);
    objects.push(contentObj);
  });

  const chunks = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  let byteLen = chunks[0].length;
  const offsets = [0];

  objects.forEach((obj, i) => {
    offsets.push(byteLen);
    const head = Buffer.from(`${i + 1} 0 obj\n`, 'latin1');
    const tail = Buffer.from('\nendobj\n', 'latin1');
    chunks.push(head, obj, tail);
    byteLen += head.length + obj.length + tail.length;
  });

  const xrefPos = byteLen;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, 'latin1'));

  return Buffer.concat(chunks);
}
