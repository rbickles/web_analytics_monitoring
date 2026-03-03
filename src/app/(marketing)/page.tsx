import Link from "next/link";
import { BarChart3, Bell, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="border-b border-gray-100 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-brand-600" />
            <span className="text-lg font-bold text-gray-900">
              GA4 Anomaly Radar
            </span>
          </div>
          <Button asChild size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-6 py-24 text-center">
        <div className="mx-auto max-w-3xl">
          <span className="inline-block rounded-full bg-brand-50 px-4 py-1.5 text-sm font-medium text-brand-700 mb-6">
            Now in Beta
          </span>
          <h1 className="text-5xl font-bold tracking-tight text-gray-900 sm:text-6xl">
            Know before your client does
          </h1>
          <p className="mt-6 text-xl text-gray-500">
            Automated anomaly detection for Google Analytics 4. Connect your
            GA4 properties, set your thresholds, and get alerted the moment
            something goes wrong.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Button asChild size="lg">
              <Link href="/login">Get started free</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="#features">Learn more</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-20 bg-gray-50">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-bold text-gray-900 mb-16">
            Everything you need to stay ahead
          </h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Zap,
                title: "Instant Alerts",
                desc: "Get notified via email the moment an anomaly is detected across any of your GA4 properties.",
              },
              {
                icon: BarChart3,
                title: "Statistical Rigor",
                desc: "Z-score analysis with look-back windows, same-weekday comparisons, and year-over-year checks to eliminate noise.",
              },
              {
                icon: Shield,
                title: "Multi-property",
                desc: "Agencies can connect dozens of client GA4 accounts under a single login and manage alerts centrally.",
              },
              {
                icon: Bell,
                title: "Custom Metrics",
                desc: "Monitor standard GA4 events, custom conversions, or any event you've configured in your property.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-xl bg-white p-6 shadow-sm border border-gray-200">
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                  <Icon className="h-5 w-5 text-brand-600" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-20 text-center">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Ready to monitor smarter?
          </h2>
          <p className="text-lg text-gray-500 mb-8">
            Sign in with your Google account and connect your first GA4
            property in minutes.
          </p>
          <Button asChild size="lg">
            <Link href="/login">Start for free</Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-gray-100 px-6 py-8 text-center text-sm text-gray-400">
        © {new Date().getFullYear()} GA4 Anomaly Radar. All rights reserved.
      </footer>
    </div>
  );
}
