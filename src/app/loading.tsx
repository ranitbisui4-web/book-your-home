import React from "react";

export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading content">
      <div className="h-44 rounded-card bg-forest/15" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-card border border-border bg-surface" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-card border border-border bg-surface" />
        ))}
      </div>
    </div>
  );
}
