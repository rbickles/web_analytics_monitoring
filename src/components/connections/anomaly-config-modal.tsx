"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  AnomalyConfig,
  AnomalyConfigFormData,
  MetricType,
  ScheduleType,
  STANDARD_GA4_METRICS,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (data: AnomalyConfigFormData) => Promise<void>;
  initialData?: AnomalyConfig | null;
  saving: boolean;
  connectionId: string;
  userId: string;
}

const DEFAULT_FORM: AnomalyConfigFormData = {
  name: "",
  metric: "sessions",
  metricType: "standard",
  schedule: "daily",
  lookbackWindowDays: 28,
  zScoreThreshold: 2.5,
  enableWeekdayComparison: true,
  enableYoY: false,
  emailAlerts: true,
  emailRecipients: [],
  notifyInApp: true,
};

export function AnomalyConfigModal({
  open,
  onClose,
  onSave,
  initialData,
  saving,
}: Props) {
  const [form, setForm] = useState<AnomalyConfigFormData>(DEFAULT_FORM);
  const [customMetric, setCustomMetric] = useState("");
  const [recipientInput, setRecipientInput] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof AnomalyConfigFormData, string>>>({});

  useEffect(() => {
    if (initialData) {
      const { id, isActive, lastRunAt, nextRunAt, createdAt, ...rest } = initialData;
      setForm(rest);
      if (rest.metricType !== "standard") {
        setCustomMetric(rest.metric);
      }
    } else {
      setForm(DEFAULT_FORM);
      setCustomMetric("");
    }
    setErrors({});
    setRecipientInput("");
  }, [initialData, open]);

  const setField = <K extends keyof AnomalyConfigFormData>(
    key: K,
    value: AnomalyConfigFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const newErrors: typeof errors = {};
    if (!form.name.trim()) newErrors.name = "Name is required";
    if (!form.metric.trim()) newErrors.metric = "Metric is required";
    if (form.lookbackWindowDays < 7 || form.lookbackWindowDays > 365)
      newErrors.lookbackWindowDays = "Must be between 7 and 365 days";
    if (form.zScoreThreshold < 1 || form.zScoreThreshold > 5)
      newErrors.zScoreThreshold = "Must be between 1.0 and 5.0";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    await onSave(form);
  };

  const addRecipient = () => {
    const email = recipientInput.trim();
    if (!email || !email.includes("@")) return;
    if (!form.emailRecipients.includes(email)) {
      setField("emailRecipients", [...form.emailRecipients, email]);
    }
    setRecipientInput("");
  };

  const removeRecipient = (email: string) => {
    setField("emailRecipients", form.emailRecipients.filter((r) => r !== email));
  };

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <Dialog.Title className="text-lg font-semibold text-gray-900">
              {initialData ? "Edit Monitor" : "Add Anomaly Monitor"}
            </Dialog.Title>
            <Dialog.Close className="rounded-md p-1 text-gray-400 hover:text-gray-600">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Name */}
            <Input
              id="config-name"
              label="Monitor Name"
              placeholder="e.g. Daily Sessions Monitor"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              error={errors.name}
            />

            {/* Metric Type */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Metric Type</label>
              <div className="flex gap-2">
                {(["standard", "custom_event", "conversion"] as MetricType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setField("metricType", t);
                      if (t === "standard") setField("metric", "sessions");
                      else setCustomMetric("");
                    }}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                      form.metricType === t
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-gray-300 text-gray-600 hover:bg-gray-50"
                    )}
                  >
                    {t === "standard" ? "Standard" : t === "custom_event" ? "Custom Event" : "Conversion"}
                  </button>
                ))}
              </div>
            </div>

            {/* Metric */}
            {form.metricType === "standard" ? (
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">Metric</label>
                <select
                  value={form.metric}
                  onChange={(e) => setField("metric", e.target.value)}
                  className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  {STANDARD_GA4_METRICS.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <Input
                label={form.metricType === "conversion" ? "Conversion Name" : "Event Name"}
                placeholder={form.metricType === "conversion" ? "e.g. purchase" : "e.g. form_submit"}
                value={customMetric}
                onChange={(e) => {
                  setCustomMetric(e.target.value);
                  setField("metric", e.target.value);
                }}
                error={errors.metric}
              />
            )}

            {/* Schedule */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">Check Schedule</label>
              <div className="flex gap-2">
                {(["hourly", "daily", "weekly"] as ScheduleType[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setField("schedule", s)}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors",
                      form.schedule === s
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-gray-300 text-gray-600 hover:bg-gray-50"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Lookback + Z-score */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">
                  Look-back Window (days)
                </label>
                <input
                  type="number"
                  min={7}
                  max={365}
                  value={form.lookbackWindowDays}
                  onChange={(e) =>
                    setField("lookbackWindowDays", parseInt(e.target.value, 10))
                  }
                  className={cn(
                    "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20",
                    errors.lookbackWindowDays && "border-red-500"
                  )}
                />
                {errors.lookbackWindowDays && (
                  <p className="text-xs text-red-600">{errors.lookbackWindowDays}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">
                  Z-score Threshold
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  value={form.zScoreThreshold}
                  onChange={(e) =>
                    setField("zScoreThreshold", parseFloat(e.target.value))
                  }
                  className={cn(
                    "h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20",
                    errors.zScoreThreshold && "border-red-500"
                  )}
                />
                {errors.zScoreThreshold && (
                  <p className="text-xs text-red-600">{errors.zScoreThreshold}</p>
                )}
                <p className="text-xs text-gray-400">
                  Warning ≥ 2.0 · Critical ≥ 3.0
                </p>
              </div>
            </div>

            {/* Comparison toggles */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-gray-700">Comparison Methods</label>
              {[
                {
                  key: "enableWeekdayComparison" as const,
                  label: "Same-weekday comparison",
                  desc: "Compare to the same day of the week historically",
                },
                {
                  key: "enableYoY" as const,
                  label: "Year-over-year comparison",
                  desc: "Include same period from prior year in the baseline",
                },
              ].map(({ key, label, desc }) => (
                <div key={key} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setField(key, !form[key])}
                    className={cn(
                      "relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors",
                      form[key] ? "bg-brand-600" : "bg-gray-200"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                        form[key] ? "translate-x-4" : "translate-x-0.5"
                      )}
                    />
                  </button>
                  <div>
                    <p className="text-sm font-medium text-gray-700">{label}</p>
                    <p className="text-xs text-gray-400">{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Notifications */}
            <div className="space-y-3">
              <label className="text-sm font-medium text-gray-700">Notifications</label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setField("notifyInApp", !form.notifyInApp)}
                  className={cn(
                    "relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors",
                    form.notifyInApp ? "bg-brand-600" : "bg-gray-200"
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                      form.notifyInApp ? "translate-x-4" : "translate-x-0.5"
                    )}
                  />
                </button>
                <p className="text-sm text-gray-700">In-app notifications</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setField("emailAlerts", !form.emailAlerts)}
                  className={cn(
                    "relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition-colors",
                    form.emailAlerts ? "bg-brand-600" : "bg-gray-200"
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform",
                      form.emailAlerts ? "translate-x-4" : "translate-x-0.5"
                    )}
                  />
                </button>
                <p className="text-sm text-gray-700">Email alerts</p>
              </div>

              {form.emailAlerts && (
                <div className="space-y-2 pl-12">
                  <div className="flex gap-2">
                    <input
                      type="email"
                      placeholder="Add email recipient"
                      value={recipientInput}
                      onChange={(e) => setRecipientInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addRecipient();
                        }
                      }}
                      className="h-9 flex-1 rounded-lg border border-gray-300 px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={addRecipient}>
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {form.emailRecipients.map((email) => (
                      <span
                        key={email}
                        className="flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700"
                      >
                        {email}
                        <button
                          type="button"
                          onClick={() => removeRecipient(email)}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {initialData ? "Save Changes" : "Create Monitor"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
