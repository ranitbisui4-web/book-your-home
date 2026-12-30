// Supabase Edge Function: Vacancy staleness check (Section 5.1, TC-05)
// Rule: Ask owners every 10 days. No reply in 5 days -> 'unconfirmed'. 10 days -> 'hidden'.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const now = Date.now();
  const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();
  const fiveDaysAgo = new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString();

  const { data: hidden } = await supabase
    .from("listings")
    .update({ status: "hidden" })
    .in("status", ["live", "unconfirmed"])
    .lt("last_vacancy_confirmed_at", tenDaysAgo)
    .select("id");

  const { data: unconfirmed } = await supabase
    .from("listings")
    .update({ status: "unconfirmed" })
    .eq("status", "live")
    .lt("last_vacancy_confirmed_at", fiveDaysAgo)
    .gte("last_vacancy_confirmed_at", tenDaysAgo)
    .select("id");

  return new Response(
    JSON.stringify({
      hiddenCount: hidden?.length ?? 0,
      unconfirmedCount: unconfirmed?.length ?? 0
    }),
    { headers: { "Content-Type": "application/json" } }
  );
});
