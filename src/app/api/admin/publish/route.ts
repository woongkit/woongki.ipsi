import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { formatKoreanShortDate } from "@/lib/wk-ops";

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

function isAdmin(req: NextRequest) {
  return (
    req.cookies.get("admin_auth")?.value === "1" ||
    req.cookies.get("student_id")?.value === "__admin__"
  );
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = adminClient();
  const formData = await req.formData();

  const targetClassRaw = (formData.get("target_class") as string)?.trim() || "all";
  const targetClass = targetClassRaw === "전체" ? "all" : targetClassRaw;
  const lessonDate = (formData.get("lesson_date") as string)?.trim() || "";
  const title = (formData.get("title") as string)?.trim() || "";
  const homeworkContent = (formData.get("homework_content") as string)?.trim() || "";
  const followupSummary = (formData.get("followup_summary") as string)?.trim() || "";
  const omrLabel = (formData.get("omr_label") as string)?.trim() || "";
  const omrUrl = (formData.get("omr_url") as string)?.trim() || "";
  const youtubeUrl = (formData.get("youtube_url") as string)?.trim() || "";
  const youtubeTitleRaw = (formData.get("youtube_title") as string)?.trim() || "";
  const resourceTitleRaw = (formData.get("resource_title") as string)?.trim() || "";
  const isPinned = (formData.get("is_pinned") as string) !== "false";
  const origin = (formData.get("origin") as string)?.trim() || "https://woongki-ipsi.vercel.app";
  const files = formData.getAll("files") as File[];

  if (!title) {
    return NextResponse.json({ error: "공지 제목을 입력해 주세요." }, { status: 400 });
  }
  if (!homeworkContent && !youtubeUrl && files.length === 0 && !omrUrl) {
    return NextResponse.json(
      { error: "과제 내용, 영상 링크, 또는 첨부 파일 중 하나 이상 입력해 주세요." },
      { status: 400 }
    );
  }

  const shortDate = lessonDate ? formatKoreanShortDate(lessonDate) : "";
  const classPrefix = targetClass !== "all" ? `[${targetClass}] ` : "";

  // 1. Optional Resources + PDF file uploads
  let createdResource: Record<string, unknown> | null = null;
  const uploadedFiles: Array<{ file_name: string; file_url: string }> = [];
  const validFiles = files.filter((f) => f && typeof f.name === "string" && f.size > 0);

  if (validFiles.length > 0) {
    const resTitle =
      resourceTitleRaw ||
      `${classPrefix}${shortDate ? `${shortDate} ` : ""}해설지 · 수업 자료`;
    const { data: resRow, error: resErr } = await db
      .from("resources")
      .insert({
        title: resTitle,
        content: homeworkContent || `${resTitle} 첨부 파일입니다.`,
        target_class: targetClass,
        is_dorm: false,
      })
      .select()
      .single();

    if (resErr) {
      return NextResponse.json(
        { error: `자료실 등록 실패: ${resErr.message}` },
        { status: 500 }
      );
    }

    const fileRecords = [];
    for (const file of validFiles) {
      const ext = file.name.includes(".") ? file.name.split(".").pop() : "";
      const safeExt = (ext || "pdf").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      const fileKey = `${Date.now()}_${crypto.randomUUID()}.${safeExt}`;
      const filePath = `${resRow.id}/${fileKey}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await db.storage
        .from("resources")
        .upload(filePath, buffer, {
          contentType: file.type || "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        console.error("[Publish Upload] Storage error:", uploadError);
        continue;
      }

      const {
        data: { publicUrl },
      } = db.storage.from("resources").getPublicUrl(filePath);

      uploadedFiles.push({ file_name: file.name, file_url: publicUrl });
      fileRecords.push({
        resource_id: resRow.id,
        file_name: file.name,
        file_path: filePath,
        file_url: publicUrl,
        file_size: file.size,
        file_type: file.type || "application/pdf",
      });
    }

    if (fileRecords.length > 0) {
      await db.from("resource_files").insert(fileRecords);
    }
    createdResource = resRow;
  }

  // 2. Optional Review Video Lecture
  let createdLecture: Record<string, unknown> | null = null;
  if (youtubeUrl) {
    const lecTitle =
      youtubeTitleRaw ||
      `${classPrefix}${shortDate ? `${shortDate} ` : ""}수업 복습 영상`;
    const { data: lecRow, error: lecErr } = await db
      .from("lectures")
      .insert({
        title: lecTitle,
        video_url: youtubeUrl,
        description: `${shortDate ? `${shortDate} ` : ""}${targetClass !== "all" ? `${targetClass} ` : ""}수업 복습 · 결석 보강 영상입니다.`,
        assignment: homeworkContent || null,
        target_class: targetClass,
      })
      .select()
      .single();

    if (lecErr) {
      return NextResponse.json(
        { error: `복습 영상 등록 실패: ${lecErr.message}` },
        { status: 500 }
      );
    }
    createdLecture = lecRow;
  }

  // 3. Compose Unified Notice Content
  const sections: string[] = [];
  if (homeworkContent) {
    sections.push(homeworkContent);
  }
  if (followupSummary) {
    sections.push(followupSummary);
  }
  if (omrUrl) {
    sections.push(
      `[실시간 OMR / 온라인 제출]\n${omrLabel ? `• ${omrLabel}\n` : ""}${omrUrl}`
    );
  }
  if (youtubeUrl) {
    sections.push(`[수업 복습 영상 (결석·복습용)]\n${youtubeUrl}`);
  }
  if (uploadedFiles.length > 0) {
    const lines = uploadedFiles.map((f) => `• ${f.file_name}\n  ${f.file_url}`);
    sections.push(`[해설지 · 첨부 자료 다운로드]\n${lines.join("\n")}`);
  }

  const finalNoticeContent = sections.join("\n\n");

  const { data: noticeRow, error: noticeErr } = await db
    .from("notices")
    .insert({
      title,
      content: finalNoticeContent,
      target_class: targetClass === "all" ? null : targetClass,
      is_pinned: isPinned,
    })
    .select()
    .single();

  if (noticeErr) {
    return NextResponse.json(
      { error: `공지사항 등록 실패: ${noticeErr.message}` },
      { status: 500 }
    );
  }

  // 4. Build ready-to-paste KakaoTalk message
  const noticeUrl = `${origin}/notice/${noticeRow.id}`;
  const kakaoLines: string[] = [
    `[김웅기 영어] ${title}`,
    "",
  ];
  if (homeworkContent) {
    kakaoLines.push(homeworkContent, "");
  }
  if (followupSummary) {
    kakaoLines.push(followupSummary, "");
  }
  if (omrUrl) {
    kakaoLines.push(`▶ ${omrLabel || "실시간 OMR 제출"}: ${omrUrl}`);
  }
  if (youtubeUrl) {
    kakaoLines.push(`▶ 수업 복습 영상: ${youtubeUrl}`);
  }
  if (uploadedFiles.length > 0) {
    kakaoLines.push(`▶ 해설지·자료실 (${uploadedFiles.length}개 파일): ${origin}/resources${targetClass !== "all" ? `?class=${encodeURIComponent(targetClass)}` : ""}`);
  }
  kakaoLines.push(`▶ 상세 공지 보기: ${noticeUrl}`);

  return NextResponse.json({
    notice: noticeRow,
    lecture: createdLecture,
    resource: createdResource,
    uploadedFiles,
    noticeUrl,
    kakaoText: kakaoLines.join("\n"),
  });
}
