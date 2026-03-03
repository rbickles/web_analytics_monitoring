import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";

const db = admin.firestore();

/**
 * Fires when a new anomaly report is created.
 * If emailAlerts is true, writes a doc to /mail for the Firebase Trigger Email extension.
 */
export const onAnomalyReportCreated = onDocumentCreated(
  "users/{userId}/anomalyReports/{reportId}",
  async (event) => {
    const report = event.data?.data();
    if (!report) return;

    if (!report.emailAlerts || !report.emailRecipients?.length) return;

    const severityEmoji = report.severity === "critical" ? "🔴" : "🟡";
    const subject = `${severityEmoji} ${report.severity.toUpperCase()} Anomaly: ${report.metricName} — ${report.propertyName}`;

    const html = buildEmailHtml(report);

    // Write to /mail collection (Firebase Trigger Email extension picks this up)
    await db.collection("mail").add({
      to: report.emailRecipients,
      message: {
        subject,
        html,
      },
    });

    // Mark email as sent
    await event.data?.ref.update({ emailSent: true });
  }
);

function buildEmailHtml(report: Record<string, unknown>): string {
  const severityColor = report.severity === "critical" ? "#dc2626" : "#d97706";
  const zScore = typeof report.zScore === "number" ? report.zScore.toFixed(2) : "N/A";
  const actual = typeof report.actualValue === "number"
    ? Math.round(report.actualValue as number).toLocaleString()
    : "N/A";
  const expected = typeof report.expectedValue === "number"
    ? Math.round(report.expectedValue as number).toLocaleString()
    : "N/A";

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GA4 Anomaly Alert</title>
</head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#ffffff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;">
    <!-- Header -->
    <div style="background:#1d4ed8;padding:24px 32px;">
      <h1 style="margin:0;color:#ffffff;font-size:18px;font-weight:600;">GA4 Anomaly Radar</h1>
      <p style="margin:4px 0 0;color:#bfdbfe;font-size:14px;">Automated anomaly detection alert</p>
    </div>

    <!-- Alert Badge -->
    <div style="padding:24px 32px 0;">
      <span style="display:inline-block;background:${severityColor}22;color:${severityColor};border:1px solid ${severityColor}44;border-radius:9999px;padding:4px 12px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">
        ${String(report.severity ?? "").toUpperCase()} ANOMALY
      </span>
    </div>

    <!-- Content -->
    <div style="padding:16px 32px 32px;">
      <h2 style="margin:12px 0 4px;color:#111827;font-size:20px;font-weight:700;">
        ${String(report.metricName ?? "")}
      </h2>
      <p style="margin:0;color:#6b7280;font-size:14px;">
        ${String(report.propertyName ?? "")} · ${String(report.date ?? "")}
      </p>

      <!-- Stats -->
      <div style="margin:24px 0;display:flex;gap:16px;">
        <div style="flex:1;background:#f9fafb;border-radius:8px;padding:16px;border:1px solid #e5e7eb;">
          <p style="margin:0;color:#6b7280;font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:0.05em;">Actual</p>
          <p style="margin:4px 0 0;color:#111827;font-size:24px;font-weight:700;">${actual}</p>
        </div>
        <div style="flex:1;background:#f9fafb;border-radius:8px;padding:16px;border:1px solid #e5e7eb;">
          <p style="margin:0;color:#6b7280;font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:0.05em;">Expected</p>
          <p style="margin:4px 0 0;color:#111827;font-size:24px;font-weight:700;">${expected}</p>
        </div>
        <div style="flex:1;background:#f9fafb;border-radius:8px;padding:16px;border:1px solid #e5e7eb;">
          <p style="margin:0;color:#6b7280;font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:0.05em;">Z-Score</p>
          <p style="margin:4px 0 0;color:${severityColor};font-size:24px;font-weight:700;">${zScore}</p>
        </div>
      </div>

      <!-- CTA -->
      <div style="text-align:center;margin-top:8px;">
        <a href="${process.env.APP_URL ?? "https://your-app.web.app"}/reports"
           style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;font-weight:600;">
          View in Dashboard →
        </a>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#f9fafb;border-top:1px solid #e5e7eb;padding:16px 32px;text-align:center;">
      <p style="margin:0;color:#9ca3af;font-size:12px;">
        GA4 Anomaly Radar · You're receiving this because you configured email alerts for this monitor.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}
