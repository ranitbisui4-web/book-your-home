import {
  getServerAdminSupabase,
  mapPostgresErrorToHttp,
  resolveEntityUuid
} from "./utils";

export async function completeSafetyCheckAtomicSupabase(params: {
  listingIdOrLegacy: string;
  verifierId: string;
  trustLevel: "L0" | "L1" | "L2" | "L3";
  exitClear: boolean;
  electricalSafeVisual: boolean;
  lightingAdequate: boolean;
  waterCleanVisual: boolean;
  lockableDoors: boolean;
  phoneVerified: boolean;
  ownerIdChecked: boolean;
  siteVisited: boolean;
  notes: string;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const listingId = await resolveEntityUuid(admin, "listings", params.listingIdOrLegacy);
  if (!listingId) return { error: "Listing not found", status: 404 };

  const { data, error } = await admin.rpc("complete_safety_check_atomic", {
    p_listing_id: listingId,
    p_verifier_id: params.verifierId,
    p_trust_level: params.trustLevel,
    p_exit_clear: params.exitClear,
    p_electrical_safe: params.electricalSafeVisual,
    p_lighting_adequate: params.lightingAdequate,
    p_water_clean: params.waterCleanVisual,
    p_lockable_doors: params.lockableDoors,
    p_phone_verified: params.phoneVerified,
    p_owner_id_checked: params.ownerIdChecked,
    p_site_visited: params.siteVisited,
    p_notes: params.notes
  });
  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { safetyCheck: data };
}

export async function resolveReportWithStrikeAtomicSupabase(params: {
  reportIdOrLegacy: string;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  resolutionNote: string;
  issueStrike: boolean;
  immediateBan: boolean;
  adminId: string;
}) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const reportId = await resolveEntityUuid(admin, "reports", params.reportIdOrLegacy);
  if (!reportId) return { error: "Report not found", status: 404 };

  const { data, error } = await admin.rpc("resolve_report_with_strike_atomic", {
    p_report_id: reportId,
    p_status: params.status,
    p_resolution_note: params.resolutionNote,
    p_issue_strike: params.issueStrike,
    p_immediate_ban: params.immediateBan,
    p_admin_id: params.adminId
  });
  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return { report: data };
}

export async function runVacancyStalenessJobSupabase(actorId: string) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const { data, error } = await admin.rpc("run_vacancy_staleness_job", {
    p_actor_id: actorId
  });
  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return data as { markedUnconfirmed: number; markedHidden: number };
}

export async function anonymizeUserAccountDpdpSupabase(userId: string) {
  const admin = getServerAdminSupabase();
  if (!admin) return { error: "Supabase unavailable", status: 503 };
  const { data, error } = await admin.rpc("anonymize_user_account_dpdp", {
    p_user_id: userId
  });
  if (error) {
    const mapped = mapPostgresErrorToHttp(error);
    return { error: mapped.message, status: mapped.status };
  }
  return data as { anonymized: boolean };
}
