"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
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
      className="w-7 h-7 rounded-full flex items-center justify-center transition-all disabled:opacity-50"
      style={bookmarked ? {
        background: "linear-gradient(135deg, #f59e0b, #ec4899)",
      } : {
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(255,255,255,0.1)",
      }}
    >
      <Star
        className="w-3.5 h-3.5"
        fill={bookmarked ? "white" : "none"}
        stroke={bookmarked ? "white" : "rgba(255,255,255,0.3)"}
      />
    </button>
  );
}
