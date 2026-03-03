"use client";

import { useEffect, useState } from "react";
import { collection, query, where, orderBy, limit, onSnapshot, Timestamp } from "firebase/firestore";
import { AlertTriangle, BarChart3, CheckCircle, Radio } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { AnomalyReport, GA4Connection } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";
import { format } from "date-fns";

export default function DashboardPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<AnomalyReport[]>([]);
  const [connections, setConnections] = useState<GA4Connection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    // Listen to recent anomaly reports (last 50)
    const reportsRef = collection(db, "users", user.uid, "anomalyReports");
    const reportsQ = query(
      reportsRef,
      orderBy("detectedAt", "desc"),
      limit(50)
    );
    const unsubReports = onSnapshot(reportsQ, (snap) => {
      setReports(
        snap.docs.map((d) => ({ id: d.id, ...d.data() } as AnomalyReport))
      );
      setLoading(false);
    });

    // Listen to connections
    const connectionsRef = collection(db, "users", user.uid, "ga4Connections");
    const unsubConnections = onSnapshot(connectionsRef, (snap) => {
      setConnections(
        snap.docs.map((d) => ({ id: d.id, ...d.data() } as GA4Connection))
      );
    });

    return () => {
      unsubReports();
      unsubConnections();
    };
  }, [user]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTs = Timestamp.fromDate(today);

  const todayReports = reports.filter(
    (r) => r.detectedAt && r.detectedAt.toMillis() >= todayTs.toMillis()
  );
  const criticalCount = reports.filter(
    (r) => r.severity === "critical" && r.status === "new"
  ).length;
  const newCount = reports.filter((r) => r.status === "new").length;

  const statCards = [
    {
      label: "Active Monitors",
      value: connections.length,
      icon: Radio,
      color: "text-brand-600",
      bg: "bg-brand-50",
    },
    {
      label: "Anomalies Today",
      value: todayReports.length,
      icon: BarChart3,
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
    {
      label: "Critical Alerts",
      value: criticalCount,
      icon: AlertTriangle,
      color: "text-red-600",
      bg: "bg-red-50",
    },
    {
      label: "Resolved This Week",
      value: reports.filter((r) => r.status === "resolved").length,
      icon: CheckCircle,
      color: "text-green-600",
      bg: "bg-green-50",
    },
  ];

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          Overview of anomaly detection across all connected properties
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label}>
            <CardContent className="flex items-center gap-4 p-6">
              <div className={`rounded-xl p-3 ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} />
              </div>
              <div>
                <p className="text-sm text-gray-500">{label}</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatNumber(value)}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent anomalies */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent Anomalies</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/reports">View all</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {reports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <CheckCircle className="mb-3 h-10 w-10 text-green-400" />
              <p className="font-medium text-gray-600">All clear!</p>
              <p className="text-sm text-gray-400 mt-1">
                No anomalies detected yet.
              </p>
              {connections.length === 0 && (
                <Button asChild className="mt-4" size="sm">
                  <Link href="/connections">Connect a GA4 property</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {reports.slice(0, 10).map((report) => (
                <div
                  key={report.id}
                  className="flex items-center gap-4 px-6 py-4"
                >
                  <Badge
                    variant={
                      report.severity === "critical" ? "critical" : "warning"
                    }
                  >
                    {report.severity}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {report.metricName} — {report.propertyName}
                    </p>
                    <p className="text-xs text-gray-500">
                      Actual:{" "}
                      <span className="font-medium">
                        {formatNumber(report.actualValue)}
                      </span>{" "}
                      · Expected:{" "}
                      <span className="font-medium">
                        {formatNumber(report.expectedValue)}
                      </span>{" "}
                      · Z-score:{" "}
                      <span className="font-medium">
                        {report.zScore.toFixed(2)}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge
                      variant={
                        report.status === "new"
                          ? "critical"
                          : report.status === "acknowledged"
                          ? "warning"
                          : "success"
                      }
                    >
                      {report.status}
                    </Badge>
                    <p className="mt-1 text-xs text-gray-400">
                      {report.detectedAt
                        ? format(report.detectedAt.toDate(), "MMM d, h:mm a")
                        : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Properties overview */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Connected Properties</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/connections">Manage</Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {connections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-gray-500">No GA4 properties connected yet.</p>
              <Button asChild className="mt-4" size="sm">
                <Link href="/connections">Add your first property</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {connections.map((conn) => {
                const connReports = reports.filter(
                  (r) => r.connectionId === conn.id
                );
                const openCount = connReports.filter(
                  (r) => r.status === "new"
                ).length;
                return (
                  <Link
                    key={conn.id}
                    href={`/connections/${conn.id}`}
                    className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50">
                      <BarChart3 className="h-4 w-4 text-brand-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">
                        {conn.displayLabel || conn.propertyName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {conn.accountName} · ID: {conn.propertyId}
                      </p>
                    </div>
                    {openCount > 0 && (
                      <Badge variant="critical">{openCount} open</Badge>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
