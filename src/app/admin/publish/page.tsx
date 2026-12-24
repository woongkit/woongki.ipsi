"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Link2,
  Paperclip,
  PlayCircle,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import {
  getClassesForDate,
  getLocalTodayIso,
  WK_CLASSES,
} from "@/lib/classes";
import { formatKoreanShortDate } from "@/lib/wk-ops";

interface PublishResult {
  notice: { id: string; title: string };
  lecture: { id: string; title: string } | null;
  resource: { id: string; title: string } | null;
  uploadedFiles: Array<{ file_name: string; file_url: string }>;
  noticeUrl: string;
  kakaoText: string;
}

const OMR_QUICK_PRESETS = [
  { label: "첨부 안 함", path: "" },
  {
    label: "마더텅 고2 미니모고 1회차 OMR",
    path: "/omr?exam=mothertong-g2-01&class=심학2",
  },
  {
    label: "ANTIFREEZE! VOL. 1 OMR",
    path: "/omr?exam=antifreeze-vol1",
  },
  {
    label: "단어 오답 입력 (QR 페이지)",
    path: "/vocab-check",
  },
];

const HOMEWORK_SNIPPETS = [
  {
    label: "+ 워마 단어 범위",
    text: "1. 단어 암기: 워드마스터 수능 2000 DAY __ ~ __ (90점 미만 재시험)",
  },
  {
    label: "+ 어법끝 과제",
    text: "2. 어법끝: p.__ ~ __ 풀이 및 오답 근거 표시",
  },
  {
    label: "+ 독해/자체교재",
    text: "3. 독해 과제: __회차 풀이 + 채점 + 모르는 어휘 정리",
  },
  {
    label: "+ 클리닉 안내",
    text: "※ 과제 미완료 또는 단어 90점 미만 시 지정 보완 클리닉·재시험 진행",
  },
];

function buildDefaultTitle(targetClass: string, dateIso: string): string {
  const short = formatKoreanShortDate(dateIso);
  const prefix = targetClass && targetClass !== "all" ? `[${targetClass}] ` : "";
  return `${prefix}${short} 과제 안내`;
}

