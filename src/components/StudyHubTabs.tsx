import Link from "next/link";
import { Bell, FolderOpen, PlayCircle } from "lucide-react";

export function StudyHubTabs({
  active,
  classParam,
}: {
  active: "notice" | "lecture" | "resources";
  classParam?: string;
}) {
  const qs = classParam ? `?class=${encodeURIComponent(classParam)}` : "";
  const tabs = [
    { key: "notice" as const, href: `/notice${qs}`, label: "과제 · 공지", icon: Bell },
    { key: "lecture" as const, href: `/lecture${qs}`, label: "복습 영상", icon: PlayCircle },
    { key: "resources" as const, href: `/resources${qs}`, label: "해설지 · 자료실", icon: FolderOpen },
  ];

  return (
    <div className="inline-flex items-center p-1 rounded-2xl bg-[#F4F4F5] border border-[#E4E4E7] gap-1">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isCurrent = active === tab.key;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-bold transition-all ${
              isCurrent
                ? "bg-white text-[#111113] shadow-sm"
                : "text-[#71717A] hover:text-[#111113]"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
