export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { NoticeManager } from "./NoticeManager";

export default async function AdminNoticePage() {
  const supabase = await createClient();

  const { data: notices } = await supabase
    .from("notices")
    .select("*")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  return <NoticeManager initialNotices={notices || []} />;
}
