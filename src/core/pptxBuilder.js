/**
 * Zero-dependency native OOXML PowerPoint (.pptx) binary generator.
 * Produces a standards-compliant 16:9 widescreen 5-slide executive deck
 * that opens cleanly in Microsoft PowerPoint, Apple Keynote, and Google Slides
 * with zero external libraries or remote rendering servers required.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const crc = crc32(dataBuf);
    const size = dataBuf.length;

    // Local file header (30 bytes + name)
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4); // version needed
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(0, 8); // STORE (uncompressed, universally supported)
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(size, 18);
    lh.writeUInt32LE(size, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);

    localParts.push(lh, nameBuf, dataBuf);

    // Central directory header (46 bytes + name)
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(size, 20);
    ch.writeUInt32LE(size, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);

    centralParts.push(ch, nameBuf);
    offset += lh.length + nameBuf.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function inToEmu(inches) {
  return Math.round(inches * 914400);
}

function shapeRect(id, name, xIn, yIn, wIn, hIn, fillHex, borderHex = null) {
  const ln = borderHex
    ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${borderHex}"/></a:solidFill></a:ln>`
    : `<a:ln><a:noFill/></a:ln>`;
  return `<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="${id}" name="${escXml(name)}"/>
    <p:cNvSpPr/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm><a:off x="${inToEmu(xIn)}" y="${inToEmu(yIn)}"/><a:ext cx="${inToEmu(wIn)}" cy="${inToEmu(hIn)}"/></a:xfrm>
    <a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom>
    <a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill>
    ${ln}
  </p:spPr>
  <p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody>
</p:sp>`;
}

function textBox(id, name, xIn, yIn, wIn, hIn, paragraphs) {
  const pXml = paragraphs
    .map((p) => {
      const sz = Math.round((p.size || 14) * 100);
      const color = p.color || '0F172A';
      const bold = p.bold ? ' b="1"' : '';
      const align = p.align ? ` algn="${p.align}"` : '';
      const spaceAfter = p.spaceAfter != null ? `<a:spcAft><a:spcPts val="${Math.round(p.spaceAfter * 100)}"/></a:spcAft>` : '';
      return `<a:p><a:pPr${align}>${spaceAfter}</a:pPr><a:r><a:rPr lang="en-US" sz="${sz}"${bold} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escXml(p.text)}</a:t></a:r></a:p>`;
    })
    .join('\n');

  return `<p:sp>
  <p:nvSpPr>
    <p:cNvPr id="${id}" name="${escXml(name)}"/>
    <p:cNvSpPr txBox="1"/>
    <p:nvPr/>
  </p:nvSpPr>
  <p:spPr>
    <a:xfrm><a:off x="${inToEmu(xIn)}" y="${inToEmu(yIn)}"/><a:ext cx="${inToEmu(wIn)}" cy="${inToEmu(hIn)}"/></a:xfrm>
    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
    <a:noFill/>
  </p:spPr>
  <p:txBody>
    <a:bodyPr wrap="square" lIns="72000" tIns="45000" rIns="72000" bIns="45000"/>
    <a:lstStyle/>
    ${pXml}
  </p:txBody>
</p:sp>`;
}

function wrapSlide(bgHex, shapesXml) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="${bgHex}"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm>
      </p:grpSpPr>
      ${shapesXml}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

function verdictColor(verdict) {
  if (verdict === 'GO') return '00875A';
  if (verdict === 'CONDITIONAL_GO') return 'D97706';
  return 'DE350B';
}

function buildSlide1(analysis) {
  const s = analysis.slides[0];
  const vc = verdictColor(analysis.verdict);
  const shapes = [
    shapeRect(2, 'AccentBar', 0.65, 0.7, 0.14, 5.9, '2684FF'),
    shapeRect(3, 'VerdictPill', 1.05, 0.85, 3.8, 0.52, vc),
    textBox(4, 'VerdictText', 1.1, 0.88, 3.7, 0.45, [
      { text: s.badge, size: 13, bold: true, color: 'FFFFFF' },
    ]),
    textBox(5, 'Title', 1.05, 1.65, 11.4, 1.5, [
      { text: s.title, size: 34, bold: true, color: 'FFFFFF', spaceAfter: 8 },
      { text: s.subtitle, size: 15, color: '94A3B8' },
    ]),
    shapeRect(6, 'SummaryCard', 1.05, 3.55, 11.4, 2.55, '1E293B', '334155'),
    textBox(7, 'SummaryBullets', 1.3, 3.75, 10.9, 2.2, [
      { text: 'EXECUTIVE SNAPSHOT', size: 11, bold: true, color: '60A5FA', spaceAfter: 8 },
      ...s.bullets.map((b) => ({ text: `•  ${b}`, size: 15, color: 'E2E8F0', spaceAfter: 7 })),
    ]),
    textBox(8, 'Footer', 1.05, 6.72, 11.4, 0.4, [
      {
        text: `Generated by ContextDeck Studio (Atlassian Forge + Rovo MCP)  |  Receipt: ${analysis.receiptId}  |  SHA-256: ${analysis.receiptHash}`,
        size: 10,
        color: '64748B',
      },
    ]),
  ];
  return wrapSlide('0F172A', shapes.join('\n'));
}

function buildSlide2(analysis) {
  const s = analysis.slides[1];
  const shapes = [
    shapeRect(2, 'TopStripe', 0, 0, 13.333, 0.12, '0052CC'),
    textBox(3, 'Header', 0.65, 0.4, 12.0, 1.0, [
      { text: s.title, size: 26, bold: true, color: '0F172A', spaceAfter: 4 },
      { text: s.subtitle, size: 13, color: '475569' },
    ]),
  ];

  let nextId = 10;
  s.metrics.forEach((m, i) => {
    const colX = 0.65 + i * 3.05;
    const accent = m.score >= 20 ? '00875A' : m.score >= 13 ? 'D97706' : 'DE350B';
    shapes.push(
      shapeRect(nextId++, `CardBg${i}`, colX, 1.65, 2.85, 2.35, 'FFFFFF', 'CBD5E1'),
      shapeRect(nextId++, `CardTop${i}`, colX, 1.65, 2.85, 0.12, accent),
      textBox(nextId++, `CardTxt${i}`, colX + 0.18, 1.9, 2.5, 1.95, [
        { text: m.name.toUpperCase(), size: 10, bold: true, color: '64748B', spaceAfter: 8 },
        { text: `${m.score} / ${m.max}`, size: 30, bold: true, color: accent, spaceAfter: 8 },
        { text: m.detail, size: 12, color: '334155' },
      ])
    );
  });

  shapes.push(
    shapeRect(nextId++, 'InsightBox', 0.65, 4.35, 12.0, 2.2, 'EFF6FF', 'BFDBFE'),
    textBox(nextId++, 'InsightText', 0.9, 4.55, 11.5, 1.8, [
      { text: 'KEY TAKEAWAYS FOR LEADERSHIP', size: 11, bold: true, color: '1D4ED8', spaceAfter: 8 },
      ...s.bullets.map((b) => ({ text: `•  ${b}`, size: 14, color: '1E293B', spaceAfter: 7 })),
    ]),
    textBox(nextId++, 'Footer2', 0.65, 6.85, 12.0, 0.35, [
      { text: `ContextDeck Studio  |  ${analysis.projectKey}  |  Slide 2 of 5  |  ${analysis.receiptId}`, size: 10, color: '64748B' },
    ])
  );
  return wrapSlide('F8FAFC', shapes.join('\n'));
}

function buildSlide3(analysis) {
  const s = analysis.slides[2];
  const shapes = [
    shapeRect(2, 'TopStripe', 0, 0, 13.333, 0.12, 'DE350B'),
    textBox(3, 'Header', 0.65, 0.4, 12.0, 1.0, [
      { text: s.title, size: 26, bold: true, color: '0F172A', spaceAfter: 4 },
      { text: s.subtitle, size: 13, color: '475569' },
    ]),
    shapeRect(4, 'TableHeader', 0.65, 1.55, 12.0, 0.5, '0F172A'),
    textBox(5, 'THCols', 0.8, 1.63, 11.7, 0.35, [
      { text: 'KEY             PRIORITY     RISK SIGNAL           OWNER                 SUMMARY', size: 11, bold: true, color: 'FFFFFF' },
    ]),
  ];

  let nextId = 10;
  const rows = s.rows.length > 0
    ? s.rows
    : [{ key: 'NONE', priority: '-', risk: 'CLEAR', owner: '-', summary: 'No critical blockers, overdue items, or unowned high-priority tickets detected.' }];

  rows.forEach((r, idx) => {
    const y = 2.12 + idx * 0.72;
    const bg = idx % 2 === 0 ? 'FFFFFF' : 'F1F5F9';
    const rc = r.risk === 'BLOCKED' ? 'DE350B' : r.risk.startsWith('OVERDUE') ? 'D97706' : '0052CC';
    shapes.push(
      shapeRect(nextId++, `RowBg${idx}`, 0.65, y, 12.0, 0.64, bg, 'E2E8F0'),
      textBox(nextId++, `RowKey${idx}`, 0.75, y + 0.12, 1.35, 0.4, [
        { text: r.key, size: 12, bold: true, color: '0052CC' },
      ]),
      textBox(nextId++, `RowPri${idx}`, 2.1, y + 0.12, 1.15, 0.4, [
        { text: r.priority, size: 11, bold: true, color: '334155' },
      ]),
      textBox(nextId++, `RowRisk${idx}`, 3.3, y + 0.12, 1.9, 0.4, [
        { text: r.risk, size: 11, bold: true, color: rc },
      ]),
      textBox(nextId++, `RowOwn${idx}`, 5.25, y + 0.12, 1.9, 0.4, [
        { text: r.owner.slice(0, 18), size: 11, color: r.owner === 'UNASSIGNED' ? 'DE350B' : '334155' },
      ]),
      textBox(nextId++, `RowSum${idx}`, 7.2, y + 0.12, 5.3, 0.42, [
        { text: r.summary.slice(0, 62), size: 11, color: '0F172A' },
      ])
    );
  });

  shapes.push(
    textBox(nextId++, 'Footer3', 0.65, 6.85, 12.0, 0.35, [
      { text: `ContextDeck Studio  |  ${analysis.projectKey}  |  Slide 3 of 5  |  ${analysis.receiptId}`, size: 10, color: '64748B' },
    ])
  );
  return wrapSlide('F8FAFC', shapes.join('\n'));
}

function buildSlide4(analysis) {
  const s = analysis.slides[3];
  const st = s.stats;
  const shapes = [
    shapeRect(2, 'TopStripe', 0, 0, 13.333, 0.12, '6554C0'),
    textBox(3, 'Header', 0.65, 0.4, 12.0, 1.0, [
      { text: s.title, size: 26, bold: true, color: '0F172A', spaceAfter: 4 },
      { text: s.subtitle, size: 13, color: '475569' },
    ]),
    shapeRect(4, 'StatCard1', 0.65, 1.6, 2.8, 1.45, 'FFFFFF', 'CBD5E1'),
    textBox(5, 'StatTxt1', 0.85, 1.75, 2.4, 1.2, [
      { text: 'JIRA WORK ITEMS', size: 10, bold: true, color: '64748B', spaceAfter: 6 },
      { text: String(st.jiraNodes), size: 28, bold: true, color: '0052CC' },
    ]),
    shapeRect(6, 'StatCard2', 3.7, 1.6, 2.8, 1.45, 'FFFFFF', 'CBD5E1'),
    textBox(7, 'StatTxt2', 3.9, 1.75, 2.4, 1.2, [
      { text: 'CONFLUENCE SPECS', size: 10, bold: true, color: '64748B', spaceAfter: 6 },
      { text: String(st.confluenceNodes), size: 28, bold: true, color: '6554C0' },
    ]),
    shapeRect(8, 'StatCard3', 6.75, 1.6, 2.8, 1.45, 'FFFFFF', 'CBD5E1'),
    textBox(9, 'StatTxt3', 6.95, 1.75, 2.4, 1.2, [
      { text: 'CROSS-PRODUCT LINKS', size: 10, bold: true, color: '64748B', spaceAfter: 6 },
      { text: String(st.crossLinks), size: 28, bold: true, color: '00875A' },
    ]),
    shapeRect(10, 'StatCard4', 9.8, 1.6, 2.85, 1.45, 'FFFFFF', 'CBD5E1'),
    textBox(11, 'StatTxt4', 10.0, 1.75, 2.45, 1.2, [
      { text: 'SPEC-DRIFT ALERTS', size: 10, bold: true, color: '64748B', spaceAfter: 6 },
      { text: String(st.driftAlerts), size: 28, bold: true, color: st.driftAlerts > 0 ? 'DE350B' : '00875A' },
    ]),
    shapeRect(12, 'DriftBox', 0.65, 3.35, 12.0, 3.15, 'FFFFFF', 'CBD5E1'),
    textBox(13, 'DriftList', 0.9, 3.55, 11.5, 2.8, [
      { text: 'SILENT SPEC-DRIFT FINDINGS', size: 11, bold: true, color: '6554C0', spaceAfter: 8 },
      ...s.bullets.map((b) => ({ text: `•  ${b}`, size: 13, color: '1E293B', spaceAfter: 8 })),
    ]),
    textBox(14, 'Footer4', 0.65, 6.85, 12.0, 0.35, [
      { text: `ContextDeck Studio  |  ${analysis.projectKey}  |  Slide 4 of 5  |  ${analysis.receiptId}`, size: 10, color: '64748B' },
    ]),
  ];
  return wrapSlide('F8FAFC', shapes.join('\n'));
}

function buildSlide5(analysis) {
  const s = analysis.slides[4];
  const shapes = [
    shapeRect(2, 'TopStripe', 0, 0, 13.333, 0.12, '00875A'),
    textBox(3, 'Header', 0.65, 0.4, 12.0, 1.0, [
      { text: s.title, size: 26, bold: true, color: '0F172A', spaceAfter: 4 },
      { text: s.subtitle, size: 13, color: '475569' },
    ]),
    shapeRect(4, 'ActionBox', 0.65, 1.65, 12.0, 4.35, 'FFFFFF', 'CBD5E1'),
    textBox(5, 'ActionItems', 0.95, 1.85, 11.4, 3.95, [
      { text: 'NEXT-7-DAYS REMEDIATION QUEUE', size: 11, bold: true, color: '00875A', spaceAfter: 10 },
      ...s.bullets.map((b) => ({ text: b, size: 14, color: '0F172A', spaceAfter: 11 })),
    ]),
    shapeRect(6, 'McpBanner', 0.65, 6.18, 12.0, 0.55, '0F172A'),
    textBox(7, 'McpBannerTxt', 0.85, 6.26, 11.6, 0.38, [
      {
        text: `Atlassian Rovo + MCP Ready: Ask "ContextDeck Director" or call create-mitigation-tasks over rovo:mcp to execute this plan.`,
        size: 11,
        bold: true,
        color: '93C5FD',
      },
    ]),
    textBox(8, 'Footer5', 0.65, 6.85, 12.0, 0.35, [
      { text: `ContextDeck Studio  |  ${analysis.projectKey}  |  Slide 5 of 5  |  ${analysis.receiptId}`, size: 10, color: '64748B' },
    ]),
  ];
  return wrapSlide('F8FAFC', shapes.join('\n'));
}

function buildPptxBuffer(analysis) {
  const slidesXml = [
    buildSlide1(analysis),
    buildSlide2(analysis),
    buildSlide3(analysis),
    buildSlide4(analysis),
    buildSlide5(analysis),
  ];

  const slideOverrides = slidesXml
    .map(
      (_, i) =>
        `  <Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n');

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
${slideOverrides}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const sldIdLst = slidesXml
    .map((_, i) => `    <p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('\n');

  const presentationXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
${sldIdLst}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;

  const presSlideRels = slidesXml
    .map(
      (_, i) =>
        `  <Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n');

  const presentationRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
${presSlideRels}
</Relationships>`;

  const slideMasterXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`;

  const slideMasterRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

  const slideLayoutXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`;

  const slideLayoutRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

  const slideRelXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;

  const themeXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ContextDeck Executive">
  <a:themeElements>
    <a:clrScheme name="ContextDeck">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2>
      <a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="0052CC"/></a:accent1>
      <a:accent2><a:srgbClr val="00875A"/></a:accent2>
      <a:accent3><a:srgbClr val="D97706"/></a:accent3>
      <a:accent4><a:srgbClr val="DE350B"/></a:accent4>
      <a:accent5><a:srgbClr val="6554C0"/></a:accent5>
      <a:accent6><a:srgbClr val="00B8D9"/></a:accent6>
      <a:hlink><a:srgbClr val="0052CC"/></a:hlink>
      <a:folHlink><a:srgbClr val="6554C0"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="ContextDeck">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="ContextDeck">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`;

  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escXml(analysis.briefTitle)}</dc:title>
  <dc:creator>ContextDeck Studio (Atlassian Forge + Rovo MCP)</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${escXml(analysis.generatedAt)}</dcterms:created>
</cp:coreProperties>`;

  const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>ContextDeck Studio</Application>
  <Slides>${slidesXml.length}</Slides>
</Properties>`;

  const entries = [
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rootRels },
    { name: 'docProps/core.xml', content: coreXml },
    { name: 'docProps/app.xml', content: appXml },
    { name: 'ppt/presentation.xml', content: presentationXml },
    { name: 'ppt/_rels/presentation.xml.rels', content: presentationRels },
    { name: 'ppt/slideMasters/slideMaster1.xml', content: slideMasterXml },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', content: slideMasterRels },
    { name: 'ppt/slideLayouts/slideLayout1.xml', content: slideLayoutXml },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', content: slideLayoutRels },
    { name: 'ppt/theme/theme1.xml', content: themeXml },
  ];

  slidesXml.forEach((xml, i) => {
    entries.push({ name: `ppt/slides/slide${i + 1}.xml`, content: xml });
    entries.push({ name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, content: slideRelXml });
  });

  return createZipBuffer(entries);
}

module.exports = { buildPptxBuffer, createZipBuffer };
