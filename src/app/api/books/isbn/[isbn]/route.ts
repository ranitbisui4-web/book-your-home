import { NextResponse } from "next/server";

const FALLBACK_CATALOG: Record<string, { title: string; author: string; edition: string; mrp: number }> = {
  "9780262046305": { title: "Introduction to Algorithms (CLRS)", author: "Cormen, Leiserson, Rivest, Stein", edition: "4th Edition", mrp: 1200 },
  "9780134685991": { title: "Operating System Concepts", author: "Silberschatz, Galvin, Gagne", edition: "10th Edition", mrp: 890 },
  "9788177091878": { title: "Higher Engineering Mathematics", author: "B.S. Grewal", edition: "44th Edition", mrp: 750 }
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ isbn: string }> }
) {
  const { isbn } = await context.params;
  const clean = isbn.replace(/[^0-9X]/gi, "");
  if (clean.length < 10) {
    return NextResponse.json({ error: "Enter a valid 10 or 13 digit ISBN." }, { status: 400 });
  }

  const local = FALLBACK_CATALOG[clean];
  if (local) {
    return NextResponse.json({ isbn: clean, source: "catalog", ...local });
  }

  // Try Open Library public ISBN API (Section 3.5)
  try {
    const res = await fetch(`https://openlibrary.org/isbn/${clean}.json`, {
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: string;
        edition_name?: string;
        by_statement?: string;
      };
      return NextResponse.json({
        isbn: clean,
        source: "openlibrary",
        title: data.title ?? "",
        author: data.by_statement ?? "Author (verify from cover)",
        edition: data.edition_name ?? "",
        mrp: 500
      });
    }
  } catch {
    // Graceful offline fallback
  }

  return NextResponse.json(
    { isbn: clean, source: "manual", title: "", author: "", edition: "", mrp: 0 },
    { status: 200 }
  );
}
