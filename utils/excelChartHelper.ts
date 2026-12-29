import JSZip from 'jszip';

export interface BalanceChartItem {
  name: string;
  netBalance: number;
}

export interface EmbedBalanceChartOptions {
  sheetName: string;
  headerRow: number;
  dataStartRow: number;
  dataEndRow: number;
  nameColLetter: string;
  valueColLetter: string;
  chartTitle: string;
  items: BalanceChartItem[];
  anchor: {
    fromCol: number; // 0-indexed
    fromRow: number; // 0-indexed
    toCol: number;   // 0-indexed exclusive right boundary
    toRow: number;   // 0-indexed exclusive bottom boundary
  };
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function quoteSheetName(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function nextRelationshipId(relsXml: string): string {
  const matches = Array.from(relsXml.matchAll(/Id="rId(\d+)"/g));
  const maxId = matches.reduce((max, m) => Math.max(max, Number(m[1])), 0);
  return `rId${maxId + 1}`;
}

function findWorksheetPath(workbookXml: string, workbookRelsXml: string, sheetName: string): string | null {
  const escapedTargetName = escapeXmlAttr(sheetName);
  const sheetTagRegex = /<sheet\b[^>]*>/g;
  let rId: string | null = null;

  for (const match of workbookXml.matchAll(sheetTagRegex)) {
    const tag = match[0];
    const nameMatch = tag.match(/\bname="([^"]+)"/);
    if (nameMatch && (nameMatch[1] === sheetName || nameMatch[1] === escapedTargetName)) {
      const rIdMatch = tag.match(/\br:id="([^"]+)"/);
      if (rIdMatch) {
        rId = rIdMatch[1];
        break;
      }
    }
  }

  if (!rId) return null;

  const relTagRegex = /<Relationship\b[^>]*>/g;
  for (const match of workbookRelsXml.matchAll(relTagRegex)) {
    const tag = match[0];
    const idMatch = tag.match(/\bId="([^"]+)"/);
    if (idMatch && idMatch[1] === rId) {
      const targetMatch = tag.match(/\bTarget="([^"]+)"/);
      if (targetMatch) {
        const cleanTarget = targetMatch[1].replace(/^\/+/, '');
        return cleanTarget.startsWith('xl/') ? cleanTarget : `xl/${cleanTarget}`;
      }
    }
  }

  return null;
}

