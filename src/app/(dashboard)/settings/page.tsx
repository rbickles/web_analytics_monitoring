"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/lib/use-toast";
import { User, Mail, Shield } from "lucide-react";

export default function SettingsPage() {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "users", user.uid), { displayName });
      toast({ title: "Settings saved" });
    } catch {
      toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your account preferences</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-brand-50 p-2">
              <User className="h-5 w-5 text-brand-600" />
            </div>
            <div>
              <CardTitle className="text-base">Profile</CardTitle>
              <CardDescription>Your account information</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            label="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <Input
            label="Email"
            value={user?.email ?? ""}
            disabled
          />
          <Button loading={saving} onClick={handleSave}>
            Save Changes
          </Button>
        </CardContent>
      </Card>

      {/* Plan */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-2">
              <Shield className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <CardTitle className="text-base">Plan</CardTitle>
              <CardDescription>Your current subscription</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-brand-200 bg-brand-50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-brand-900">Free Plan</p>
                <p className="text-sm text-brand-700 mt-0.5">
                  Up to 3 GA4 properties · Daily anomaly checks
                </p>
              </div>
              <Button variant="outline" size="sm" disabled>
                Upgrade (Coming Soon)
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Email */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-yellow-50 p-2">
              <Mail className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <CardTitle className="text-base">Email Alerts</CardTitle>
              <CardDescription>
                Manage email recipients per monitor in the Connections section
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">
            Email alert recipients are configured per anomaly monitor. Visit{" "}
            <a href="/connections" className="text-brand-600 hover:underline">
              Connections
            </a>{" "}
            → select a property → edit a monitor to update email recipients.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
