import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(value: number, decimals = 0): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return value.toFixed(decimals);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function computeNextRunAt(
  schedule: "hourly" | "daily" | "weekly",
  from: Date = new Date()
): Date {
  const next = new Date(from);
  switch (schedule) {
    case "hourly":
      next.setHours(next.getHours() + 1);
      break;
    case "daily":
      next.setDate(next.getDate() + 1);
      next.setHours(8, 0, 0, 0); // 8am next day
      break;
    case "weekly":
      next.setDate(next.getDate() + 7);
      next.setHours(8, 0, 0, 0);
      break;
  }
  return next;
}
