"use client";

import { useEffect, useState } from "react";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { AnomalyReport, Severity, ReportStatus } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { formatNumber } from "@/lib/utils";
import { AnomalyTrendChart } from "@/components/reports/anomaly-trend-chart";
import { CheckCircle2, ChevronDown, Filter } from "lucide-react";
import { toast } from "@/lib/use-toast";

type SeverityFilter = "all" | Severity;
type StatusFilter = "all" | ReportStatus;

export default function ReportsPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<AnomalyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<AnomalyReport | null>(null);
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("new");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const ref = collection(db, "users", user.uid, "anomalyReports");
    const q = query(ref, orderBy("detectedAt", "desc"));
    return onSnapshot(q, (snap) => {
      setReports(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AnomalyReport)));
      setLoading(false);
    });
  }, [user]);

  const filtered = reports.filter((r) => {
    if (severityFilter !== "all" && r.severity !== severityFilter) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    return true;
  });

  const updateStatus = async (report: AnomalyReport, status: ReportStatus) => {
    if (!user) return;
    setUpdatingId(report.id);
    try {
      await updateDoc(
        doc(db, "users", user.uid, "anomalyReports", report.id),
        { status }
      );
      toast({ title: "Status updated" });
      if (selectedReport?.id === report.id) {
        setSelectedReport((prev) => prev ? { ...prev, status } : prev);
      }
    } catch {
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Anomaly Reports</h1>
        <p className="text-sm text-gray-500 mt-1">
          All detected anomalies across your GA4 properties
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 text-sm text-gray-500">
          <Filter className="h-4 w-4" />
          Filters:
        </div>
        <div className="flex gap-1.5">
          {(["all", "new", "acknowledged", "resolved"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                statusFilter === s
                  ? "bg-brand-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="h-4 w-px bg-gray-200" />
        <div className="flex gap-1.5">
          {(["all", "critical", "warning"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSeverityFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                severityFilter === s
                  ? "bg-brand-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <span className="ml-auto text-sm text-gray-400">
          {filtered.length} report{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Report list */}
        <div className="lg:col-span-2 space-y-2">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
            </div>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-400 mb-3" />
                <p className="font-medium text-gray-600">No reports found</p>
                <p className="text-sm text-gray-400 mt-1">
                  Try adjusting your filters
                </p>
              </CardContent>
            </Card>
          ) : (
            filtered.map((report) => (
              <button
                key={report.id}
                onClick={() => setSelectedReport(report)}
                className={`w-full text-left rounded-xl border p-4 transition-colors ${
                  selectedReport?.id === report.id
                    ? "border-brand-400 bg-brand-50"
                    : "border-gray-200 bg-white hover:border-gray-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge
                        variant={report.severity === "critical" ? "critical" : "warning"}
                      >
                        {report.severity}
                      </Badge>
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
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-gray-900 truncate">
                      {report.metricName}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{report.propertyName}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-gray-400">
                      {report.detectedAt
                        ? format(report.detectedAt.toDate(), "MMM d")
                        : ""}
                    </p>
                    <p className="text-xs font-medium text-gray-600">
                      Z: {report.zScore?.toFixed(1)}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Report detail */}
        <div className="lg:col-span-3">
          {selectedReport ? (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={
                            selectedReport.severity === "critical"
                              ? "critical"
                              : "warning"
                          }
                        >
                          {selectedReport.severity}
                        </Badge>
                        <Badge
                          variant={
                            selectedReport.status === "new"
                              ? "critical"
                              : selectedReport.status === "acknowledged"
                              ? "warning"
                              : "success"
                          }
                        >
                          {selectedReport.status}
                        </Badge>
                      </div>
                      <CardTitle className="mt-2">{selectedReport.metricName}</CardTitle>
                      <p className="text-sm text-gray-500">{selectedReport.propertyName}</p>
                    </div>
                    <p className="text-sm text-gray-400 whitespace-nowrap">
                      {selectedReport.detectedAt
                        ? format(
                            selectedReport.detectedAt.toDate(),
                            "MMM d, yyyy h:mm a"
                          )
                        : ""}
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      {
                        label: "Actual",
                        value: formatNumber(selectedReport.actualValue),
                      },
                      {
                        label: "Expected",
                        value: formatNumber(selectedReport.expectedValue),
                      },
                      {
                        label: "Z-Score",
                        value: selectedReport.zScore?.toFixed(2),
                      },
                    ].map(({ label, value }) => (
                      <div
                        key={label}
                        className="rounded-lg bg-gray-50 p-3 text-center"
                      >
                        <p className="text-xs text-gray-500 uppercase tracking-wider">
                          {label}
                        </p>
                        <p className="mt-1 text-xl font-bold text-gray-900">
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* D3 Trend Chart placeholder — actual implementation below */}
                  <AnomalyTrendChart
                    actualValue={selectedReport.actualValue}
                    expectedValue={selectedReport.expectedValue}
                    date={selectedReport.date}
                    metricName={selectedReport.metricName}
                  />

                  {/* Actions */}
                  <div className="flex gap-2 pt-2 border-t border-gray-100">
                    {selectedReport.status === "new" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={updatingId === selectedReport.id}
                        onClick={() => updateStatus(selectedReport, "acknowledged")}
                      >
                        Acknowledge
                      </Button>
                    )}
                    {selectedReport.status !== "resolved" && (
                      <Button
                        size="sm"
                        loading={updatingId === selectedReport.id}
                        onClick={() => updateStatus(selectedReport, "resolved")}
                      >
                        Mark Resolved
                      </Button>
                    )}
                    {selectedReport.status === "resolved" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={updatingId === selectedReport.id}
                        onClick={() => updateStatus(selectedReport, "new")}
                      >
                        Reopen
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center h-64 text-center">
                <p className="text-gray-400">Select a report to view details</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
