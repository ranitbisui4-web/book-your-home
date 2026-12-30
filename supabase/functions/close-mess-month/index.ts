// Supabase Edge Function: Lock previous mess month on the 3rd (Section 5.2)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const monthKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;

  const { data: groups } = await supabase.from("mess_groups").select("id, fixed_cost_monthly");
  let closed = 0;

  for (const g of groups ?? []) {
    const { data: expenses } = await supabase
      .from("market_expenses")
      .select("amount")
      .eq("mess_id", g.id)
      .eq("month_key", monthKey);
    const { data: meals } = await supabase
      .from("meal_marks")
      .select("breakfast, lunch, dinner")
      .eq("mess_id", g.id)
      .gte("meal_date", `${monthKey}-01`)
      .lte("meal_date", `${monthKey}-31`);
    const { data: members } = await supabase
      .from("mess_members")
      .select("id")
      .eq("mess_id", g.id);

    const totalSpending = (expenses ?? []).reduce((s, e) => s + e.amount, 0);
    const totalMeals = (meals ?? []).reduce(
      (s, m) => s + Number(m.breakfast) + Number(m.lunch) + Number(m.dinner),
      0
    );
    const mealRate = totalMeals > 0 ? Math.round((totalSpending / totalMeals) * 100) / 100 : 0;
    const fixedPerMember =
      (members?.length ?? 0) > 0
        ? Math.round((g.fixed_cost_monthly / members!.length) * 100) / 100
        : 0;

    await supabase.from("month_closes").upsert({
      mess_id: g.id,
      month_key: monthKey,
      total_spending: totalSpending,
      total_meals: totalMeals,
      meal_rate: mealRate,
      fixed_cost_per_member: fixedPerMember,
      locked: true
    });
    closed++;
  }

  return new Response(JSON.stringify({ closed, monthKey }), {
    headers: { "Content-Type": "application/json" }
  });
});
