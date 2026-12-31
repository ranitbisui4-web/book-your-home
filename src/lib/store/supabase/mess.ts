import {
  getServerAdminSupabase,
  getUserScopedSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";
import { calculateMessStatement } from "@/modules/mess";

export async function isMessMemberSupabase(
  messIdOrLegacy: string,
  userId: string
): Promise<{ messId: string | null; isMember: boolean; isManager: boolean }> {
  const admin = getServerAdminSupabase();
  if (!admin) return { messId: null, isMember: false, isManager: false };
  const messId = await resolveEntityUuid(admin, "mess_groups", messIdOrLegacy);
  if (!messId) return { messId: null, isMember: false, isManager: false };

  const [{ data: group }, { data: member }] = await Promise.all([
    admin.from("mess_groups").select("manager_id").eq("id", messId).maybeSingle(),
    admin
      .from("mess_members")
      .select("id")
      .eq("mess_id", messId)
      .eq("user_id", userId)
      .maybeSingle()
  ]);

  return {
    messId,
    isMember: Boolean(member),
    isManager: group?.manager_id === userId
  };
}

export async function getMessStatementSupabase(params: {
  messIdOrLegacy: string;
  monthKey?: string | null;
}) {
  const client = await getUserScopedSupabase();
  if (!client) return { error: "Supabase unavailable", status: 503 };

  const messId = await resolveEntityUuid(client, "mess_groups", params.messIdOrLegacy);
  if (!messId) return { error: "Mess group not found", status: 404 };

  const { data: group } = await client
    .from("mess_groups")
    .select("*")
    .eq("id", messId)
    .maybeSingle();
  if (!group) return { error: "Mess group not found", status: 404 };

  const monthKey = params.monthKey || (group.active_month as string);
  const [{ data: members }, { data: expenses }, { data: marks }, { data: closes }] =
    await Promise.all([
      client.from("mess_members").select("user_id, profiles(full_name)").eq("mess_id", messId),
      client
        .from("market_expenses")
        .select("*")
        .eq("mess_id", messId)
        .eq("month_key", monthKey)
        .order("created_at", { ascending: false }),
      client
        .from("meal_marks")
        .select("*")
        .eq("mess_id", messId)
        .gte("meal_date", `${monthKey}-01`)
        .lte("meal_date", `${monthKey}-31`),
      client.from("month_closes").select("*").eq("mess_id", messId)
    ]);

  const totalSpending = (expenses ?? []).reduce((sum, e) => sum + Number(e.amount), 0);
  const closed = (closes ?? []).find((mc) => mc.month_key === monthKey);

  const statementMembers = (members ?? []).map((mm) => {
    const uid = mm.user_id as string;
    const memberMeals = (marks ?? [])
      .filter((m) => m.member_id === uid || m.member_id === mm.user_id)
      .reduce((sum, m) => sum + Number(m.breakfast) + Number(m.lunch) + Number(m.dinner), 0);
    const alreadySpent = (expenses ?? [])
      .filter((e) => e.paid_by_user_id === uid)
      .reduce((sum, e) => sum + Number(e.amount), 0);
    return {
      memberId: uid,
      userId: uid,
      name: (mm.profiles as { full_name?: string } | null)?.full_name ?? "Member",
      meals: memberMeals,
      alreadySpent
    };
  });

  const statement = calculateMessStatement({
    messId,
    monthKey,
    fixedCostMonthly: Number(group.fixed_cost_monthly),
    locked: Boolean(closed?.locked),
    members: statementMembers,
    totalSpending
  });

  return { group, statement, expenses: expenses ?? [], mealMarks: marks ?? [], monthCloses: closes ?? [] };
}

export async function closeMessMonthAtomicSupabase(params: {
  messIdOrLegacy: string;
  monthKey: string;
  actorId: string;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const messId = await resolveEntityUuid(admin, "mess_groups", params.messIdOrLegacy);
  if (!messId) return { error: "Mess group not found", status: 404 };

  const { data, error } = await admin.rpc("close_mess_month_atomic", {
    p_mess_id: messId,
    p_month_key: params.monthKey,
    p_actor_id: params.actorId
  });
  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { monthClose: data };
}
