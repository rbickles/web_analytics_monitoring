import { format, subDays, subYears, getDay } from "date-fns";
import { DailyMetricRow, fetchMetricTimeSeries } from "../ga4/dataApi";

export interface AnomalyResult {
  isAnomaly: boolean;
  zScore: number;
  actualValue: number;
  expectedValue: number;
  severity: "warning" | "critical" | null;
  skippedReason?: string;
}

/**
 * Parse a YYYYMMDD string into a Date.
 */
function parseGA4Date(dateStr: string): Date {
  const year = parseInt(dateStr.slice(0, 4), 10);
  const month = parseInt(dateStr.slice(4, 6), 10) - 1;
  const day = parseInt(dateStr.slice(6, 8), 10);
  return new Date(year, month, day);
}

/**
 * Format a Date as YYYY-MM-DD for GA4 API.
 */
function toApiDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

/**
 * Compute Z-score statistical anomaly detection.
 */
function computeStats(values: number[]): { mean: number; stdDev: number } {
  const n = values.length;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance =
    values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  return { mean, stdDev };
}

export async function runAnomalyDetection(
  propertyId: string,
  metric: string,
  metricType: "standard" | "custom_event" | "conversion",
  lookbackWindowDays: number,
  zScoreThreshold: number,
  enableWeekdayComparison: boolean,
  enableYoY: boolean,
  encryptedAccessToken: string,
  encryptedRefreshToken: string,
  targetDate?: Date // defaults to yesterday (last fully completed day)
): Promise<AnomalyResult> {
  const checkDate = targetDate ?? subDays(new Date(), 1);
  const checkDateStr = toApiDate(checkDate);

  // Fetch the target date's value
  const currentRows = await fetchMetricTimeSeries(
    propertyId,
    metric,
    metricType,
    checkDateStr,
    checkDateStr,
    encryptedAccessToken,
    encryptedRefreshToken
  );

  const currentRow = currentRows[0];
  if (!currentRow) {
    return {
      isAnomaly: false,
      zScore: 0,
      actualValue: 0,
      expectedValue: 0,
      severity: null,
      skippedReason: "No data for target date",
    };
  }

  const actualValue = currentRow.value;
  const currentDayOfWeek = getDay(checkDate);

  // Fetch historical lookback window
  const histStart = subDays(checkDate, lookbackWindowDays);
  const histRows = await fetchMetricTimeSeries(
    propertyId,
    metric,
    metricType,
    toApiDate(histStart),
    toApiDate(subDays(checkDate, 1)), // exclude target date
    encryptedAccessToken,
    encryptedRefreshToken
  );

  // Optionally fetch YoY data (same ±7 day window from prior year)
  let yoyRows: DailyMetricRow[] = [];
  if (enableYoY) {
    const yoyCenter = subYears(checkDate, 1);
    const yoyStart = subDays(yoyCenter, 7);
    const yoyEnd = new Date(yoyCenter);
    yoyEnd.setDate(yoyEnd.getDate() + 7);

    yoyRows = await fetchMetricTimeSeries(
      propertyId,
      metric,
      metricType,
      toApiDate(yoyStart),
      toApiDate(yoyEnd),
      encryptedAccessToken,
      encryptedRefreshToken
    );
  }

  // Combine baseline
  let baseline = [...histRows, ...yoyRows];

  // Filter to same weekday if enabled
  if (enableWeekdayComparison) {
    baseline = baseline.filter((row) => {
      const d = parseGA4Date(row.date);
      return getDay(d) === currentDayOfWeek;
    });
  }

  if (baseline.length < 7) {
    return {
      isAnomaly: false,
      zScore: 0,
      actualValue,
      expectedValue: 0,
      severity: null,
      skippedReason: `Insufficient baseline data: only ${baseline.length} points (need ≥ 7)`,
    };
  }

  const values = baseline.map((r) => r.value);
  const { mean, stdDev } = computeStats(values);

  // Avoid division by zero
  if (stdDev === 0) {
    const isExactAnomaly = actualValue !== mean;
    return {
      isAnomaly: isExactAnomaly,
      zScore: isExactAnomaly ? Infinity : 0,
      actualValue,
      expectedValue: mean,
      severity: isExactAnomaly ? "critical" : null,
      skippedReason: stdDev === 0 && !isExactAnomaly ? "Zero variance in baseline" : undefined,
    };
  }

  const zScore = (actualValue - mean) / stdDev;
  const absZ = Math.abs(zScore);
  const isAnomaly = absZ >= zScoreThreshold;

  let severity: "warning" | "critical" | null = null;
  if (isAnomaly) {
    severity = absZ >= 3.0 ? "critical" : "warning";
  }

  return {
    isAnomaly,
    zScore,
    actualValue,
    expectedValue: mean,
    severity,
  };
}
