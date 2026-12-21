import type { Metadata } from "next";
import { OMR_EXAM_SETS } from "@/lib/omr-sets";
import { OmrClient, type PublicOmrExamSet } from "./OmrClient";

export const metadata: Metadata = {
  title: "WOONGKEY ENGLISH · 실시간 웹 OMR 제출",
  description: "로그인 없이 이름·반 선택 후 OMR 답안을 즉시 제출하고 채점 결과를 확인합니다.",
};

export const dynamic = "force-dynamic";

export default async function OmrPage({
  searchParams,
}: {
  searchParams: Promise<{ exam?: string; day?: string; class?: string }>;
}) {
  const params = await searchParams;

  // 정답(answer)·해설(rationale)은 클라이언트 번들에 노출하지 않고 서버에서 채점
  const publicSets: PublicOmrExamSet[] = OMR_EXAM_SETS.map((set) => ({
    key: set.key,
    shortTitle: set.shortTitle,
    title: set.title,
    subtitle: set.subtitle,
    targetClasses: set.targetClasses,
    defaultClass: set.defaultClass,
    supportsDayFilter: set.supportsDayFilter,
    dayOptions: set.dayOptions,
    questions: set.questions.map((q) => ({
      num: q.num,
      points: q.points,
      type: q.type,
      source: q.source,
      unit: q.unit,
      day: q.day,
      section: q.section,
    })),
  }));

  return (
    <OmrClient
      examSets={publicSets}
      initialExamKey={params.exam}
      initialDay={params.day}
      initialClass={params.class}
    />
  );
}
