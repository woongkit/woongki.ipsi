import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isOwnerAdmin(req: NextRequest) {
  const isAuthed =
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__";
  if (!isAuthed) return false;
  if (req.cookies.get("admin_role")?.value === "assistant") return false;
  return true;
}

export async function GET(req: NextRequest) {
  if (!isOwnerAdmin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = adminClient();
  const { data } = await db.from("finance_settings").select("*").eq("id", "default").maybeSingle();
  return NextResponse.json({
    settings: data || {
      id: "default",
      commission_rate: 50,
      tax_rate: 3.3,
      ta_cost_monthly: 0,
      target_students: 50,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!isOwnerAdmin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json();
  const db = adminClient();
  const payload = {
    id: "default",
    commission_rate: Number(body.commission_rate ?? 50),
    tax_rate: Number(body.tax_rate ?? 3.3),
    ta_cost_monthly: Number(body.ta_cost_monthly ?? 0),
    target_students: Number(body.target_students ?? 50),
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await db
    .from("finance_settings")
    .upsert(payload, { onConflict: "id" })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ settings: data });
}
