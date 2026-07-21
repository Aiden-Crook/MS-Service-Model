import PizZip from 'pizzip';
import { logger } from '../../utils/logger';

/**
 * Chart data interface for defining chart content and styling
 */
export interface ChartData {
  type?: 'bar' | 'column' | 'line' | 'pie' | 'area';
  title?: string;
  categories: string[];
  series: ChartSeries[];
  width?: number; // in EMUs (914400 EMUs = 1 inch)
  height?: number; // in EMUs
  style?: ChartStyle;
}

export interface ChartSeries {
  name: string;
  values: number[];
  color?: string; // Hex color code
}

export interface ChartStyle {
  type: 'bar' | 'column' | 'line' | 'pie' | 'area';
  showLegend?: boolean;
  showDataLabels?: boolean;
  showAxis?: boolean;
  theme?: 'office' | 'business' | 'technical' | 'elegant';
}

/**
 * Chart Engine for generating OpenXML charts in DOCX documents
 * Integrates with existing DocxEngine architecture
 */
export class ChartEngine {
  private static nextChartId = 1000;

  /**
   * Creates a chart drawing XML with proper OpenXML structure
   */
  static createChartDrawing(
    chartData: ChartData,
    zip: PizZip,
    relsContent: string,
    chartCounter: number
  ): { drawingXml: string; updatedRels: string; nextRid: number } {
    const chartId = this.nextChartId++;
    const rId = `rIdChart${chartCounter}`;
    
    // Generate chart XML content
    const chartXml = this.buildChartXml(chartData, chartId);
    
    // Add chart to ZIP
    const chartPath = `word/charts/chart${chartCounter}.xml`;
    zip.file(chartPath, chartXml);
    
    // Add relationship for chart
    const chartRel = `  <Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart${chartCounter}.xml"/>`;
    const updatedRels = relsContent.replace('</Relationships>', `${chartRel}\n</Relationships>`);
    
    // Create drawing XML for the chart
    const drawingXml = this.buildDrawingXml(chartData, rId, chartId);
    
    return {
      drawingXml,
      updatedRels,
      nextRid: chartCounter + 1
    };
  }

