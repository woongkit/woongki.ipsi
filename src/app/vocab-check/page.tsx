import type { Metadata } from "next";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { VocabCheckClient, type PublicVocabSession } from "./VocabCheckClient";

export const metadata: Metadata = {
  title: "WOONGKEY ENGLISH · 단어 오답 번호 입력",
  description: "로그인 없이 단어시험에서 틀린 문항 번호만 빠르게 기록합니다.",
};

export const dynamic = "force-dynamic";

function getAdminDb() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export default async function VocabCheckPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string; class?: string }>;
}) {
  const params = await searchParams;
  const db = getAdminDb();

  let sessions: PublicVocabSession[] = [];

  if (params.session) {
    const { data } = await db
      .from("vocab_check_sessions")
      .select("id, title, class_name, test_date, total_questions, pass_score, is_active")
      .eq("id", params.session)
      .limit(1);
    if (data && data.length > 0) {
      sessions = data as PublicVocabSession[];
    }
  }

  if (sessions.length === 0) {
    const { data } = await db
      .from("vocab_check_sessions")
      .select("id, title, class_name, test_date, total_questions, pass_score, is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(20);
    sessions = (data as PublicVocabSession[]) || [];
  }

  return (
    <VocabCheckClient
      sessions={sessions}
      initialSessionId={params.session}
      initialClass={params.class}
    />
  );
}
