import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import { decrypt } from "../utils/crypto";

export interface DailyMetricRow {
  date: string; // YYYYMMDD
  value: number;
}

function buildOAuth2Client(
  encryptedAccessToken: string,
  encryptedRefreshToken: string
): OAuth2Client {
  const client = new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  client.setCredentials({
    access_token: decrypt(encryptedAccessToken),
    refresh_token: decrypt(encryptedRefreshToken),
  });
  return client;
}

/**
 * Fetch a single metric for a date range from the GA4 Data API.
 * Returns an array of { date: "YYYYMMDD", value: number }.
 */
export async function fetchMetricTimeSeries(
  propertyId: string,
  metric: string,
  metricType: "standard" | "custom_event" | "conversion",
  startDate: string, // YYYY-MM-DD
  endDate: string, // YYYY-MM-DD
  encryptedAccessToken: string,
  encryptedRefreshToken: string
): Promise<DailyMetricRow[]> {
  const auth = buildOAuth2Client(encryptedAccessToken, encryptedRefreshToken);
  await auth.getAccessToken(); // ensures token is refreshed

  const analyticsData = google.analyticsdata({ version: "v1beta", auth });

  let metricName: string;
  if (metricType === "standard") {
    metricName = metric;
  } else if (metricType === "custom_event") {
    metricName = `customEvent:${metric}`;
  } else {
    metricName = `sessionConversionRate:${metric}`;
  }

  const { data } = await analyticsData.properties.runReport({
    property: `properties/${propertyId}`,
    requestBody: {
      dateRanges: [{ startDate, endDate }],
      dimensions: [{ name: "date" }],
      metrics: [{ name: metricName }],
      orderBys: [
        {
          dimension: {
            orderType: "ALPHANUMERIC",
            dimensionName: "date",
          },
        },
      ],
    },
  });

  const rows: DailyMetricRow[] = [];
  for (const row of data.rows ?? []) {
    const date = row.dimensionValues?.[0]?.value ?? "";
    const raw = row.metricValues?.[0]?.value ?? "0";
    const value = parseFloat(raw);
    if (date && !isNaN(value)) {
      rows.push({ date, value });
    }
  }

  return rows;
}
