import {
  getServerAdminSupabase,
  getUserScopedSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";
import { generateId } from "@/lib/utils";

export async function createShortlistSupabase(params: {
  studentId: string;
  title: string;
  listingIds: string[];
}) {
  const client = await getUserScopedSupabase();
  if (!client) return { error: "Supabase unavailable", status: 503 };

  const resolvedIds: string[] = [];
  for (const id of params.listingIds) {
    const uuid = await resolveEntityUuid(client, "listings", id);
    if (uuid) resolvedIds.push(uuid);
  }
  if (resolvedIds.length === 0) {
    return { error: "No valid stays found for shortlist.", status: 400 };
  }

  const token = generateId("parent").replace("parent_", "cn");
  const { data, error } = await client
    .from("shortlists")
    .insert({
      student_id: params.studentId,
      token,
      title: params.title,
      listing_ids: resolvedIds
    })
    .select("*")
    .single();

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { shortlist: data, shareUrl: `/shortlist/${token}` };
}

export async function getShortlistByTokenSupabase(token: string) {
  const client = getServerAdminSupabase();
  if (!client) return null;
  const { data, error } = await client.rpc("get_shortlist_by_token", { share_token: token });
  if (error || !data || (Array.isArray(data) && data.length === 0)) {
    return null;
  }
  return Array.isArray(data) ? data[0] : data;
}
