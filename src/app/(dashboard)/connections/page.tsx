"use client";

import { useEffect, useRef, useState } from "react";
import {
  collection,
  onSnapshot,
  doc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { Plus, BarChart3, Trash2, ExternalLink, CheckCircle, Search, X, Settings2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { buildGA4AuthUrl } from "@/lib/ga4-oauth";
import { GA4Connection, AnomalyConfigFormData } from "@/types";
import { AnomalyConfigModal } from "@/components/connections/anomaly-config-modal";
import { computeNextRunAt } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/lib/use-toast";
import { format } from "date-fns";

function Checkmark() {
  return (
    <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 12 12">
      <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ConnectionsPage() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [connections, setConnections] = useState<GA4Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const toastedRef = useRef(false);

  const filtered = query.trim()
    ? connections.filter((c) =>
        (c.displayLabel || c.propertyName).toLowerCase().includes(query.toLowerCase()) ||
        c.accountName?.toLowerCase().includes(query.toLowerCase()) ||
        c.propertyId?.includes(query)
      )
    : connections;

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((c) => selected.has(c.id));
  const someSelected = selected.size > 0;

  const success = searchParams.get("success");
  const error = searchParams.get("error");

  useEffect(() => {
    if (toastedRef.current) return;
    if (success) {
      toastedRef.current = true;
      toast({ title: "Properties connected!", description: "Your GA4 properties are now linked." });
      router.replace("/connections");
    }
    if (error) {
      toastedRef.current = true;
      toast({ title: "Connection failed", description: decodeURIComponent(error), variant: "destructive" });
      router.replace("/connections");
    }
  }, [success, error, router]);

  useEffect(() => {
    if (!user) return;
    const ref = collection(db, "users", user.uid, "ga4Connections");
    return onSnapshot(
      ref,
      (snap) => {
        setConnections(snap.docs.map((d) => ({ id: d.id, ...d.data() } as GA4Connection)));
        setLoading(false);
      },
      (err) => {
        console.error("[connections] Firestore read error:", err.code, err.message);
        toast({
          title: "Firestore read error",
          description: `${err.code}: ${err.message}`,
          variant: "destructive",
        });
        setLoading(false);
      }
    );
  }, [user]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelected((prev) => {
        const next = new Set(prev);
        filtered.forEach((c) => next.delete(c.id));
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        filtered.forEach((c) => next.add(c.id));
        return next;
      });
    }
  };

  const handleConnect = () => {
    if (!user) return;
    try {
      const url = buildGA4AuthUrl(user.uid);
      window.location.href = url;
    } catch {
      toast({
        title: "OAuth not configured",
        description:
          "Add NEXT_PUBLIC_GOOGLE_CLIENT_ID and NEXT_PUBLIC_GOOGLE_REDIRECT_URI to .env.local, then restart the dev server.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteSingle = async (connectionId: string) => {
    if (!user) return;
    if (!confirm("Remove this GA4 property? This will also delete all its anomaly configs and reports.")) return;
    try {
      await deleteDoc(doc(db, "users", user.uid, "ga4Connections", connectionId));
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(connectionId);
        return next;
      });
      toast({ title: "Property removed" });
    } catch {
      toast({ title: "Error", description: "Failed to remove property.", variant: "destructive" });
    }
  };

  const handleDeleteSelected = async () => {
    if (!user || selected.size === 0) return;
    const count = selected.size;
    if (!confirm(`Remove ${count} propert${count === 1 ? "y" : "ies"}? This will also delete all their anomaly configs and reports.`)) return;
    setBulkDeleting(true);
    try {
      await Promise.all(
        Array.from(selected).map((id) => deleteDoc(doc(db, "users", user.uid, "ga4Connections", id)))
      );
      toast({ title: `${count} propert${count === 1 ? "y" : "ies"} removed` });
      setSelected(new Set());
    } catch {
      toast({ title: "Error", description: "Some properties could not be removed.", variant: "destructive" });
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleConfigureSelected = () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (ids.length === 1) {
      router.push(`/connections/${ids[0]}`);
    } else {
      setBulkModalOpen(true);
    }
  };

  const handleBulkSaveConfig = async (data: AnomalyConfigFormData) => {
    if (!user || selected.size === 0) return;
    setBulkSaving(true);
    const nextRunAt = Timestamp.fromDate(computeNextRunAt(data.schedule));
    try {
      await Promise.all(
        Array.from(selected).map((connectionId) =>
          addDoc(
            collection(db, "users", user.uid, "ga4Connections", connectionId, "anomalyConfigs"),
            { ...data, isActive: true, lastRunAt: null, nextRunAt, createdAt: serverTimestamp() }
          )
        )
      );
      toast({
        title: "Monitors created",
        description: `Added "${data.name}" to ${selected.size} propert${selected.size === 1 ? "y" : "ies"}.`,
      });
      setBulkModalOpen(false);
      setSelected(new Set());
    } catch {
      toast({ title: "Error", description: "Some monitors could not be created.", variant: "destructive" });
    } finally {
      setBulkSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">GA4 Connections</h1>
          <p className="text-sm text-gray-500 mt-1">
            Connect your Google Analytics 4 properties to monitor for anomalies
          </p>
        </div>
        <Button onClick={handleConnect}>
          <Plus className="h-4 w-4" />
          Connect GA4 Account
        </Button>
      </div>

      {/* Search + select-all + bulk actions */}
      {!loading && connections.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative min-w-48 max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search properties…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white py-2 pl-9 pr-8 text-sm outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Select all */}
          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800"
          >
            <span
              className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                allFilteredSelected
                  ? "border-brand-600 bg-brand-600"
                  : "border-gray-300 bg-white"
              }`}
            >
              {allFilteredSelected && <Checkmark />}
            </span>
            {allFilteredSelected ? "Deselect all" : "Select all"}
          </button>

          {/* Bulk action bar */}
          {someSelected && (
            <div className="flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5">
              <span className="text-sm font-medium text-brand-700">
                {selected.size} selected
              </span>
              <div className="h-4 w-px bg-brand-200" />
              <button
                onClick={handleConfigureSelected}
                className="flex items-center gap-1 text-sm text-brand-700 hover:text-brand-900"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Configure monitors
              </button>
              <div className="h-4 w-px bg-brand-200" />
              <button
                onClick={handleDeleteSelected}
                disabled={bulkDeleting}
                className="flex items-center gap-1 text-sm text-red-600 hover:text-red-800 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {bulkDeleting ? "Deleting…" : "Delete"}
              </button>
              <button
                onClick={() => setSelected(new Set())}
                className="ml-1 text-gray-400 hover:text-gray-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Info banner */}
      <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
        <div className="mt-0.5 flex-shrink-0 text-blue-600">
          <CheckCircle className="h-4 w-4" />
        </div>
        <p className="text-sm text-blue-800">
          Clicking "Connect GA4 Account" will open a Google consent screen. After granting
          read-only access, all GA4 properties associated with that Google account will be
          imported automatically.
        </p>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        </div>
      ) : connections.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100">
              <BarChart3 className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="font-semibold text-gray-900">No properties connected</h3>
            <p className="mt-2 max-w-sm text-sm text-gray-500">
              Connect your Google Analytics 4 account to start monitoring for anomalies.
            </p>
            <Button className="mt-6" onClick={handleConnect}>
              <Plus className="h-4 w-4" />
              Connect GA4 Account
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 && query ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-gray-500">
          <Search className="mb-3 h-8 w-8 text-gray-300" />
          <p className="font-medium text-gray-700">No properties match &ldquo;{query}&rdquo;</p>
          <button
            onClick={() => setQuery("")}
            className="mt-2 text-sm text-brand-600 hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((conn) => {
            const isSelected = selected.has(conn.id);
            return (
              <Card
                key={conn.id}
                onClick={() => toggleSelect(conn.id)}
                className={`relative cursor-pointer transition-all ${
                  isSelected
                    ? "ring-2 ring-brand-500 shadow-md"
                    : "hover:shadow-sm"
                }`}
              >
                {/* Checkbox */}
                <div className="absolute left-3 top-3 z-10">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                      isSelected
                        ? "border-brand-600 bg-brand-600"
                        : "border-gray-300 bg-white"
                    }`}
                  >
                    {isSelected && <Checkmark />}
                  </span>
                </div>

                <CardHeader className="pl-9">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
                        <BarChart3 className="h-5 w-5 text-brand-600" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle className="truncate text-base">
                          {conn.displayLabel || conn.propertyName}
                        </CardTitle>
                        <CardDescription className="truncate">
                          {conn.accountName}
                        </CardDescription>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSingle(conn.id);
                      }}
                      className="rounded-md p-1 text-gray-400 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="muted">ID: {conn.propertyId}</Badge>
                  </div>
                  {conn.lastSyncedAt && (
                    <p className="text-xs text-gray-400">
                      Last synced:{" "}
                      {format(conn.lastSyncedAt.toDate(), "MMM d, h:mm a")}
                    </p>
                  )}
                  <div
                    className="flex items-center gap-2 pt-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button asChild size="sm" className="flex-1">
                      <Link href={`/connections/${conn.id}`}>
                        Configure monitors
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <AnomalyConfigModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        onSave={handleBulkSaveConfig}
        saving={bulkSaving}
        connectionId=""
        userId={user?.uid ?? ""}
      />
    </div>
  );
}