function buildChartXml(options: EmbedBalanceChartOptions): string {
  const {
    sheetName,
    headerRow,
    dataStartRow,
    dataEndRow,
    nameColLetter,
    valueColLetter,
    chartTitle,
    items,
  } = options;

  const quotedSheet = quoteSheetName(sheetName);
  const seriesTitleRef = `${quotedSheet}!$${valueColLetter}$${headerRow}`;
  const categoriesRef = `${quotedSheet}!$${nameColLetter}$${dataStartRow}:$${nameColLetter}$${dataEndRow}`;
  const valuesRef = `${quotedSheet}!$${valueColLetter}$${dataStartRow}:$${valueColLetter}$${dataEndRow}`;

  const dataPointsXml = items
    .map((item, idx) => {
      const colorHex = item.netBalance < 0 ? '0D9488' : 'E11D48';
      return `<c:dPt><c:idx val="${idx}"/><c:invertIfNegative val="0"/><c:spPr><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr></c:dPt>`;
    })
    .join('');

  const catCachePtsXml = items
    .map((item, idx) => `<c:pt idx="${idx}"><c:v>${escapeXmlText(item.name)}</c:v></c:pt>`)
    .join('');

  const valCachePtsXml = items
    .map((item, idx) => `<c:pt idx="${idx}"><c:v>${Number(item.netBalance.toFixed(2))}</c:v></c:pt>`)
    .join('');

  const catAxId = '100001';
  const valAxId = '100002';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/>
  <c:lang val="en-US"/>
  <c:roundedCorners val="0"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr>
              <a:defRPr sz="1300" b="1">
                <a:solidFill><a:srgbClr val="1F2937"/></a:solidFill>
              </a:defRPr>
            </a:pPr>
            <a:r>
              <a:rPr lang="en-US" sz="1300" b="1">
                <a:solidFill><a:srgbClr val="1F2937"/></a:solidFill>
              </a:rPr>
              <a:t>${escapeXmlText(chartTitle)}</a:t>
            </a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:layout/>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="bar"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="0"/>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:tx>
            <c:strRef>
              <c:f>${escapeXmlText(seriesTitleRef)}</c:f>
              <c:strCache>
                <c:ptCount val="1"/>
                <c:pt idx="0"><c:v>Net Balance</c:v></c:pt>
              </c:strCache>
            </c:strRef>
          </c:tx>
          <c:spPr>
            <a:solidFill><a:srgbClr val="E11D48"/></a:solidFill>
            <a:ln><a:noFill/></a:ln>
          </c:spPr>
          <c:invertIfNegative val="0"/>
          ${dataPointsXml}
          <c:dLbls>
            <c:numFmt formatCode="#,##0.00" sourceLinked="0"/>
            <c:txPr>
              <a:bodyPr/>
              <a:lstStyle/>
              <a:p>
                <a:pPr>
                  <a:defRPr sz="900" b="1">
                    <a:solidFill><a:srgbClr val="1F2937"/></a:solidFill>
                  </a:defRPr>
                </a:pPr>
                <a:endParaRPr lang="en-US"/>
              </a:p>
            </c:txPr>
            <c:dLblPos val="outEnd"/>
            <c:showLegendKey val="0"/>
            <c:showVal val="1"/>
            <c:showCatName val="0"/>
            <c:showSerName val="0"/>
            <c:showPercent val="0"/>
            <c:showBubbleSize val="0"/>
            <c:showLeaderLines val="0"/>
          </c:dLbls>
          <c:cat>
            <c:strRef>
              <c:f>${escapeXmlText(categoriesRef)}</c:f>
              <c:strCache>
                <c:ptCount val="${items.length}"/>
                ${catCachePtsXml}
              </c:strCache>
            </c:strRef>
          </c:cat>
          <c:val>
            <c:numRef>
              <c:f>${escapeXmlText(valuesRef)}</c:f>
              <c:numCache>
                <c:formatCode>#,##0.00</c:formatCode>
                <c:ptCount val="${items.length}"/>
                ${valCachePtsXml}
              </c:numCache>
            </c:numRef>
          </c:val>
        </c:ser>
        <c:dLbls>
          <c:numFmt formatCode="#,##0.00" sourceLinked="0"/>
          <c:dLblPos val="outEnd"/>
          <c:showLegendKey val="0"/>
          <c:showVal val="1"/>
          <c:showCatName val="0"/>
          <c:showSerName val="0"/>
          <c:showPercent val="0"/>
          <c:showBubbleSize val="0"/>
        </c:dLbls>
        <c:gapWidth val="60"/>
        <c:overlap val="0"/>
        <c:axId val="${catAxId}"/>
        <c:axId val="${valAxId}"/>
      </c:barChart>
      <c:catAx>
        <c:axId val="${catAxId}"/>
        <c:scaling><c:orientation val="maxMin"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="l"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="low"/>
        <c:spPr><a:ln w="12700"><a:solidFill><a:srgbClr val="64748B"/></a:solidFill></a:ln></c:spPr>
        <c:txPr>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr>
              <a:defRPr sz="950">
                <a:solidFill><a:srgbClr val="1F2937"/></a:solidFill>
              </a:defRPr>
            </a:pPr>
            <a:endParaRPr lang="en-US"/>
          </a:p>
        </c:txPr>
        <c:crossAx val="${valAxId}"/>
        <c:crosses val="max"/>
        <c:auto val="1"/>
        <c:lblAlgn val="ctr"/>
        <c:lblOffset val="100"/>
        <c:noMultiLvlLbl val="0"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="${valAxId}"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="b"/>
        <c:majorGridlines>
          <c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln></c:spPr>
        </c:majorGridlines>
        <c:numFmt formatCode="#,##0" sourceLinked="0"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="94A3B8"/></a:solidFill></a:ln></c:spPr>
        <c:txPr>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr>
              <a:defRPr sz="900">
                <a:solidFill><a:srgbClr val="475569"/></a:solidFill>
              </a:defRPr>
            </a:pPr>
            <a:endParaRPr lang="en-US"/>
          </a:p>
        </c:txPr>
        <c:crossAx val="${catAxId}"/>
        <c:crosses val="autoZero"/>
        <c:crossBetween val="between"/>
      </c:valAx>
    </c:plotArea>
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln>
  </c:spPr>
</c:chartSpace>`;
}

function buildDrawingXml(options: EmbedBalanceChartOptions): string {
  const { fromCol, fromRow, toCol, toRow } = options.anchor;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <xdr:twoCellAnchor editAs="oneCell">
    <xdr:from>
      <xdr:col>${fromCol}</xdr:col>
      <xdr:colOff>0</xdr:colOff>
      <xdr:row>${fromRow}</xdr:row>
      <xdr:rowOff>0</xdr:rowOff>
    </xdr:from>
    <xdr:to>
      <xdr:col>${toCol}</xdr:col>
      <xdr:colOff>0</xdr:colOff>
      <xdr:row>${toRow}</xdr:row>
      <xdr:rowOff>0</xdr:rowOff>
    </xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="2" name="${escapeXmlAttr(options.chartTitle)}"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm>
        <a:off x="0" y="0"/>
        <a:ext cx="0" cy="0"/>
      </xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;
}

/**
 * Post-processes an ExcelJS `.xlsx` buffer to embed a native OOXML 2-D horizontal
 * clustered bar chart bound to the sorted summary table on `options.sheetName`.
 */
export async function embedHorizontalBarChartInXlsx(
  buffer: ArrayBuffer | Uint8Array,
  options: EmbedBalanceChartOptions,
): Promise<ArrayBuffer> {
  if (options.items.length === 0) {
    if (buffer instanceof ArrayBuffer) return buffer;
    const copy = new Uint8Array(buffer.byteLength);
    copy.set(buffer);
    return copy.buffer;
  }

  const zip = await JSZip.loadAsync(buffer);
  const workbookXml = await zip.file('xl/workbook.xml')?.async('string');
  const workbookRelsXml = await zip.file('xl/_rels/workbook.xml.rels')?.async('string');
  const contentTypesXml = await zip.file('[Content_Types].xml')?.async('string');

  if (!workbookXml || !workbookRelsXml || !contentTypesXml) {
    throw new Error('Invalid XLSX workbook structure while embedding chart.');
  }

  const sheetPath = findWorksheetPath(workbookXml, workbookRelsXml, options.sheetName);
  if (!sheetPath) {
    throw new Error(`Worksheet "${options.sheetName}" not found in workbook.`);
  }

  const sheetXml = await zip.file(sheetPath)?.async('string');
  if (!sheetXml) {
    throw new Error(`Worksheet XML "${sheetPath}" missing from workbook.`);
  }

  let chartIdx = 1;
  while (zip.file(`xl/charts/chart${chartIdx}.xml`)) chartIdx++;
  const chartPartName = `xl/charts/chart${chartIdx}.xml`;

  let drawingIdx = 1;
  while (zip.file(`xl/drawings/drawing${drawingIdx}.xml`)) drawingIdx++;
  const drawingPartName = `xl/drawings/drawing${drawingIdx}.xml`;
  const drawingRelsName = `xl/drawings/_rels/drawing${drawingIdx}.xml.rels`;

  zip.file(chartPartName, buildChartXml(options));
  zip.file(drawingPartName, buildDrawingXml(options));
  zip.file(
    drawingRelsName,
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartIdx}.xml"/>
</Relationships>`,
  );

  // Add/update worksheet rels for drawing
  const sheetFileName = sheetPath.split('/').pop()!;
  const sheetRelsPath = `xl/worksheets/_rels/${sheetFileName}.rels`;
  const existingSheetRels = await zip.file(sheetRelsPath)?.async('string');
  const drawingRelId = existingSheetRels ? nextRelationshipId(existingSheetRels) : 'rId1';
  const drawingRelTag = `<Relationship Id="${drawingRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingIdx}.xml"/>`;

  if (existingSheetRels) {
    zip.file(sheetRelsPath, existingSheetRels.replace('</Relationships>', `${drawingRelTag}</Relationships>`));
  } else {
    zip.file(
      sheetRelsPath,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drawingRelTag}</Relationships>`,
    );
  }

  // Insert <drawing r:id="..."/> in schema-valid order (before picture/tableParts/extLst/legacyDrawing or </worksheet>)
  const drawingNode = `<drawing r:id="${drawingRelId}"/>`;
  const insertAnchorMatch = sheetXml.match(/<(picture|tableParts|extLst|legacyDrawing)\b|<\/worksheet>/);
  const updatedSheetXml = insertAnchorMatch
    ? sheetXml.replace(insertAnchorMatch[0], `${drawingNode}${insertAnchorMatch[0]}`)
    : sheetXml.replace('</worksheet>', `${drawingNode}</worksheet>`);
  zip.file(sheetPath, updatedSheetXml);

  // Register ContentTypes for chart & drawing
  const overrides = [
    `<Override PartName="/${chartPartName}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`,
    `<Override PartName="/${drawingPartName}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
  ].join('');
  zip.file('[Content_Types].xml', contentTypesXml.replace('</Types>', `${overrides}</Types>`));

  return zip.generateAsync({ type: 'arraybuffer' });
}
