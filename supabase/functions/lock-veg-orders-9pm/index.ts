// Supabase Edge Function: Lock 9 pm vegetable orders & queue partner shopping list with retry outbox
// Deploy with: supabase functions deploy lock-veg-orders-9pm
// Schedule via pg_cron at 21:00 IST (15:30 UTC) daily.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const runDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { data: orders, error } = await supabase
    .from("veg_orders")
    .update({ status: "locked" })
    .eq("run_date", runDate)
    .eq("status", "placed")
    .select("id, student_id, subtotal, delivery_fee");

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  // Record idempotent outbox dispatch so partner list is retried until sent (NFR Reliability)
  await supabase.from("outbox").insert({
    channel: "partner_dispatch",
    event_type: "veg_run_locked",
    payload: { run_date: runDate, order_count: orders?.length ?? 0, order_ids: orders?.map((o) => o.id) ?? [] }
  });

  return new Response(JSON.stringify({ locked: orders?.length ?? 0, runDate }), {
    headers: { "Content-Type": "application/json" }
  });
});
