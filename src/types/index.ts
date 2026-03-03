import { Timestamp } from "firebase/firestore";

// ─── User ────────────────────────────────────────────────────────────────────

export interface User {
  uid: string;
  email: string;
  displayName: string;
  createdAt: Timestamp;
  plan: "free" | "pro";
}

// ─── GA4 Connection ───────────────────────────────────────────────────────────

export interface GA4Connection {
  id: string;
  propertyId: string;
  propertyName: string;
  accountId: string;
  accountName: string;
  displayLabel: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  tokenExpiry: Timestamp;
  createdAt: Timestamp;
  lastSyncedAt: Timestamp | null;
}

export interface GA4Property {
  propertyId: string;
  propertyName: string;
  accountId: string;
  accountName: string;
}

// ─── Anomaly Config ───────────────────────────────────────────────────────────

export type MetricType = "standard" | "custom_event" | "conversion";
export type ScheduleType = "hourly" | "daily" | "weekly";
export type Severity = "warning" | "critical";
export type ReportStatus = "new" | "acknowledged" | "resolved";

export interface AnomalyConfig {
  id: string;
  name: string;
  metric: string;
  metricType: MetricType;
  schedule: ScheduleType;
  lookbackWindowDays: number;
  zScoreThreshold: number;
  enableWeekdayComparison: boolean;
  enableYoY: boolean;
  emailAlerts: boolean;
  emailRecipients: string[];
  notifyInApp: boolean;
  isActive: boolean;
  lastRunAt: Timestamp | null;
  nextRunAt: Timestamp | null;
  createdAt: Timestamp;
}

export interface AnomalyConfigFormData {
  name: string;
  metric: string;
  metricType: MetricType;
  schedule: ScheduleType;
  lookbackWindowDays: number;
  zScoreThreshold: number;
  enableWeekdayComparison: boolean;
  enableYoY: boolean;
  emailAlerts: boolean;
  emailRecipients: string[];
  notifyInApp: boolean;
}

// ─── Anomaly Report ───────────────────────────────────────────────────────────

export interface AnomalyReport {
  id: string;
  connectionId: string;
  configId: string;
  propertyName: string;
  metricName: string;
  detectedAt: Timestamp;
  date: string; // ISO date string of the anomalous data point
  actualValue: number;
  expectedValue: number;
  zScore: number;
  severity: Severity;
  status: ReportStatus;
  emailSent: boolean;
}

// ─── Standard GA4 Metrics ─────────────────────────────────────────────────────

export const STANDARD_GA4_METRICS: { value: string; label: string }[] = [
  { value: "sessions", label: "Sessions" },
  { value: "activeUsers", label: "Active Users" },
  { value: "newUsers", label: "New Users" },
  { value: "totalUsers", label: "Total Users" },
  { value: "screenPageViews", label: "Page Views" },
  { value: "bounceRate", label: "Bounce Rate" },
  { value: "averageSessionDuration", label: "Avg. Session Duration" },
  { value: "engagedSessions", label: "Engaged Sessions" },
  { value: "engagementRate", label: "Engagement Rate" },
  { value: "eventCount", label: "Event Count" },
  { value: "conversions", label: "Conversions" },
  { value: "totalRevenue", label: "Total Revenue" },
];
