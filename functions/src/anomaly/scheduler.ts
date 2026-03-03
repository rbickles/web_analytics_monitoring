import * as admin from "firebase-admin";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { format, subDays } from "date-fns";
import { runAnomalyDetection } from "./detection";
import { logger } from "firebase-functions/v2";

const db = admin.firestore();

/**
 * Scheduled function that runs every hour.
 * Queries all active anomaly configs where nextRunAt <= now,
 * runs anomaly detection, writes reports, and updates schedule.
 */
export const processAnomalyDetection = onSchedule(
  {
    schedule: "every 1 hours",
    timeoutSeconds: 540, // 9 minutes
    memory: "512MiB",
  },
  async () => {
    const now = admin.firestore.Timestamp.now();
    logger.info("processAnomalyDetection started", { now: now.toDate().toISOString() });

    // Query all users
    const usersSnap = await db.collection("users").get();

    for (const userDoc of usersSnap.docs) {
      const userId = userDoc.id;
      const connectionsSnap = await db
        .collection("users")
        .doc(userId)
        .collection("ga4Connections")
        .get();

      for (const connDoc of connectionsSnap.docs) {
        const conn = connDoc.data();
        const connectionId = connDoc.id;

        // Get active configs that are due
        const configsSnap = await db
          .collection("users")
          .doc(userId)
          .collection("ga4Connections")
          .doc(connectionId)
          .collection("anomalyConfigs")
          .where("isActive", "==", true)
          .where("nextRunAt", "<=", now)
          .get();

        for (const configDoc of configsSnap.docs) {
          const config = configDoc.data();
          const configId = configDoc.id;

          try {
            logger.info(`Running detection for ${userId}/${connectionId}/${configId}`, {
              metric: config.metric,
              propertyId: conn.propertyId,
            });

            const result = await runAnomalyDetection(
              conn.propertyId,
              config.metric,
              config.metricType,
              config.lookbackWindowDays,
              config.zScoreThreshold,
              config.enableWeekdayComparison,
              config.enableYoY,
              conn.encryptedAccessToken,
              conn.encryptedRefreshToken
            );

            if (result.skippedReason) {
              logger.info(`Skipped: ${result.skippedReason}`);
            } else if (result.isAnomaly && result.severity) {
              // Write anomaly report
              const targetDate = subDays(new Date(), 1);
              await db
                .collection("users")
                .doc(userId)
                .collection("anomalyReports")
                .add({
                  connectionId,
                  configId,
                  propertyName: conn.displayLabel || conn.propertyName,
                  metricName: config.name || config.metric,
                  detectedAt: admin.firestore.FieldValue.serverTimestamp(),
                  date: format(targetDate, "yyyy-MM-dd"),
                  actualValue: result.actualValue,
                  expectedValue: result.expectedValue,
                  zScore: result.zScore,
                  severity: result.severity,
                  status: "new",
                  emailSent: false,
                  emailAlerts: config.emailAlerts,
                  emailRecipients: config.emailRecipients ?? [],
                  notifyInApp: config.notifyInApp,
                });

              logger.info(`Anomaly detected!`, {
                metric: config.metric,
                zScore: result.zScore,
                severity: result.severity,
              });
            }

            // Update schedule timestamps
            const nextRunAt = computeNextRunAt(config.schedule);
            await configDoc.ref.update({
              lastRunAt: admin.firestore.FieldValue.serverTimestamp(),
              nextRunAt: admin.firestore.Timestamp.fromDate(nextRunAt),
            });
          } catch (err) {
            logger.error(`Error processing config ${configId}:`, err);
          }
        }
      }
    }

    logger.info("processAnomalyDetection completed");
  }
);

function computeNextRunAt(schedule: string): Date {
  const next = new Date();
  switch (schedule) {
    case "hourly":
      next.setHours(next.getHours() + 1);
      break;
    case "daily":
      next.setDate(next.getDate() + 1);
      next.setHours(8, 0, 0, 0);
      break;
    case "weekly":
      next.setDate(next.getDate() + 7);
      next.setHours(8, 0, 0, 0);
      break;
    default:
      next.setDate(next.getDate() + 1);
      next.setHours(8, 0, 0, 0);
  }
  return next;
}
