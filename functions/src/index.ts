import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK
admin.initializeApp();

// Export all Cloud Functions
export { processAnomalyDetection } from "./anomaly/scheduler";
export { getGA4Properties } from "./ga4/oauth";
export { onAnomalyReportCreated } from "./notifications/triggers";