  /**
   * Builds the chart XML content (OpenXML Chart DrawingML)
   */
  private static buildChartXml(chartData: ChartData, chartId: number): string {
    const width = chartData.width || 5486400; // 6 inches in EMUs
    const height = chartData.height || 3200400; // 3.5 inches in EMUs
    
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/>
  <c:lang val="en-US"/>
  <c:roundedCorners val="0"/>
  <c:chart>
    ${this.buildChartTitle(chartData.title)}
    ${this.buildChartPlotArea(chartData, chartId)}
    ${this.buildChartLegend(chartData.style?.showLegend)}
  </c:chart>
</c:chartSpace>`;
  }

  /**
   * Builds chart title section
   */
  private static buildChartTitle(title?: string): string {
    if (!title) return '';
    
    return `<c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr rot="0" spcFirstLastPara="1" vertOverflow="ellipsis" vert="horz" wrap="square" anchor="ctr" anchorCtr="1"/>
          <a:lstStyle/>
          <a:p>
            <a:pPr algn="ctr"/>
            <a:r>
              <a:rPr lang="en-US" sz="1400" b="0"/>
              <a:t>${this.escapeXml(title)}</a:t>
            </a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>`;
  }

  /**
   * Builds chart plot area based on chart type
   */
  private static buildChartPlotArea(chartData: ChartData, chartId: number): string {
    const chartType = chartData.type || chartData.style?.type || 'column';
    
    switch (chartType) {
      case 'bar':
        return this.buildBarChart(chartData, chartId);
      case 'column':
        return this.buildColumnChart(chartData, chartId);
      case 'line':
        return this.buildLineChart(chartData, chartId);
      case 'pie':
        return this.buildPieChart(chartData, chartId);
      case 'area':
        return this.buildAreaChart(chartData, chartId);
      default:
        return this.buildColumnChart(chartData, chartId);
    }
  }

  /**
   * Builds column chart plot area
   */
  private static buildColumnChart(chartData: ChartData, chartId: number): string {
    return `<c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="col"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="1"/>
        ${this.buildChartSeries(chartData)}
        ${this.buildChartAxis('cat', chartData.categories, 'Bottom')}
        ${this.buildChartAxis('val', undefined, 'Left')}
      </c:barChart>
    </c:plotArea>`;
  }

  /**
   * Builds bar chart plot area
   */
  private static buildBarChart(chartData: ChartData, chartId: number): string {
    return `<c:plotArea>
      <c:layout/>
      <c:barChart>
        <c:barDir val="bar"/>
        <c:grouping val="clustered"/>
        <c:varyColors val="1"/>
        ${this.buildChartSeries(chartData)}
        ${this.buildChartAxis('cat', chartData.categories, 'Left')}
        ${this.buildChartAxis('val', undefined, 'Bottom')}
      </c:barChart>
    </c:plotArea>`;
  }

  /**
   * Builds line chart plot area
   */
  private static buildLineChart(chartData: ChartData, chartId: number): string {
    return `<c:plotArea>
      <c:layout/>
      <c:lineChart>
        <c:grouping val="standard"/>
        ${this.buildChartSeries(chartData, true)}
        ${this.buildChartAxis('cat', chartData.categories, 'Bottom')}
        ${this.buildChartAxis('val', undefined, 'Left')}
      </c:lineChart>
    </c:plotArea>`;
  }

  /**
   * Builds pie chart plot area
   */
  private static buildPieChart(chartData: ChartData, chartId: number): string {
    if (chartData.series.length === 0) return '';
    
    return `<c:plotArea>
      <c:layout/>
      <c:pieChart>
        <c:varyColors val="1"/>
        ${this.buildPieSeries(chartData.series[0], chartData.categories)}
      </c:pieChart>
    </c:plotArea>`;
  }

  /**
   * Builds area chart plot area
   */
  private static buildAreaChart(chartData: ChartData, chartId: number): string {
    return `<c:plotArea>
      <c:layout/>
      <c:areaChart>
        <c:grouping val="standard"/>
        ${this.buildChartSeries(chartData, true)}
        ${this.buildChartAxis('cat', chartData.categories, 'Bottom')}
        ${this.buildChartAxis('val', undefined, 'Left')}
      </c:areaChart>
    </c:plotArea>`;
  }

  /**
   * Builds chart series data with embedded data (not Excel references)
   */
  private static buildChartSeries(chartData: ChartData, isLineChart: boolean = false): string {
    return chartData.series.map((series, index) => {
      const colorAttr = series.color ? `>
          <c:spPr>
            <a:solidFill>
              <a:srgbClr val="${series.color.replace('#', '')}"/>
            </a:solidFill>
            <a:ln>
              <a:solidFill>
                <a:srgbClr val="${series.color.replace('#', '')}"/>
              </a:solidFill>
            </a:ln>
          </c:spPr>` : '>';
      
      return `<c:ser>
        <c:idx val="${index}"/>
        <c:order val="${index}"/>
        <c:tx>
          <c:strCache>
            <c:ptCount val="1"/>
            <c:pt idx="0">
              <c:v>${this.escapeXml(series.name)}</c:v>
            </c:pt>
          </c:strCache>
        </c:tx>
        <c:cat>
          <c:strCache>
            <c:ptCount val="${chartData.categories.length}"/>
            ${chartData.categories.map((cat, catIndex) => `
              <c:pt idx="${catIndex}">
                <c:v>${this.escapeXml(cat)}</c:v>
              </c:pt>`).join('')}
          </c:strCache>
        </c:cat>
        <c:val>
          <c:numCache>
            <c:ptCount val="${series.values.length}"/>
            ${series.values.map((val, valIndex) => `
              <c:pt idx="${valIndex}">
                <c:v>${val}</c:v>
              </c:pt>`).join('')}
          </c:numCache>
        </c:val>
        ${isLineChart ? '<c:marker><c:symbol val="none"/></c:marker>' : ''}
      </c:ser>`;
    }).join('\n');
  }

  /**
   * Builds pie chart series with embedded data
   */
  private static buildPieSeries(series: ChartSeries, categories: string[]): string {
    return `<c:ser>
      <c:idx val="0"/>
      <c:order val="0"/>
      <c:tx>
        <c:strCache>
          <c:ptCount val="1"/>
          <c:pt idx="0">
            <c:v>${this.escapeXml(series.name)}</c:v>
          </c:pt>
        </c:strCache>
      </c:tx>
      <c:cat>
        <c:strCache>
          <c:ptCount val="${categories.length}"/>
          ${categories.map((cat, catIndex) => `
            <c:pt idx="${catIndex}">
              <c:v>${this.escapeXml(cat)}</c:v>
            </c:pt>`).join('')}
        </c:strCache>
      </c:cat>
      <c:val>
        <c:numCache>
          <c:ptCount val="${series.values.length}"/>
          ${series.values.map((val, valIndex) => `
            <c:pt idx="${valIndex}">
              <c:v>${val}</c:v>
            </c:pt>`).join('')}
        </c:numCache>
      </c:val>
    </c:ser>`;
  }

  /**
   * Builds chart axis
   */
  private static buildChartAxis(type: 'cat' | 'val', categories?: string[], pos: 'Bottom' | 'Left' | 'Right' | 'Top' = 'Bottom'): string {
    if (type === 'cat' && categories) {
      return `<c:${type}Ax>
        <c:axId val="${type === 'cat' ? 1 : 2}"/>
        <c:scaling>
          <c:orientation val="minMax"/>
        </c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${pos.toLowerCase()}"/>
        <c:majorGridlines/>
        <c:numFmt formatCode="General" sourceLinked="1"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="${type === 'cat' ? 2 : 1}"/>
        <c:crosses val="autoZero"/>
        <c:auto val="1"/>
        <c:lblAlgn val="ctr"/>
        <c:lblOffset val="100"/>
      </c:${type}Ax>`;
    } else {
      return `<c:${type}Ax>
        <c:axId val="${type === 'cat' ? 1 : 2}"/>
        <c:scaling>
          <c:orientation val="minMax"/>
        </c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${pos.toLowerCase()}"/>
        <c:majorGridlines/>
        <c:numFmt formatCode="General" sourceLinked="1"/>
        <c:majorTickMark val="out"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="${type === 'cat' ? 2 : 1}"/>
        <c:crosses val="autoZero"/>
        <c:auto val="1"/>
      </c:${type}Ax>`;
    }
  }

  /**
   * Builds chart legend
   */
  private static buildChartLegend(showLegend?: boolean): string {
    if (showLegend === false) return '';
    
    return `<c:legend>
      <c:legendPos val="r"/>
      <c:layout/>
      <c:overlay val="0"/>
    </c:legend>`;
  }

  /**
   * Builds the drawing XML that embeds the chart in the document
   */
  private static buildDrawingXml(chartData: ChartData, rId: string, chartId: number): string {
    const width = chartData.width || 5486400; // 6 inches in EMUs
    const height = chartData.height || 3200400; // 3.5 inches in EMUs
    
    return `<w:drawing>
      <wp:inline distT="0" distB="0" distL="0" distR="0">
        <wp:extent cx="${width}" cy="${height}"/>
        <wp:docPr id="${chartId}" name="Chart ${chartId}"/>
        <wp:cNvGraphicFramePr>
          <a:graphicFrameLocks noChangeAspect="1"/>
        </wp:cNvGraphicFramePr>
        <a:graphic>
          <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
            <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${rId}"/>
          </a:graphicData>
        </a:graphic>
      </wp:inline>
    </w:drawing>`;
  }

  /**
   * Escapes XML special characters
   */
  private static escapeXml(unsafe: string): string {
    return unsafe.replace(/[<>&'"\n\r]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
        case '\n': return '&#10;';
        case '\r': return '&#13;';
        default: return c;
      }
    });
  }

  /**
   * Updates content types to include chart support
   */
  static updateContentTypes(contentTypes: string): string {
    let updated = contentTypes;
    
    // Add chart content type if missing
    if (!updated.includes('application/vnd.openxmlformats-officedocument.drawingml.chart+xml')) {
      const chartType = '  <Default Extension="xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>';
      updated = updated.replace('</Types>', `${chartType}\n</Types>`);
    }
    
    // Ensure charts directory override
    if (!updated.includes('charts/chart')) {
      const chartOverride = '  <Override PartName="/word/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>';
      updated = updated.replace('</Types>', `${chartOverride}\n</Types>`);
    }
    
    return updated;
  }
}