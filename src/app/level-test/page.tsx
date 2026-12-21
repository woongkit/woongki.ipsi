import type { Metadata } from "next";
import { LevelTestClient } from "./LevelTestClient";

export const metadata: Metadata = {
  title: "WOONGKEY ENGLISH · 레벨테스트 답안 제출",
  description: "WOONGKEY ENGLISH 고등 영어 4영역 진단 평가 PART 1 객관식 답안 제출",
};

export default function LevelTestPage() {
  return <LevelTestClient />;
}
