import { onCall, HttpsError } from "firebase-functions/v2/https";
import { OAuth2Client } from "google-auth-library";
import { google } from "googleapis";
import * as admin from "firebase-admin";
import { decrypt } from "../utils/crypto";

/**
 * Callable function: list all GA4 properties for a given connection,
 * using the stored (decrypted) refresh token.
 */
export const getGA4Properties = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in");
  }

  const { connectionId } = request.data;
  if (!connectionId || typeof connectionId !== "string") {
    throw new HttpsError("invalid-argument", "connectionId is required");
  }

  const userId = request.auth.uid;
  const db = admin.firestore();

  const connDoc = await db
    .collection("users")
    .doc(userId)
    .collection("ga4Connections")
    .doc(connectionId)
    .get();

  if (!connDoc.exists) {
    throw new HttpsError("not-found", "Connection not found");
  }

  const conn = connDoc.data()!;

  const oauthClient = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauthClient.setCredentials({
    access_token: decrypt(conn.encryptedAccessToken as string),
    refresh_token: decrypt(conn.encryptedRefreshToken as string),
  });

  await oauthClient.getAccessToken();

  const analyticsAdmin = google.analyticsadmin({ version: "v1beta", auth: oauthClient });

  const accountsRes = await analyticsAdmin.accountSummaries.list();
  const summaries = accountsRes.data.accountSummaries ?? [];

  const properties = [];
  for (const account of summaries) {
    for (const propertySummary of account.propertySummaries ?? []) {
      properties.push({
        propertyId: propertySummary.property?.replace("properties/", "") ?? "",
        propertyName: propertySummary.displayName ?? "",
        accountId: account.account?.replace("accounts/", "") ?? "",
        accountName: account.displayName ?? "",
      });
    }
  }

  return { properties };
});
