"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

interface Props {
  actualValue: number;
  expectedValue: number;
  date: string;
  metricName: string;
}

/**
 * D3.js bar chart showing actual vs expected metric values
 * with a visual indicator of the anomaly delta.
 */
export function AnomalyTrendChart({
  actualValue,
  expectedValue,
  date,
  metricName,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 20, right: 20, bottom: 40, left: 60 };
    const width = svgRef.current.clientWidth - margin.left - margin.right;
    const height = 200 - margin.top - margin.bottom;

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const data = [
      { label: "Expected", value: expectedValue, color: "#3b82f6" },
      { label: "Actual", value: actualValue, color: actualValue > expectedValue ? "#ef4444" : "#10b981" },
    ];

    const maxVal = Math.max(actualValue, expectedValue) * 1.2;

    const x = d3
      .scaleBand()
      .domain(data.map((d) => d.label))
      .range([0, width])
      .padding(0.4);

    const y = d3.scaleLinear().domain([0, maxVal]).range([height, 0]).nice();

    // Grid lines
    g.append("g")
      .attr("class", "grid")
      .call(
        d3
          .axisLeft(y)
          .tickSize(-width)
          .tickFormat(() => "")
          .ticks(4)
      )
      .call((axis) => {
        axis.select(".domain").remove();
        axis.selectAll(".tick line")
          .attr("stroke", "#f3f4f6")
          .attr("stroke-dasharray", "4,2");
      });

    // Bars
    g.selectAll(".bar")
      .data(data)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", (d) => x(d.label) ?? 0)
      .attr("y", (d) => y(d.value))
      .attr("width", x.bandwidth())
      .attr("height", (d) => height - y(d.value))
      .attr("rx", 6)
      .attr("fill", (d) => d.color)
      .attr("opacity", 0.85);

    // Value labels on bars
    g.selectAll(".bar-label")
      .data(data)
      .enter()
      .append("text")
      .attr("class", "bar-label")
      .attr("x", (d) => (x(d.label) ?? 0) + x.bandwidth() / 2)
      .attr("y", (d) => y(d.value) - 6)
      .attr("text-anchor", "middle")
      .attr("font-size", "12")
      .attr("font-weight", "600")
      .attr("fill", "#374151")
      .text((d) => {
        if (d.value >= 1_000_000) return `${(d.value / 1_000_000).toFixed(1)}M`;
        if (d.value >= 1_000) return `${(d.value / 1_000).toFixed(1)}K`;
        return d.value.toFixed(0);
      });

    // X axis
    g.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .call((axis) => {
        axis.select(".domain").remove();
        axis.selectAll(".tick line").remove();
        axis
          .selectAll("text")
          .attr("font-size", "12")
          .attr("fill", "#6b7280");
      });

    // Y axis
    g.append("g")
      .call(d3.axisLeft(y).ticks(4).tickFormat((val) => {
        const n = Number(val);
        if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
        if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
        return String(n);
      }))
      .call((axis) => {
        axis.select(".domain").remove();
        axis.selectAll(".tick line").remove();
        axis
          .selectAll("text")
          .attr("font-size", "11")
          .attr("fill", "#9ca3af");
      });

    // Delta annotation
    const delta = actualValue - expectedValue;
    const deltaPercent = expectedValue !== 0
      ? ((delta / expectedValue) * 100).toFixed(1)
      : "∞";
    const deltaLabel = `${delta >= 0 ? "+" : ""}${deltaPercent}%`;
    const deltaColor = delta >= 0 ? "#ef4444" : "#10b981";

    g.append("text")
      .attr("x", width / 2)
      .attr("y", -4)
      .attr("text-anchor", "middle")
      .attr("font-size", "13")
      .attr("font-weight", "600")
      .attr("fill", deltaColor)
      .text(`Δ ${deltaLabel} from expected`);
  }, [actualValue, expectedValue]);

  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-3">
        {metricName} — {date}
      </p>
      <div className="rounded-lg bg-gray-50 p-4">
        <svg ref={svgRef} className="w-full" height={200} />
      </div>
    </div>
  );
}
