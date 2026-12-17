import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getClassDef, normalizeClassName } from "@/lib/classes";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return (
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__"
  );
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (rows.length === 0) {
    return NextResponse.json({ error: "등록할 원생이 없습니다." }, { status: 400 });
  }

  const db = adminClient();
  const { data: existingStudents } = await db.from("students").select("*");
  const current = existingStudents || [];

  let addedCount = 0;
  let updatedCount = 0;

  for (const row of rows) {
    const name = String(row.name || "").trim();
    if (!name) continue;
    const cls = normalizeClassName(row.class_name, "심학1");
    const sPhone = String(row.student_phone || "").trim() || null;
    const pPhone = String(row.parent_phone || "").trim() || null;
    const memo = String(row.memo || "").trim() || null;
    const firstDay = String(row.first_day || "").trim();
    const isNew = Boolean(row.isNewStudent);
    const contactExported = Boolean(row.contactExported);

    const normP = (pPhone || "").replace(/\D/g, "");
    const match = current.find(
      (s: any) =>
        s.name === name &&
        (normalizeClassName(s.class_name) === cls ||
          (normP && (s.parent_phone || "").replace(/\D/g, "") === normP))
    );

    if (match) {
      const prevOb = match.onboarding || {};
      await db
        .from("students")
        .update({
          class_name: cls,
          student_phone: sPhone || match.student_phone,
          parent_phone: pPhone || match.parent_phone,
          memo: memo || match.memo,
          onboarding: {
            ...prevOb,
            isNewStudent: prevOb.isNewStudent ?? isNew,
            firstDay: firstDay || prevOb.firstDay || "",
            contactExported: contactExported || prevOb.contactExported || false,
          },
        })
        .eq("id", match.id);
      updatedCount += 1;
    } else {
      const last4 =
        (sPhone || "").replace(/\D/g, "").slice(-4) ||
        (pPhone || "").replace(/\D/g, "").slice(-4) ||
        String(Math.floor(1000 + Math.random() * 9000));
      let code = String(row.student_code || "").trim() || last4;
      if (current.some((s: any) => s.student_code === code)) {
        code = `${name}${last4}`;
      }
      const { data: inserted } = await db
        .from("students")
        .insert({
          name,
          student_code: code,
          class_name: cls,
          student_phone: sPhone,
          parent_phone: pPhone,
          tuition: getClassDef(cls).defaultTuition,
          memo,
          onboarding: {
            isNewStudent: isNew,
            noticeSent: false,
            parentNoticeSent: false,
            studentNoticeSent: false,
            firstDay,
            initialConsultDate: "",
            initialConsultDone: false,
            initialConsultMemo: "",
            firstClassParentCallDone: false,
            contactExported,
          },
        })
        .select()
        .single();
      if (inserted) {
        current.push(inserted);
        addedCount += 1;
      }
    }
  }

  const { data: allStudents } = await db
    .from("students")
    .select("*")
    .order("created_at", { ascending: false });

  return NextResponse.json({
    addedCount,
    updatedCount,
    students: allStudents || [],
  });
}
