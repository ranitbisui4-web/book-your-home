"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, BookMarked } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/lib/auth/context";
import { BookCard, type BookCardData } from "@/components/BookCard";
import { IsbnScanner } from "@/components/IsbnScanner";
import { Button, Card, FormField, Input, Select, Badge } from "@/components/ui/primitives";
import { getSuggestedBookPrice, type BookCondition } from "@/modules/books";
import { formatINR } from "@/lib/utils";

interface WantedItem {
  id: string;
  studentName: string;
  title: string;
  course: string;
  semester: number;
  subject: string;
  maxBudget: number;
}

export default function BooksPage() {
  const { t } = useI18n();
  const { user } = useAuth();

  const [books, setBooks] = useState<BookCardData[]>([]);
  const [wanted, setWanted] = useState<WantedItem[]>([]);
  const [q, setQ] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [semFilter, setSemFilter] = useState("");
  const [showListForm, setShowListForm] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // List book form
  const [isbn, setIsbn] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [edition, setEdition] = useState("");
  const [mrp, setMrp] = useState("800");
  const [course, setCourse] = useState("B.Tech CSE");
  const [semester, setSemester] = useState("3");
  const [subject, setSubject] = useState("");
  const [condition, setCondition] = useState<BookCondition>("good");
  const [askingPrice, setAskingPrice] = useState("360");
  const [isFree, setIsFree] = useState(false);
  const [isBundle, setIsBundle] = useState(false);
  const [pickupSpot, setPickupSpot] = useState("Jadavpur Central Library Gate");
  const [isOriginalConfirmed, setIsOriginalConfirmed] = useState(false);

  // Wanted book form
  const [wantedTitle, setWantedTitle] = useState("");
  const [wantedSubject, setWantedSubject] = useState("");
  const [wantedBudget, setWantedBudget] = useState("400");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (courseFilter) params.set("course", courseFilter);
    if (semFilter) params.set("semester", semFilter);
    const res = await fetch(`/api/books?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { books: BookCardData[]; wanted: WantedItem[] };
      setBooks(data.books);
      setWanted(data.wanted);
    }
  }, [q, courseFilter, semFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const suggestedPrice = getSuggestedBookPrice(Number(mrp) || 0, condition);

  const handleListBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFeedback({ ok: false, text: "Please sign in first to list a book." });
      return;
    }
    const res = await fetch("/api/books", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isbn,
        title,
        author,
        edition,
        mrp: Number(mrp),
        course,
        semester: Number(semester),
        subject,
        condition,
        askingPrice: isFree ? 0 : Number(askingPrice),
        isFree,
        isBundle,
        pickupSpot,
        isOriginalConfirmed
      })
    });
    const out = (await res.json()) as { error?: string; matchedWantedCount?: number };
    if (res.ok) {
      setShowListForm(false);
      setTitle("");
      setAuthor("");
      setSubject("");
      setFeedback({
        ok: true,
        text: `Book listed!${out.matchedWantedCount ? ` ${out.matchedWantedCount} wanted-list student(s) alerted.` : ""}`
      });
      await load();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Failed to list book." });
    }
  };

  const handleWanted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFeedback({ ok: false, text: "Sign in to post a wanted book alert." });
      return;
    }
    const res = await fetch("/api/books/wanted", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: wantedTitle,
        course,
        semester: Number(semester),
        subject: wantedSubject || wantedTitle,
        maxBudget: Number(wantedBudget)
      })
    });
    if (res.ok) {
      setWantedTitle("");
      setWantedSubject("");
      setFeedback({ ok: true, text: "Added to wanted list! You will get alerted when listed." });
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t.books.title}</h1>
          <p className="mt-1 text-sm text-muted">{t.books.subtitle}</p>
        </div>
        <Button onClick={() => setShowListForm((v) => !v)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.books.listBook}
        </Button>
      </div>

      <div className="rounded-card border border-border bg-surface px-4 py-3 text-xs text-muted">
        <strong className="text-ink">{t.books.originalOnlyNote}</strong> · {t.books.priceGuide}
      </div>

      {feedback && (
        <div
          className={`rounded-card border p-3 text-sm font-medium ${
            feedback.ok
              ? "border-success/30 bg-success-soft text-success"
              : "border-danger/30 bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* List a book form */}
      {showListForm && (
        <Card className="space-y-4 border-primary/40">
          <h2 className="text-base font-bold text-ink">List an original printed book</h2>
          <IsbnScanner
            onDetected={(info) => {
              setIsbn(info.isbn);
              if (info.title) setTitle(info.title);
              if (info.author) setAuthor(info.author);
              if (info.edition) setEdition(info.edition);
              if (info.mrp > 0) {
                setMrp(String(info.mrp));
                setAskingPrice(String(getSuggestedBookPrice(info.mrp, condition)));
              }
            }}
          />
          <form onSubmit={(e) => void handleListBook(e)} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField id="b-title" label="Title">
              <Input id="b-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </FormField>
            <FormField id="b-author" label="Author">
              <Input id="b-author" required value={author} onChange={(e) => setAuthor(e.target.value)} />
            </FormField>
            <FormField id="b-subject" label="Subject">
              <Input id="b-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
            </FormField>
            <FormField id="b-course" label="Course">
              <Input id="b-course" required value={course} onChange={(e) => setCourse(e.target.value)} />
            </FormField>
            <FormField id="b-sem" label="Semester">
              <Select id="b-sem" value={semester} onChange={(e) => setSemester(e.target.value)}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </Select>
            </FormField>
            <FormField id="b-cond" label="Condition">
              <Select
                id="b-cond"
                value={condition}
                onChange={(e) => {
                  const next = e.target.value as BookCondition;
                  setCondition(next);
                  setAskingPrice(String(getSuggestedBookPrice(Number(mrp) || 0, next)));
                }}
              >
                <option value="like_new">Like new (guide 60%)</option>
                <option value="good">Good (guide 45%)</option>
                <option value="fair">Fair (guide 30%)</option>
              </Select>
            </FormField>
            <FormField id="b-mrp" label="Printed MRP (₹)">
              <Input id="b-mrp" type="number" required value={mrp} onChange={(e) => setMrp(e.target.value)} />
            </FormField>
            <FormField
              id="b-price"
              label="Asking price (₹)"
              hint={`Guide price: ${formatINR(suggestedPrice)} · Never above MRP`}
            >
              <Input
                id="b-price"
                type="number"
                disabled={isFree}
                value={isFree ? "0" : askingPrice}
                onChange={(e) => setAskingPrice(e.target.value)}
              />
            </FormField>
            <FormField id="b-spot" label="Public campus pickup spot">
              <Input id="b-spot" required value={pickupSpot} onChange={(e) => setPickupSpot(e.target.value)} />
            </FormField>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <label className="flex items-center gap-2 text-xs text-ink">
                <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                Give away free for juniors
              </label>
              <label className="flex items-center gap-2 text-xs text-ink">
                <input type="checkbox" checked={isBundle} onChange={(e) => setIsBundle(e.target.checked)} />
                This is a semester bundle
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={isOriginalConfirmed}
                  onChange={(e) => setIsOriginalConfirmed(e.target.checked)}
                />
                I confirm this is an original printed book (not a photocopy, pirated copy, PDF, or library book).
              </label>
              <Button type="submit">Publish listing (60-day validity)</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search & Filters */}
      <Card className="grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Title, author, subject or ISBN"
            className="pl-10"
          />
        </div>
        <Select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
          <option value="">All courses</option>
          <option value="B.Tech CSE">B.Tech CSE</option>
          <option value="B.Sc Physics">B.Sc Physics</option>
          <option value="B.Com Hons">B.Com Hons</option>
        </Select>
        <Select value={semFilter} onChange={(e) => setSemFilter(e.target.value)}>
          <option value="">All semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>Semester {s}</option>
          ))}
        </Select>
      </Card>

      {/* Listings Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {books.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>

      {/* Wanted List */}
      <Card className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <BookMarked className="h-4 w-4 text-primary" aria-hidden="true" />
          {t.books.wantedList}
        </h2>
        <form onSubmit={(e) => void handleWanted(e)} className="grid gap-2 sm:grid-cols-4">
          <Input required value={wantedTitle} onChange={(e) => setWantedTitle(e.target.value)} placeholder="Book title needed" />
          <Input value={wantedSubject} onChange={(e) => setWantedSubject(e.target.value)} placeholder="Subject" />
          <Input type="number" value={wantedBudget} onChange={(e) => setWantedBudget(e.target.value)} placeholder="Max budget (₹)" />
          <Button type="submit" variant="secondary">Post wanted alert</Button>
        </form>
        <div className="grid gap-2 sm:grid-cols-2">
          {wanted.map((w) => (
            <div key={w.id} className="flex items-center justify-between rounded-control border border-border bg-canvas px-3 py-2 text-xs">
              <div>
                <p className="font-semibold text-ink">{w.title}</p>
                <p className="text-muted">
                  {w.course} Sem {w.semester} · by {w.studentName}
                </p>
              </div>
              <Badge tone="neutral">≤ {formatINR(w.maxBudget)}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
