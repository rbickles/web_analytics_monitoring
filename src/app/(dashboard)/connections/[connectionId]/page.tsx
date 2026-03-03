"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDoc,
} from "firebase/firestore";
import { Plus, ChevronLeft, Trash2, Pencil } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import {
  GA4Connection,
  AnomalyConfig,
  AnomalyConfigFormData,
} from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AnomalyConfigModal } from "@/components/connections/anomaly-config-modal";
import { toast } from "@/lib/use-toast";
import { computeNextRunAt } from "@/lib/utils";
import { Timestamp } from "firebase/firestore";

interface PageProps {
  params: { connectionId: string };
}

export default function ConnectionDetailPage({ params }: PageProps) {
  const { user } = useAuth();
  const { connectionId } = params;

  const [connection, setConnection] = useState<GA4Connection | null>(null);
  const [configs, setConfigs] = useState<AnomalyConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<AnomalyConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Fetch connection details
    const connRef = doc(db, "users", user.uid, "ga4Connections", connectionId);
    const unsubConn = onSnapshot(connRef, (snap) => {
      if (snap.exists()) {
        setConnection({ id: snap.id, ...snap.data() } as GA4Connection);
      }
      setLoading(false);
    });

    // Listen to anomaly configs
    const configsRef = collection(connRef, "anomalyConfigs");
    const unsubConfigs = onSnapshot(configsRef, (snap) => {
      setConfigs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AnomalyConfig)));
    });

    return () => {
      unsubConn();
      unsubConfigs();
    };
  }, [user, connectionId]);

  const handleSaveConfig = async (data: AnomalyConfigFormData) => {
    if (!user) return;
    setSaving(true);

    const configsRef = collection(
      db,
      "users",
      user.uid,
      "ga4Connections",
      connectionId,
      "anomalyConfigs"
    );

    const nextRunAt = Timestamp.fromDate(computeNextRunAt(data.schedule));

    try {
      if (editingConfig) {
        await updateDoc(doc(configsRef, editingConfig.id), {
          ...data,
          nextRunAt,
        });
        toast({ title: "Monitor updated" });
      } else {
        await addDoc(configsRef, {
          ...data,
          isActive: true,
          lastRunAt: null,
          nextRunAt,
          createdAt: serverTimestamp(),
        });
        toast({ title: "Monitor created", description: `Anomaly detection set up for ${data.metric}` });
      }
      setModalOpen(false);
      setEditingConfig(null);
    } catch (e) {
      toast({ title: "Error", description: "Failed to save monitor.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (config: AnomalyConfig) => {
    if (!user) return;
    const ref = doc(
      db,
      "users",
      user.uid,
      "ga4Connections",
      connectionId,
      "anomalyConfigs",
      config.id
    );
    await updateDoc(ref, { isActive: !config.isActive });
  };

  const handleDelete = async (configId: string) => {
    if (!user) return;
    if (!confirm("Delete this anomaly monitor?")) return;
    await deleteDoc(
      doc(
        db,
        "users",
        user.uid,
        "ga4Connections",
        connectionId,
        "anomalyConfigs",
        configId
      )
    );
    toast({ title: "Monitor deleted" });
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!connection) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Connection not found.</p>
        <Button asChild className="mt-4" variant="secondary">
          <Link href="/connections">Back to connections</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <Link href="/connections" className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
          <ChevronLeft className="h-4 w-4" />
          Connections
        </Link>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {connection.displayLabel || connection.propertyName}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {connection.accountName} · Property ID: {connection.propertyId}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingConfig(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Monitor
        </Button>
      </div>

      {/* Configs list */}
      {configs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <p className="font-medium text-gray-600">No monitors configured</p>
            <p className="text-sm text-gray-400 mt-1">
              Add a monitor to start detecting anomalies for this property.
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                setEditingConfig(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Monitor
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {configs.map((config) => (
            <Card key={config.id}>
              <CardContent className="flex items-center gap-4 p-5">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-gray-900">{config.name}</p>
                    <Badge variant="muted">{config.metric}</Badge>
                    <Badge variant={config.metricType === "standard" ? "default" : "warning"}>
                      {config.metricType}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                    <span>Schedule: <strong>{config.schedule}</strong></span>
                    <span>Lookback: <strong>{config.lookbackWindowDays}d</strong></span>
                    <span>Z-score threshold: <strong>{config.zScoreThreshold}</strong></span>
                    {config.enableWeekdayComparison && <span className="text-brand-600">Same-weekday ✓</span>}
                    {config.enableYoY && <span className="text-brand-600">YoY ✓</span>}
                    {config.emailAlerts && <span className="text-green-600">Email alerts ✓</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleToggleActive(config)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      config.isActive ? "bg-brand-600" : "bg-gray-200"
                    }`}
                    title={config.isActive ? "Disable" : "Enable"}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        config.isActive ? "translate-x-4.5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                  <button
                    onClick={() => {
                      setEditingConfig(config);
                      setModalOpen(true);
                    }}
                    className="rounded-md p-1.5 text-gray-400 hover:text-brand-600"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(config.id)}
                    className="rounded-md p-1.5 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AnomalyConfigModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingConfig(null);
        }}
        onSave={handleSaveConfig}
        initialData={editingConfig}
        saving={saving}
        connectionId={connectionId}
        userId={user?.uid ?? ""}
      />
    </div>
  );
}
