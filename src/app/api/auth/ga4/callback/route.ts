import { NextRequest, NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { google } from "googleapis";
import { adminDb } from "@/lib/firebase-admin";
import { encrypt } from "@/lib/crypto";
import { FieldValue } from "firebase-admin/firestore";

const oauth2Client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state"); // userId
  const error = searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      new URL(`/connections?error=${encodeURIComponent(error)}`, request.url)
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(
      new URL("/connections?error=missing_params", request.url)
    );
  }

  try {
    // Exchange authorization code for tokens
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token || !tokens.refresh_token) {
      throw new Error("Missing tokens from Google OAuth response");
    }

    const accessToken = tokens.access_token;
    const refreshToken = tokens.refresh_token;
    const expiry = tokens.expiry_date
      ? new Date(tokens.expiry_date)
      : new Date(Date.now() + 3600 * 1000);

    oauth2Client.setCredentials(tokens);

    // List GA4 properties via googleapis REST client
    const analyticsAdmin = google.analyticsadmin({
      version: "v1beta",
      auth: oauth2Client,
    });

    const accountsRes = await analyticsAdmin.accountSummaries.list();
    const summaries = accountsRes.data.accountSummaries ?? [];

    const connectionsRef = adminDb
      .collection("users")
      .doc(state)
      .collection("ga4Connections");

    const batch = adminDb.batch();

    for (const account of summaries) {
      for (const propertySummary of account.propertySummaries ?? []) {
        const propertyId =
          propertySummary.property?.replace("properties/", "") ?? "";
        const propertyName = propertySummary.displayName ?? "";
        const accountId = account.account?.replace("accounts/", "") ?? "";
        const accountName = account.displayName ?? "";

        if (!propertyId) continue;

        // Check if connection already exists for this property
        const existing = await connectionsRef
          .where("propertyId", "==", propertyId)
          .limit(1)
          .get();

        if (!existing.empty) {
          batch.update(existing.docs[0].ref, {
            encryptedAccessToken: encrypt(accessToken),
            encryptedRefreshToken: encrypt(refreshToken),
            tokenExpiry: expiry,
            lastSyncedAt: FieldValue.serverTimestamp(),
          });
        } else {
          const newRef = connectionsRef.doc();
          batch.set(newRef, {
            propertyId,
            propertyName,
            accountId,
            accountName,
            displayLabel: propertyName,
            encryptedAccessToken: encrypt(accessToken),
            encryptedRefreshToken: encrypt(refreshToken),
            tokenExpiry: expiry,
            createdAt: FieldValue.serverTimestamp(),
            lastSyncedAt: FieldValue.serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();

    return NextResponse.redirect(
      new URL("/connections?success=true", request.url)
    );
  } catch (err) {
    console.error("GA4 OAuth callback error:", err);
    return NextResponse.redirect(
      new URL(
        `/connections?error=${encodeURIComponent(
          err instanceof Error ? err.message : "Unknown error"
        )}`,
        request.url
      )
    );
  }
}
