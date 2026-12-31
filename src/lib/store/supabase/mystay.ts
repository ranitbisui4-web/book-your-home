import {
  getUserScopedSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";

export async function getMyStayRecordsSupabase(params: {
  userId: string;
  isAdmin: boolean;
  requestedStudentId?: string | null;
}) {
  if (
    params.requestedStudentId &&
    params.requestedStudentId !== params.userId &&
    !params.isAdmin
  ) {
    return {
      error: "Access denied. You can only view your own My Stay records.",
      status: 403
    };
  }

  const client = await getUserScopedSupabase();
  if (!client) return { error: "Supabase unavailable", status: 503 };

  const [{ data: conditionReports }, { data: rentReceipts }, { data: complaints }, { data: properties }] =
    await Promise.all([
      client.from("condition_reports").select("*").order("created_at", { ascending: false }),
      client.from("rent_receipts").select("*").order("created_at", { ascending: false }),
      client.from("complaints").select("*").order("created_at", { ascending: false }),
      client.from("properties").select("id, title, owner_id")
    ]);

  return {
    conditionReports: conditionReports ?? [],
    rentReceipts: rentReceipts ?? [],
    complaints: complaints ?? [],
    properties: (properties ?? []).map((p) => ({
      id: p.id as string,
      title: p.title as string,
      ownerId: p.owner_id as string
    }))
  };
}

export async function confirmRentReceiptSupabase(receiptIdOrLegacy: string) {
  const client = await getUserScopedSupabase();
  if (!client) return { error: "Supabase unavailable", status: 503 };

  const receiptId = await resolveEntityUuid(client, "rent_receipts", receiptIdOrLegacy);
  if (!receiptId) return { error: "Receipt not found", status: 404 };

  const { data, error } = await client
    .from("rent_receipts")
    .update({
      owner_confirmed: true,
      owner_confirmed_at: new Date().toISOString()
    })
    .eq("id", receiptId)
    .select("*")
    .single();

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { rentReceipt: data };
}

export async function updateComplaintSupabase(params: {
  complaintIdOrLegacy: string;
  status: "open" | "acknowledged" | "in_progress" | "resolved";
  ownerResponse?: string;
}) {
  const client = await getUserScopedSupabase();
  if (!client) return { error: "Supabase unavailable", status: 503 };

  const complaintId = await resolveEntityUuid(client, "complaints", params.complaintIdOrLegacy);
  if (!complaintId) return { error: "Complaint not found", status: 404 };

  const { data, error } = await client
    .from("complaints")
    .update({
      status: params.status,
      owner_response: params.ownerResponse,
      updated_at: new Date().toISOString()
    })
    .eq("id", complaintId)
    .select("*")
    .single();

  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { complaint: data };
}
