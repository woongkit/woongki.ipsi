"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Star } from "lucide-react";
import toast from "react-hot-toast";

interface Props {
  submissionId: string;
  questionId: string;
  initialBookmarked: boolean;
}

export function BookmarkButton({ submissionId, questionId, initialBookmarked }: Props) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const toggle = async () => {
    setLoading(true);
    try {
      if (bookmarked) {
        await supabase
          .from("question_bookmarks")
          .delete()
          .eq("submission_id", submissionId)
          .eq("question_id", questionId);
        setBookmarked(false);
      } else {
        await supabase
          .from("question_bookmarks")
          .insert([{ submission_id: submissionId, question_id: questionId }]);
        setBookmarked(true);
        toast.success("복습 노트에 추가됐습니다!", { duration: 1500 });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={bookmarked ? "체크 해제" : "복습 체크"}
      className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
        bookmarked
          ? "bg-yellow-400 text-gray-900"
          : "bg-gray-100 text-gray-400 hover:bg-yellow-100 hover:text-yellow-500"
      }`}
    >
      <Star className="w-4 h-4" fill={bookmarked ? "white" : "none"} />
    </button>
  );
}
