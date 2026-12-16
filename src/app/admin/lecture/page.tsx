export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Video } from "lucide-react";
import { LectureManager } from "./LectureManager";

export default async function AdminLecturePage() {
  const supabase = await createClient();
  const { data: lectures } = await supabase
    .from("lectures")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Video className="w-5 h-5 text-blue-600" />
            <h1 className="text-xl font-bold text-gray-800">강의 관리</h1>
          </div>
          <Link href="/admin">
            <Button variant="outline" size="sm">뒤로</Button>
          </Link>
        </div>
      </header>
      <LectureManager initialLectures={lectures || []} />
    </div>
  );
}
