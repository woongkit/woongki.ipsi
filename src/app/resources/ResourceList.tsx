"use client";

import { useState } from "react";
import { FileText, Download, ChevronDown, ChevronUp } from "lucide-react";

type ResourceFile = {
  id: string;
  file_name: string;
  file_url: string;
  file_size: number | null;
};

type Resource = {
  id: string;
  title: string;
  content: string | null;
  is_dorm: boolean;
  created_at: string;
  resource_files: ResourceFile[];
};

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

export function ResourceList({ resources }: { resources: Resource[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {resources.map((r, idx) => {
        const isOpen = openId === r.id;
        const indexStr = String(idx + 1).padStart(2, "0");

        return (
          <div
            key={r.id}
            className="bg-white rounded-[22px] overflow-hidden transition-all border border-[#E5E7EB] shadow-[0_2px_10px_-6px_rgba(17,17,19,0.06)]"
          >
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : r.id)}
              className="w-full flex items-center gap-4 px-5 sm:px-6 py-4.5 text-left hover:bg-[#FAFAFB] transition-colors"
            >
              <span className="font-mono font-black text-[13px] text-[#9CA3AF] w-6 flex-shrink-0 wk-nums">
                {indexStr}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-[15.5px] text-[#111113] tracking-tight truncate">
                  {r.title}
                </p>
                <div className="flex items-center gap-2.5 font-mono text-[11px] text-[#71717A] mt-1 wk-nums">
                  <span>{new Date(r.created_at).toLocaleDateString("ko-KR")}</span>
                  {r.resource_files.length > 0 && (
                    <span className="wk-chip-live px-2 py-0.5 rounded-full font-sans text-[10.5px] font-bold">
                      첨부 {r.resource_files.length}
                    </span>
                  )}
                </div>
              </div>
              {(r.content || r.resource_files.length > 0) &&
                (isOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#52525B] flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#52525B] flex-shrink-0" />
                ))}
            </button>

            {isOpen && (
              <div className="px-5 sm:px-6 pb-6 border-t border-[#F1F2F5] pt-5 space-y-5 bg-[#FAFAFB]">
                {r.content && (
                  <p className="text-[14px] text-[#3F3F46] whitespace-pre-wrap leading-relaxed">
                    {r.content}
                  </p>
                )}

                {r.resource_files.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-mono text-[10.5px] font-bold text-[#71717A] uppercase tracking-wider">
                      ATTACHED FILES / 첨부 파일
                    </p>
                    {r.resource_files.map((f) => (
                      <a
                        key={f.id}
                        href={f.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={f.file_name}
                        className="flex items-center gap-3 bg-white hover:border-[#111113] border border-[#E5E7EB] rounded-2xl px-4 py-3 transition-all group"
                      >
                        <FileText className="w-4 h-4 text-[#71717A] group-hover:text-[#111113] flex-shrink-0 transition-colors" />
                        <span className="flex-1 text-[13px] font-bold text-[#111113] truncate">
                          {f.file_name}
                        </span>
                        {f.file_size && (
                          <span className="text-[11px] text-[#71717A] font-mono wk-nums">
                            {formatSize(f.file_size)}
                          </span>
                        )}
                        <Download className="w-4 h-4 text-[#71717A] group-hover:text-[#111113] transition-colors flex-shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