export default function AdminUnifiedPublishPage() {
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const todayClasses = useMemo(() => getClassesForDate(todayIso), [todayIso]);

  const [targetClass, setTargetClass] = useState<string>(
    () => todayClasses.classIds[0] || "심학1"
  );
  const [lessonDate, setLessonDate] = useState<string>(todayIso);
  const [title, setTitle] = useState<string>(() =>
    buildDefaultTitle(todayClasses.classIds[0] || "심학1", todayIso)
  );
  const [titleTouched, setTitleTouched] = useState(false);

  const [homeworkContent, setHomeworkContent] = useState("");
  const [omrLabel, setOmrLabel] = useState("");
  const [omrUrl, setOmrUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [youtubeTitle, setYoutubeTitle] = useState("");
  const [isPinned, setIsPinned] = useState(true);
  const [files, setFiles] = useState<File[]>([]);

  const [origin, setOrigin] = useState("https://woongki-ipsi.vercel.app");
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState<PublishResult | null>(null);
  const [kakaoDraft, setKakaoDraft] = useState("");
  const [includeFollowup, setIncludeFollowup] = useState(true);
  const [followupText, setFollowupText] = useState("");
  const [followupCount, setFollowupCount] = useState(0);
  const [loadingFollowup, setLoadingFollowup] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadPending() {
      if (targetClass === "all") {
        setFollowupText("");
        setFollowupCount(0);
        return;
      }
      setLoadingFollowup(true);
      try {
        const res = await fetch(
          `/api/admin/class-pending?class=${encodeURIComponent(targetClass)}&date=${encodeURIComponent(lessonDate)}`,
          { cache: "no-store" }
        );
        if (!mounted || !res.ok) return;
        const data = await res.json();
        setFollowupText(data.formattedText || "");
        setFollowupCount(Number(data.totalCount) || 0);
      } catch {
        // ignore
      } finally {
        if (mounted) setLoadingFollowup(false);
      }
    }
    loadPending();
    return () => {
      mounted = false;
    };
  }, [targetClass, lessonDate]);

  useEffect(() => {
    if (!titleTouched) {
      setTitle(buildDefaultTitle(targetClass, lessonDate));
    }
  }, [targetClass, lessonDate, titleTouched]);

  function appendSnippet(text: string) {
    setHomeworkContent((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
  }

  function handleSelectOmrPreset(preset: { label: string; path: string }) {
    if (!preset.path) {
      setOmrLabel("");
      setOmrUrl("");
      return;
    }
    setOmrLabel(preset.label);
    setOmrUrl(`${origin}${preset.path}`);
  }

  function handleAddFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    setFiles((prev) => [...prev, ...incoming]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeFile(idx: number) {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("공지 제목을 입력해 주세요.");
      return;
    }
    if (!homeworkContent.trim() && !youtubeUrl.trim() && files.length === 0 && !omrUrl.trim()) {
      toast.error("과제 내용, 복습 영상, 또는 PDF 파일 중 하나 이상 입력해 주세요.");
      return;
    }

    setPublishing(true);
    try {
      const fd = new FormData();
      fd.set("target_class", targetClass);
      fd.set("lesson_date", lessonDate);
      fd.set("title", title.trim());
      fd.set("homework_content", homeworkContent.trim());
      if (includeFollowup && followupText.trim()) {
        fd.set("followup_summary", followupText.trim());
      }
      fd.set("omr_label", omrLabel.trim());
      fd.set("omr_url", omrUrl.trim());
      fd.set("youtube_url", youtubeUrl.trim());
      fd.set("youtube_title", youtubeTitle.trim());
      fd.set("is_pinned", isPinned ? "true" : "false");
      fd.set("origin", origin);
      for (const f of files) {
        fd.append("files", f);
      }

      const res = await fetch("/api/admin/publish", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "통합 게시에 실패했습니다.");
        return;
      }

      const pub = json as PublishResult;
      setResult(pub);
      setKakaoDraft(pub.kakaoText);
      toast.success("공지 · 자료 · 영상이 한 번에 게시되었습니다!");
    } catch {
      toast.error("네트워크 오류가 발생했습니다.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleCopyKakao() {
    if (!kakaoDraft.trim()) return;
    try {
      await navigator.clipboard.writeText(kakaoDraft);
      toast.success("카톡방 배포 문구를 복사했습니다!");
    } catch {
      toast.error("복사에 실패했습니다.");
    }
  }

  function handleResetForNext() {
    setResult(null);
    setHomeworkContent("");
    setYoutubeUrl("");
    setYoutubeTitle("");
    setFiles([]);
    setOmrLabel("");
    setOmrUrl("");
    setTitleTouched(false);
  }

  const shortDate = formatKoreanShortDate(lessonDate);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <section className="bg-white border border-[#E4E4E7] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-black text-[#111113] tracking-tight">
            수업 배포 통합 작성기
          </h1>
          <p className="text-[12.5px] text-[#71717A] mt-1">
            과제 공지 + 해설지 PDF 자료실 + 유튜브 복습 영상을 한 화면에서 1번에 게시하고 카톡방 안내문까지 자동 생성합니다.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px] font-bold">
          <Link
            href="/admin/notice"
            className="px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] text-[#3F3F46]"
          >
            기존 공지 수정
          </Link>
          <Link
            href="/admin/resources"
            className="px-3 py-1.5 rounded-xl border border-[#E4E4E7] hover:border-[#111113] text-[#3F3F46]"
          >
            자료실 관리
          </Link>
        </div>
      </section>

      {/* Post-Publish Success + Kakao Copy Card */}
      {result && (
        <section className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-[15px] font-black text-emerald-950">
                  통합 게시 완료!
                </h2>
                <p className="text-[12px] text-emerald-800">
                  공지사항 등록
                  {result.resource ? ` · 자료실 PDF ${result.uploadedFiles.length}개 업로드` : ""}
                  {result.lecture ? " · 복습 영상 등록" : ""} 모두 반영되었습니다.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/notice/${result.notice.id}`}
                target="_blank"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-[12px] font-bold text-emerald-900"
              >
                공지 확인 <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={handleResetForNext}
                className="px-3 py-1.5 rounded-xl bg-[#111113] text-white text-[12px] font-bold cursor-pointer"
              >
                다른 반 계속 작성
              </button>
            </div>
          </div>

          <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-black text-[#111113]">
                카톡방 배포용 안내 문구 (수정 후 복사 가능)
              </span>
              <button
                type="button"
                onClick={handleCopyKakao}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111113] hover:bg-[#27272A] text-white text-[12px] font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                카톡 문구 복사
              </button>
            </div>
            <textarea
              value={kakaoDraft}
              onChange={(e) => setKakaoDraft(e.target.value)}
              rows={8}
              className="w-full p-3 rounded-lg border border-[#E4E4E7] text-[12.5px] leading-relaxed font-medium text-[#111113] bg-[#FAFAFB] focus:bg-white outline-none"
            />
          </div>
        </section>
      )}

      {/* Unified Form */}
      <form onSubmit={handlePublish} className="space-y-5">
        {/* 1. Target Class & Date */}
        <section className="bg-white border border-[#E4E4E7] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[14px] font-black text-[#111113]">
            <Bell className="w-4 h-4" />
            <span>1. 대상 반 · 수업 날짜 · 공지 제목</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {WK_CLASSES.map((c) => {
                const active = targetClass === c.id;
                const isToday = todayClasses.classIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setTargetClass(c.id)}
                    className={`px-3.5 py-2 rounded-xl text-[12.5px] font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#111113] text-white"
                        : "bg-[#F4F4F5] text-[#52525B] hover:text-[#111113]"
                    }`}
                  >
                    {c.id}
                    {isToday ? " · 오늘" : ""}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setTargetClass("all")}
                className={`px-3.5 py-2 rounded-xl text-[12.5px] font-bold transition-colors cursor-pointer ${
                  targetClass === "all"
                    ? "bg-[#111113] text-white"
                    : "bg-[#F4F4F5] text-[#52525B] hover:text-[#111113]"
                }`}
              >
                전 반 공통
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFB] text-[12.5px] font-bold">
              <Calendar className="w-3.5 h-3.5 text-[#71717A]" />
              <input
                type="date"
                value={lessonDate}
                onChange={(e) => setLessonDate(e.target.value)}
                className="bg-transparent outline-none font-bold cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitleTouched(true);
                setTitle(e.target.value);
              }}
              placeholder="예: [심학2] 12/24(목) 과제 안내"
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#D4D4D8] focus:border-[#111113] text-[14px] font-bold outline-none"
            />
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E4E4E7] bg-[#FAFAFB] text-[12.5px] font-bold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="w-4 h-4 accent-[#111113]"
              />
              상단 고정 공지
            </label>
          </div>
        </section>

        {/* 2. Homework Content + OMR Link */}
        <section className="bg-white border border-[#E4E4E7] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14px] font-black text-[#111113]">
              <FileText className="w-4 h-4" />
              <span>2. 과제 및 수업 안내 본문</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {HOMEWORK_SNIPPETS.map((sn) => (
                <button
                  key={sn.label}
                  type="button"
                  onClick={() => appendSnippet(sn.text)}
                  className="px-2.5 py-1 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[11px] font-bold text-[#3F3F46] cursor-pointer"
                >
                  {sn.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={homeworkContent}
            onChange={(e) => setHomeworkContent(e.target.value)}
            rows={6}
            placeholder={`${targetClass !== "all" ? `[${targetClass}] ` : ""}${shortDate} 수업 과제 범위와 다음 수업 준비사항을 적어주세요.`}
            className="w-full p-3.5 rounded-xl border border-[#D4D4D8] focus:border-[#111113] text-[13.5px] leading-relaxed outline-none"
          />

          {/* Auto-detected Retest & Clinic Makeup Student List */}
          {targetClass !== "all" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-[12.5px] font-black text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeFollowup}
                    onChange={(e) => setIncludeFollowup(e.target.checked)}
                    className="w-4 h-4 accent-[#111113]"
                  />
                  <span>
                    공지 · 카톡 안내에 {targetClass} 재시험·클리닉 보완자 명단 자동 포함
                  </span>
                  {loadingFollowup ? (
                    <span className="text-[11px] font-semibold text-amber-700">불러오는 중...</span>
                  ) : followupCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-600 text-white text-[10.5px] font-black">
                      {followupCount}명 감지됨
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-amber-700">
                      (현재 감지된 대상자 없음)
                    </span>
                  )}
                </label>
              </div>
              {includeFollowup && followupText && (
                <textarea
                  value={followupText}
                  onChange={(e) => setFollowupText(e.target.value)}
                  rows={4}
                  className="w-full p-2.5 rounded-lg border border-amber-300 bg-white text-[12.5px] leading-relaxed font-medium text-[#111113] outline-none"
                />
              )}
              <p className="text-[11px] text-amber-800">
                ※ 점수는 비공개로 이름과 보완/재시 일정만 표기됩니다. 공지 게시 후 조교가 추가 입력해도 공지 상세 화면에 실시간 반영됩니다.
              </p>
            </div>
          )}

          {/* Quick OMR link attach */}
          <div className="pt-2 border-t border-[#F1F1F4] space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#52525B]">
              <Link2 className="w-3.5 h-3.5" />
              <span>실시간 OMR / 단어 QR 링크 첨부 (선택)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {OMR_QUICK_PRESETS.map((preset) => {
                const full = preset.path ? `${origin}${preset.path}` : "";
                const active = omrUrl === full;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectOmrPreset(preset)}
                    className={`px-3 py-1.5 rounded-lg text-[11.5px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#111113] text-white border-[#111113]"
                        : "bg-white text-[#52525B] border-[#E4E4E7] hover:border-[#111113]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            {omrUrl && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={omrLabel}
                  onChange={(e) => setOmrLabel(e.target.value)}
                  placeholder="링크 설명"
                  className="px-3 py-2 rounded-lg border border-[#E4E4E7] text-[12.5px] outline-none focus:border-[#111113]"
                />
                <input
                  type="url"
                  value={omrUrl}
                  onChange={(e) => setOmrUrl(e.target.value)}
                  placeholder="https://..."
                  className="px-3 py-2 rounded-lg border border-[#E4E4E7] text-[12.5px] outline-none focus:border-[#111113]"
                />
              </div>
            )}
          </div>
        </section>

        {/* 3. YouTube Review Video + PDF Resources Side by Side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Review Video */}
          <section className="bg-white border border-[#E4E4E7] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[14px] font-black text-[#111113]">
              <PlayCircle className="w-4 h-4" />
              <span>3. 수업 복습 영상 (선택)</span>
            </div>
            <p className="text-[11.5px] text-[#71717A]">
              유튜브 링크를 넣으면 복습영상 메뉴(`/lecture`)와 공지사항에 동시에 게시됩니다.
            </p>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://youtu.be/..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D4D8] focus:border-[#111113] text-[13px] outline-none"
            />
            {youtubeUrl.trim() && (
              <input
                type="text"
                value={youtubeTitle}
                onChange={(e) => setYoutubeTitle(e.target.value)}
                placeholder={`기본 제목: ${targetClass !== "all" ? `[${targetClass}] ` : ""}${shortDate} 수업 복습 영상`}
                className="w-full px-3.5 py-2 rounded-xl border border-[#E4E4E7] text-[12.5px] bg-[#FAFAFB] focus:bg-white outline-none"
              />
            )}
          </section>

          {/* Explanation PDF / Files */}
          <section className="bg-white border border-[#E4E4E7] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-[14px] font-black text-[#111113]">
              <FolderOpen className="w-4 h-4" />
              <span>4. 해설지 · 수업 자료 PDF (선택)</span>
            </div>
            <p className="text-[11.5px] text-[#71717A]">
              첨부하면 해당 반 자료실(`/resources`)에 자동 업로드되고 공지에 다운로드 링크가 붙습니다.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.hwp,.docx"
              onChange={(e) => handleAddFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-[#D4D4D8] hover:border-[#111113] bg-[#FAFAFB] text-[12.5px] font-bold text-[#3F3F46] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>PDF · 자료 파일 선택 (여러 개 가능)</span>
            </button>

            {files.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {files.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F4F4F5] text-[12px]"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-[#52525B] shrink-0" />
                      <span className="font-semibold text-[#111113] truncate">
                        {f.name}
                      </span>
                      <span className="text-[11px] text-[#71717A] shrink-0">
                        ({(f.size / 1024 / 1024).toFixed(1)}MB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="text-[#71717A] hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={publishing}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#111113] hover:bg-[#27272A] text-white text-[14.5px] font-black shadow-md disabled:opacity-50 cursor-pointer transition-all"
          >
            <Send className="w-4 h-4" />
            {publishing
              ? "게시 중..."
              : `공지${files.length > 0 ? ` · 자료(${files.length})` : ""}${youtubeUrl.trim() ? " · 영상" : ""} 한 번에 게시`}
          </button>
        </div>
      </form>
    </div>
  );
}
