"use client";

import React, { useState } from "react";
import { Camera, Search, StopCircle } from "lucide-react";
import { Button, Input } from "./ui/primitives";

interface IsbnResult {
  isbn: string;
  title: string;
  author: string;
  edition: string;
  mrp: number;
  source: string;
}

export function IsbnScanner({ onDetected }: { onDetected: (info: IsbnResult) => void }) {
  const [isbn, setIsbn] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const controlsRef = React.useRef<{ stop: () => void } | null>(null);

  const lookupIsbn = async (code: string) => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/books/isbn/${encodeURIComponent(code)}`);
      const data = (await res.json()) as IsbnResult & { error?: string };
      if (!res.ok) {
        setMsg(data.error ?? "ISBN lookup failed");
        return;
      }
      onDetected(data);
      setMsg(
        data.title
          ? `Found "${data.title}" (${data.source}). Review price & details below.`
          : "No auto-match found. Please type the book details manually."
      );
    } finally {
      setLoading(false);
    }
  };

  const startScan = async () => {
    setMsg(null);
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      setScanning(true);
      if (!videoRef.current) return;
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (result) {
            const text = result.getText();
            setIsbn(text);
            controls.stop();
            setScanning(false);
            void lookupIsbn(text);
          }
        }
      );
      controlsRef.current = controls;
    } catch {
      setScanning(false);
      setMsg("Camera unavailable in this browser. Type the 13-digit ISBN manually.");
    }
  };

  const stopScan = () => {
    controlsRef.current?.stop();
    setScanning(false);
  };

  return (
    <div className="space-y-3 rounded-control border border-border bg-canvas p-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          placeholder="Enter ISBN (e.g. 9780262046305)"
          value={isbn}
          onChange={(e) => setIsbn(e.target.value)}
          aria-label="ISBN barcode number"
        />
        <Button type="button" variant="secondary" loading={loading} onClick={() => void lookupIsbn(isbn)}>
          <Search className="h-4 w-4" aria-hidden="true" />
          Lookup
        </Button>
        {!scanning ? (
          <Button type="button" variant="primary" onClick={() => void startScan()}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            Scan barcode
          </Button>
        ) : (
          <Button type="button" variant="danger" onClick={stopScan}>
            <StopCircle className="h-4 w-4" aria-hidden="true" />
            Stop
          </Button>
        )}
      </div>
      {scanning && (
        <video ref={videoRef} className="h-44 w-full rounded-control bg-black object-cover" />
      )}
      {msg && <p className="text-xs text-muted">{msg}</p>}
    </div>
  );
}
