// Server-only Supabase PostgreSQL + PostGIS repository adapter.
// Activated automatically when NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.
// Never import this module from Client Components.

import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/client";

export interface PostGISStayRow {
  listing_id: string;
  property_id: string;
  title: string;
  title_bn: string | null;
  property_type: "mess" | "pg" | "hostel" | "flat";
  gender_allowed: "boys" | "girls" | "any";
  address: string;
  lat: number;
  lng: number;
  distance_km: number;
  rent_monthly: number;
  electricity_monthly: number;
  water_wifi_monthly: number;
  meal_estimate_monthly: number;
  maintenance_monthly: number;
  commute_monthly: number;
  total_monthly: number;
  deposit: number;
  broker_fee: number;
  status: "pending" | "live" | "unconfirmed" | "hidden" | "rejected";
  trust_level: "L0" | "L1" | "L2" | "L3";
}

export function isSupabaseDbActive(): boolean {
  return isSupabaseAdminConfigured();
}

export async function verifySupabaseConnection(): Promise<{
  connected: boolean;
  error?: string;
  collegesCount?: number;
}> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return {
      connected: false,
      error: "Supabase credentials (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not configured."
    };
  }
  const { count, error } = await client
    .from("colleges")
    .select("*", { count: "exact", head: true });
  if (error) {
    return { connected: false, error: error.message };
  }
  return { connected: true, collegesCount: count ?? 0 };
}

/**
 * Location-based property search backed by PostGIS ST_DWithin / ST_Distance RPC.
 * Requires migration 0003_security_postgis_hardening.sql to be applied.
 */
export async function searchStaysWithinRadiusPostGIS(params: {
  centerLat: number;
  centerLng: number;
  radiusKm?: number;
  maxTotalMonthly?: number | null;
  propertyType?: string | null;
  gender?: string | null;
}): Promise<PostGISStayRow[] | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  const { data, error } = await client.rpc("find_stays_within_radius", {
    center_lat: params.centerLat,
    center_lng: params.centerLng,
    radius_km: params.radiusKm ?? 5.0,
    max_total_monthly: params.maxTotalMonthly ?? null,
    filter_property_type: params.propertyType ?? null,
    filter_gender: params.gender ?? null
  });

  if (error) {
    console.error("[CampusNest] PostGIS RPC error:", error.message);
    return null;
  }

  return (data ?? []) as PostGISStayRow[];
}

export async function logAuditSupabase(entry: {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  const { error } = await client.from("audit_logs").insert({
    actor_id: entry.actorId,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    metadata: entry.metadata ?? {}
  });
  if (error) {
    console.error("[CampusNest] Failed to insert Supabase audit log:", error.message);
  }
}
