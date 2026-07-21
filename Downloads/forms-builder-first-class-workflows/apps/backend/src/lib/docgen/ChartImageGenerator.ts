import { createCanvas } from 'canvas';
import fs from 'fs';
import path from 'path';

interface ChartData {
  title?: string;
  categories: string[];
  series: Array<{
    name: string;
    values: number[];
  }>;
  type?: 'column' | 'bar' | 'pie' | 'line' | 'area';
  width?: number;
  height?: number;
  style?: {
    colors?: string[];
  };
}

const DEFAULT_COLORS = [
  '#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', 
  '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1'
];

const CHART_PADDING = 60;
const LEGEND_HEIGHT = 50;

class ChartImageGenerator {
  private static getColor(index: number, customColors?: string[]): string {
    const colors = customColors || DEFAULT_COLORS;
    return colors[index % colors.length];
  }

  private static drawText(
    ctx: any,
    text: string,
    x: number,
    y: number,
    options: {
      font?: string;
      size?: number;
      align?: 'left' | 'center' | 'right';
      color?: string;
    } = {}
  ): void {
    const {
      font = 'Arial',
      size = 14,
      align = 'left',
      color = '#000000'
    } = options;

    ctx.font = `${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  }

  private static getMaxValue(series: ChartData['series']): number {
    let max = 0;
    series.forEach(s => {
      max = Math.max(max, ...s.values);
    });
    return max;
  }

  private static drawTitle(ctx: any, title: string, width: number): void {
    this.drawText(ctx, title, width / 2, 40, {
      size: 20,
      align: 'center',
      color: '#1F2937'
    });
  }

  private static drawAxes(
    ctx: any,
    x: number,
    y: number,
    width: number,
    height: number,
    categories: string[],
    maxValue: number
  ): void {
    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 1;

    const chartWidth = width - CHART_PADDING * 2;
    const chartHeight = height - CHART_PADDING * 2 - LEGEND_HEIGHT;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + chartHeight);
    ctx.lineTo(x + chartWidth, y + chartHeight);
    ctx.stroke();

    const step = chartWidth / categories.length;
    
    categories.forEach((cat, i) => {
      const xPos = x + (i * step) + (step / 2);
      this.drawText(ctx, cat, xPos, y + chartHeight + 20, {
        size: 11,
        align: 'center'
      });
    });

    const ySteps = 5;
    for (let i = 0; i <= ySteps; i++) {
      const value = (maxValue / ySteps) * i;
      const yPos = y + chartHeight - (chartHeight / ySteps) * i;
      
      ctx.beginPath();
      ctx.moveTo(x, yPos);
      ctx.lineTo(x + chartWidth, yPos);
      ctx.stroke();
      
      this.drawText(ctx, Math.round(value).toString(), x - 10, yPos + 4, {
        size: 10,
        align: 'right'
      });
    }
  }

  private static generateColumnChart(chartData: ChartData, canvas: any, ctx: any): void {
    const { width = 800, height = 500, title, categories, series } = chartData;
    const maxValue = this.getMaxValue(series);

    if (title) {
      this.drawTitle(ctx, title, width);
    }

    const chartX = CHART_PADDING;
    const chartY = title ? 80 : CHART_PADDING;
    const chartWidth = width - CHART_PADDING * 2;
    const chartHeight = height - CHART_PADDING * 2 - LEGEND_HEIGHT;

    this.drawAxes(ctx, chartX, chartY, width, height, categories, maxValue);

    const barWidth = (chartWidth / categories.length) / (series.length + 1);
    const maxBarHeight = chartHeight;

    series.forEach((s, seriesIndex) => {
      const color = this.getColor(seriesIndex);
      
      s.values.forEach((value, catIndex) => {
        const barHeight = (value / maxValue) * maxBarHeight;
        const x = chartX + (catIndex * (chartWidth / categories.length)) + 
                  (seriesIndex * barWidth) + barWidth / 2;
        const y = chartY + maxBarHeight - barHeight;

        ctx.fillStyle = color;
        ctx.fillRect(x, y, barWidth - 2, barHeight);
      });
    });

    this.drawLegend(ctx, series, width, height);
  }

  private static generateBarChart(chartData: ChartData, canvas: any, ctx: any): void {
    const { width = 800, height = 500, title, categories, series } = chartData;
    const maxValue = this.getMaxValue(series);

    if (title) {
      this.drawTitle(ctx, title, width);
    }

    const chartX = CHART_PADDING;
    const chartY = title ? 80 : CHART_PADDING;
    const chartWidth = width - CHART_PADDING * 2;
    const chartHeight = height - CHART_PADDING * 2 - LEGEND_HEIGHT;

    ctx.beginPath();
    ctx.moveTo(chartX, chartY);
    ctx.lineTo(chartX, chartY + chartHeight);
    ctx.lineTo(chartX + chartWidth, chartY + chartHeight);
    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 1;
    ctx.stroke();

    const step = chartHeight / categories.length;
    
    categories.forEach((cat, i) => {
      const yPos = chartY + (i * step) + (step / 2);
      this.drawText(ctx, cat, chartX - 10, yPos + 4, {
        size: 11,
        align: 'right'
      });
    });

    const xSteps = 5;
    for (let i = 0; i <= xSteps; i++) {
      const value = (maxValue / xSteps) * i;
      const xPos = chartX + (chartWidth / xSteps) * i;
      
      ctx.beginPath();
      ctx.moveTo(xPos, chartY);
      ctx.lineTo(xPos, chartY + chartHeight);
      ctx.stroke();
      
      this.drawText(ctx, Math.round(value).toString(), xPos, chartY + chartHeight + 20, {
        size: 10,
        align: 'center'
      });
    }

    const barHeight = (chartHeight / categories.length) / (series.length + 1);
    const maxBarWidth = chartWidth;

    series.forEach((s, seriesIndex) => {
      const color = this.getColor(seriesIndex);
      
      s.values.forEach((value, catIndex) => {
        const barWidth = (value / maxValue) * maxBarWidth;
        const x = chartX;
        const y = chartY + (catIndex * (chartHeight / categories.length)) + 
                  (seriesIndex * barHeight) + barHeight / 2;

        ctx.fillStyle = color;
        ctx.fillRect(x, y, barWidth - 2, barHeight - 2);
      });
    });

    this.drawLegend(ctx, series, width, height);
  }

  private static generatePieChart(chartData: ChartData, canvas: any, ctx: any): void {
    const { width = 800, height = 500, title, categories, series } = chartData;

    if (title) {
      this.drawTitle(ctx, title, width);
    }

    const data = series[0]?.values || [];
    const total = data.reduce((sum, val) => sum + val, 0);
    
    const centerX = width / 2;
    const centerY = (height + (title ? 60 : 0)) / 2;
    const radius = Math.min(width, height) / 3;

    let startAngle = 0;

    data.forEach((value, i) => {
      const sliceAngle = (value / total) * 2 * Math.PI;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = this.getColor(i);
      ctx.fill();

      const midAngle = startAngle + sliceAngle / 2;
      const labelRadius = radius * 1.2;
      const labelX = centerX + Math.cos(midAngle) * labelRadius;
      const labelY = centerY + Math.sin(midAngle) * labelRadius;

      const percentage = ((value / total) * 100).toFixed(1);
      this.drawText(ctx, `${categories[i]}\n${percentage}%`, labelX, labelY, {
        size: 11,
        align: 'center'
      });

      startAngle = endAngle;
    });
  }

  private static generateLineChart(chartData: ChartData, canvas: any, ctx: any): void {
    const { width = 800, height = 500, title, categories, series } = chartData;
    const maxValue = this.getMaxValue(series);

    if (title) {
      this.drawTitle(ctx, title, width);
    }

    const chartX = CHART_PADDING;
    const chartY = title ? 80 : CHART_PADDING;
    const chartWidth = width - CHART_PADDING * 2;
    const chartHeight = height - CHART_PADDING * 2 - LEGEND_HEIGHT;

    this.drawAxes(ctx, chartX, chartY, width, height, categories, maxValue);

    series.forEach((s, seriesIndex) => {
      const color = this.getColor(seriesIndex);
      const step = chartWidth / (s.values.length - 1 || 1);

      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;

      s.values.forEach((value, i) => {
        const x = chartX + i * step;
        const y = chartY + chartHeight - (value / maxValue) * chartHeight;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }

        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.beginPath();
      });

      ctx.stroke();
    });

    this.drawLegend(ctx, series, width, height);
  }

  private static drawLegend(ctx: any, series: ChartData['series'], width: number, height: number): void {
    const legendY = height - LEGEND_HEIGHT + 20;
    const legendWidth = width / series.length;

    series.forEach((s, i) => {
      const x = legendWidth * i + legendWidth / 2;
      const color = this.getColor(i);

      ctx.fillStyle = color;
      ctx.fillRect(x - 50, legendY - 8, 16, 16);

      this.drawText(ctx, s.name, x, legendY + 4, {
        size: 12,
        align: 'left'
      });
    });
  }

  static async generateChartImage(chartData: ChartData): Promise<Buffer> {
    const { width = 800, height = 500, type = 'column' } = chartData;
    
    const isPieChart = type === 'pie';
    const scale = 2;
    const finalWidth = isPieChart ? (width || 400) : width;
    const finalHeight = isPieChart ? finalWidth : height;

    const canvas = createCanvas(finalWidth * scale, finalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    switch (type) {
      case 'column':
        this.generateColumnChart(chartData, canvas, ctx);
        break;
      case 'bar':
        this.generateBarChart(chartData, canvas, ctx);
        break;
      case 'pie':
        this.generatePieChart(chartData, canvas, ctx);
        break;
      case 'line':
        this.generateLineChart(chartData, canvas, ctx);
        break;
      default:
        this.generateColumnChart(chartData, canvas, ctx);
    }

    const buffer = canvas.toBuffer('image/jpeg', { quality: 0.9 });
    
    // Memory cleanup: nullify canvas and context to help GC
    // @ts-ignore
    ctx = null;
    // @ts-ignore
    canvas = null;

    return buffer;
  }

  static async saveChartImage(chartData: ChartData, outputPath: string): Promise<void> {
    const buffer = await this.generateChartImage(chartData);
    fs.writeFileSync(outputPath, buffer);
  }
}

export default ChartImageGenerator;
export type { ChartData };
