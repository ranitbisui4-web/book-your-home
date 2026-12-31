import {
  getServerAdminSupabase,
  getUserScopedSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";

export async function listBooksSupabase() {
  const client = (await getUserScopedSupabase()) ?? getServerAdminSupabase();
  if (!client) return null;

  const [{ data: listings }, { data: wanted }] = await Promise.all([
    client
      .from("book_listings")
      .select("*, books(*), profiles(full_name)")
      .neq("status", "removed")
      .order("created_at", { ascending: false }),
    client.from("wanted_books").select("*, profiles(full_name)").order("created_at", { ascending: false })
  ]);

  return { books: listings ?? [], wanted: wanted ?? [] };
}

export async function reserveBookAtomicSupabase(params: {
  listingIdOrLegacy: string;
  buyerId: string;
  holdHours?: number;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const listingId = await resolveEntityUuid(admin, "book_listings", params.listingIdOrLegacy);
  if (!listingId) return { error: "Book not found", status: 404 };

  const { data, error } = await admin.rpc("reserve_book_atomic", {
    p_listing_id: listingId,
    p_buyer_id: params.buyerId,
    p_hold_hours: params.holdHours ?? 48
  });

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { book: data };
}
