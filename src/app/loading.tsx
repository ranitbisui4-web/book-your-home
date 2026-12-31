import React from "react";

export default function Loading() {
  return (
    <div className="space-y-8 animate-pulse" aria-label="Loading content">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
        <div className="space-y-4">
          <div className="h-10 w-3/4 rounded-control bg-surface" />
          <div className="h-5 w-2/3 rounded-control bg-surface" />
          <div className="h-24 w-full rounded-card border border-border bg-surface" />
        </div>
        <div className="aspect-[16/10] w-full rounded-card bg-surface" />
      </div>
      <div className="stay-grid">
        {[1, 2, 3].map((i) => (
          <div key={i} className="overflow-hidden rounded-card border border-border bg-canvas">
            <div className="aspect-[16/10] w-full bg-surface" />
            <div className="space-y-2 p-4">
              <div className="h-5 w-2/3 rounded bg-surface" />
              <div className="h-4 w-1/2 rounded bg-surface" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
