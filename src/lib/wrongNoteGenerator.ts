import JSZip from "jszip";

export type WrongItem = {
  examTitle: string;
  examType?: string;
  questionNumber: number | null;
  questionText: string;
  questionType?: string;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  option4?: string | null;
  option5?: string | null;
  correctAnswer: string;
  studentAnswer: string;
  explanation?: string | null;
  points?: number;
};

export type StudentWrongNoteData = {
  studentId: string;
  studentName: string;
  className?: string | null;
  items: WrongItem[];
};

const CIRCLE_NUMS = ["①", "②", "③", "④", "⑤"];

/**
 * 학생 1명의 오답 노트 HTML 내부 내용 (문제 영역 + 정답/해설 영역)
 */
function renderStudentContent(
  studentName: string,
  className: string | null | undefined,
  rawItems: WrongItem[],
  today: string
): string {
  const classLabel = className ? `[${className}] ` : "";

  // 객관식 문항만 출력
  const items = rawItems.filter(
    (item) => !item.questionType || item.questionType === "multiple_choice"
  );

  if (items.length === 0) {
    return `
      <div class="header">
        <h1>${classLabel}${studentName} 학생 맞춤 오답 노트</h1>
        <p>생성일: ${today} · 객관식 오답 없음</p>
      </div>
      <div class="empty-block">
        <p>🎉 축하합니다! 객관식 틀린 문제가 없습니다. (100점 만점)</p>
      </div>
    `;
  }

  const questionBlocks = items
    .map((item, idx) => {
      const options = [item.option1, item.option2, item.option3, item.option4, item.option5].filter(
        Boolean
      );
      const optionHTML =
        options.length > 0
          ? `<div class="options">${options
              .map((o, i) => `<span>${CIRCLE_NUMS[i]} ${o}</span>`)
              .join("")}</div>`
          : "";

      const pointLabel = item.points ? ` <span class="q-points">[${item.points}점]</span>` : "";

      return `
        <div class="question-block">
          <div class="question-header">
            <span class="q-num">${idx + 1}번</span>
            <span class="q-orig">(원래 번호: ${item.questionNumber != null ? item.questionNumber + "번" : "?"})${pointLabel}</span>
            <span class="q-exam">[${item.examTitle}]</span>
          </div>
          <div class="question-text">${item.questionText}</div>
          ${optionHTML}
        </div>
      `;
    })
    .join("");

  const answerBlocks = items
    .map((item, idx) => {
      const pointLabel = item.points ? ` (${item.points}점)` : "";
      return `
        <div class="answer-block">
          <div class="answer-header">
            <span class="q-num">${idx + 1}번</span>
            <span class="q-orig">(원래 번호: ${item.questionNumber != null ? item.questionNumber + "번" : "?"})${pointLabel}</span>
            <span class="q-exam">[${item.examTitle}]</span>
          </div>
          <div class="answer-row">
            <span class="correct">정답: ${item.correctAnswer || "(미지정)"}</span>
            <span class="student-ans">내 답: ${item.studentAnswer || "(미작성)"}</span>
          </div>
          ${item.explanation ? `<div class="explanation">해설: ${item.explanation}</div>` : ""}
        </div>
      `;
    })
    .join("");

  return `
    <div class="header">
      <div class="logo-sub">WOONGKEY ENGLISH · 입시는이쌤 김웅기T 영어 학습 플랫폼</div>
      <h1>${classLabel}${studentName} 학생 맞춤 오답 노트</h1>
      <p>생성일: ${today} · 총 ${items.length}문제 오답</p>
    </div>
    <div class="questions-section">
      ${questionBlocks}
    </div>
    <div class="answer-section">
      <div class="answer-section-title">${classLabel}${studentName} 학생 - 정답 및 해설</div>
      ${answerBlocks}
    </div>
  `;
}

/**
 * 인쇄 및 화면 공통 CSS 스타일
 */
const COMMON_PRINT_CSS = `
  @page {
    size: A4 portrait;
    margin: 15mm;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif;
    font-size: 13px;
    color: #111827;
    line-height: 1.6;
    background-color: #f3f4f6;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .screen-container {
    max-width: 800px;
    margin: 20px auto;
  }
  .student-sheet {
    background: #ffffff;
    padding: 24px 28px;
    margin-bottom: 24px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    border-radius: 8px;
  }
  .header {
    text-align: center;
    margin-bottom: 24px;
    border-bottom: 2px solid #1e293b;
    padding-bottom: 12px;
  }
  .logo-sub {
    font-size: 11px;
    font-weight: 700;
    color: #6366f1;
    letter-spacing: 0.05em;
    margin-bottom: 4px;
    text-transform: uppercase;
  }
  .header h1 {
    font-size: 20px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.02em;
  }
  .header p {
    font-size: 12px;
    color: #64748b;
    margin-top: 4px;
    font-weight: 500;
  }
  .question-block {
    margin-bottom: 18px;
    padding: 14px 16px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background-color: #fafbfc;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .question-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    flex-wrap: wrap;
  }
  .q-num {
    font-weight: 800;
    font-size: 14px;
    color: #2563eb;
  }
  .q-orig {
    font-size: 11px;
    color: #64748b;
    font-weight: 600;
  }
  .q-points {
    color: #d97706;
    font-weight: 700;
  }
  .q-exam {
    font-size: 11px;
    color: #475569;
    background: #e2e8f0;
    padding: 2px 8px;
    border-radius: 12px;
    font-weight: 600;
  }
  .question-text {
    margin-bottom: 10px;
    font-size: 13px;
    color: #1e293b;
    white-space: pre-wrap;
    line-height: 1.65;
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed #cbd5e1;
    font-size: 12px;
    color: #334155;
  }
  .answer-section {
    page-break-before: always;
    break-before: page;
    margin-top: 30px;
    padding-top: 10px;
  }
  .answer-section-title {
    font-size: 16px;
    font-weight: 800;
    text-align: center;
    margin-bottom: 18px;
    padding-bottom: 8px;
    border-bottom: 2px solid #0f172a;
    color: #0f172a;
  }
  .answer-block {
    margin-bottom: 14px;
    padding: 12px 16px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background-color: #ffffff;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .answer-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }
  .answer-row {
    display: flex;
    gap: 20px;
    margin-bottom: 6px;
    font-size: 13px;
  }
  .correct {
    color: #15803d;
    font-weight: 800;
  }
  .student-ans {
    color: #b91c1c;
    font-weight: 800;
  }
  .explanation {
    font-size: 12px;
    color: #475569;
    background: #f8fafc;
    padding: 8px 12px;
    border-radius: 6px;
    border-left: 3px solid #94a3b8;
    white-space: pre-wrap;
    line-height: 1.6;
    margin-top: 4px;
  }
  .empty-block {
    text-align: center;
    padding: 40px 20px;
    color: #15803d;
    font-weight: 700;
    font-size: 15px;
    border: 2px dashed #bbf7d0;
    border-radius: 8px;
    background: #f0fdf4;
  }

  /* 화면 상단 고정 바 (인쇄 시 숨김) */
  .no-print {
    position: sticky;
    top: 0;
    z-index: 9999;
    background: #1e293b;
    color: #ffffff;
    padding: 12px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  }
  .toolbar-info {
    font-size: 14px;
    font-weight: 700;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .toolbar-actions {
    display: flex;
    gap: 10px;
  }
  .btn-print {
    background: #2563eb;
    color: #ffffff;
    border: none;
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }
  .btn-print:hover {
    background: #1d4ed8;
  }
  .btn-close {
    background: #475569;
    color: #ffffff;
    border: none;
    padding: 8px 14px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-close:hover {
    background: #334155;
  }

  @media print {
    body {
      background-color: #ffffff !important;
      font-size: 12px !important;
    }
    .screen-container {
      max-width: 100% !important;
      margin: 0 !important;
    }
    .student-sheet {
      box-shadow: none !important;
      border-radius: 0 !important;
      padding: 0 !important;
      margin: 0 !important;
      page-break-before: always;
      break-before: page;
    }
    .student-sheet:first-child {
      page-break-before: avoid !important;
      break-before: avoid !important;
    }
    .no-print {
      display: none !important;
    }
  }
`;

/**
 * 단일 학생 오답노트 HTML 생성
 */
export function buildSingleStudentPrintHTML(
  studentName: string,
  items: WrongItem[],
  className?: string | null,
  options: { autoPrint?: boolean } = {}
): string {
  const today = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const content = renderStudentContent(studentName, className, items, today);

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${studentName} 학생 맞춤 오답 노트</title>
  <style>${COMMON_PRINT_CSS}</style>
</head>
<body>
  <div class="no-print">
    <div class="toolbar-info">
      <span>📄 ${studentName} 학생 오답 노트 (${items.length}문제)</span>
    </div>
    <div class="toolbar-actions">
      <button onclick="window.print()" class="btn-print">🖨️ 인쇄 / PDF 저장</button>
      <button onclick="window.close()" class="btn-close">창 닫기</button>
    </div>
  </div>
  <div class="screen-container">
    <div class="student-sheet">
      ${content}
    </div>
  </div>
  ${options.autoPrint ? "<script>window.onload = function() { window.print(); };</script>" : ""}
</body>
</html>`;
}

/**
 * 복수 학생의 오답노트 통합 HTML 생성 (학생별로 페이지 분리)
 */
export function buildCombinedStudentsPrintHTML(
  studentsData: StudentWrongNoteData[],
  title: string = "전체 학생 맞춤 오답 노트",
  options: { autoPrint?: boolean } = {}
): string {
  const today = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const validStudents = studentsData
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (item) => !item.questionType || item.questionType === "multiple_choice"
      ),
    }))
    .filter((s) => s.items.length > 0);
  const totalWrongs = validStudents.reduce((sum, s) => sum + s.items.length, 0);

  const sheetsHTML = validStudents
    .map((s) => {
      const inner = renderStudentContent(s.studentName, s.className, s.items, today);
      return `<div class="student-sheet">${inner}</div>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} (객관식)</title>
  <style>${COMMON_PRINT_CSS}</style>
</head>
<body>
  <div class="no-print">
    <div class="toolbar-info">
      <span>📚 ${title} (객관식)</span>
      <span style="font-size: 12px; color: #94a3b8; margin-left: 6px;">(총 ${validStudents.length}명 · ${totalWrongs}문제)</span>
    </div>
    <div class="toolbar-actions">
      <button onclick="window.print()" class="btn-print">🖨️ 전체 일괄 인쇄 / PDF 저장</button>
      <button onclick="window.close()" class="btn-close">창 닫기</button>
    </div>
  </div>
  <div class="screen-container">
    ${sheetsHTML}
  </div>
  ${options.autoPrint ? "<script>window.onload = function() { window.print(); };</script>" : ""}
</body>
</html>`;
}

/**
 * 단일 학생 텍스트 오답 노트 생성 (카카오톡/문자 전송용)
 */
export function buildSingleStudentText(
  studentName: string,
  rawItems: WrongItem[],
  className?: string | null
): string {
  const today = new Date().toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const classLabel = className ? `[${className}] ` : "";

  // 객관식 문항만 필터링
  const items = rawItems.filter(
    (item) => !item.questionType || item.questionType === "multiple_choice"
  );

  if (items.length === 0) {
    return `${classLabel}${studentName} 오답 노트 (${today})\n객관식 오답 없음 (100점 만점 💯)`;
  }

  const lines: string[] = [
    `[WOONGKEY ENGLISH] ${classLabel}${studentName} 학생 맞춤 오답 노트 (객관식)`,
    `생성일: ${today} · 총 ${items.length}문제 오답`,
    "",
    "====================================",
    " 1. 문제 재풀이 영역",
    "====================================",
    "",
  ];

  items.forEach((item, idx) => {
    const options = [item.option1, item.option2, item.option3, item.option4, item.option5].filter(
      Boolean
    );
    const pointStr = item.points ? ` [${item.points}점]` : "";
    lines.push(`[${item.examTitle}]`);
    lines.push(
      `Q${idx + 1}번 (원래 시험: ${item.questionNumber != null ? item.questionNumber + "번" : "?"})${pointStr}`
    );
    lines.push(item.questionText);
    if (options.length > 0) {
      lines.push(options.map((o, i) => `${CIRCLE_NUMS[i]} ${o}`).join("  "));
    }
    lines.push("");
    lines.push("------------------------------------");
    lines.push("");
  });

  lines.push("");
  lines.push("====================================");
  lines.push(" 2. 정답 및 해설");
  lines.push("====================================");
  lines.push("");

  items.forEach((item, idx) => {
    const pointStr = item.points ? ` (${item.points}점)` : "";
    lines.push(
      `Q${idx + 1}번 (원래 시험: ${item.questionNumber != null ? item.questionNumber + "번" : "?"})${pointStr}`
    );
    lines.push(`정답: ${item.correctAnswer || "(미지정)"}  /  내 답: ${item.studentAnswer || "(미작성)"}`);
    if (item.explanation) {
      lines.push(`해설: ${item.explanation}`);
    }
    lines.push("");
  });

  return lines.join("\n");
}

/**
 * 전체 학생의 오답노트를 ZIP 파일로 압축하여 다운로드
 */
export async function downloadWrongNotesZip(
  studentsData: StudentWrongNoteData[],
  zipFileName: string,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const studentsWithWrongs = studentsData
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (item) => !item.questionType || item.questionType === "multiple_choice"
      ),
    }))
    .filter((s) => s.items.length > 0);

  if (studentsWithWrongs.length === 0) {
    throw new Error("객관식 오답이 있는 학생이 없습니다.");
  }

  // 1. 전체 통합 인쇄용 HTML 파일 (모든 학생이 학생별 페이지 구분으로 포함됨)
  const combinedHTML = buildCombinedStudentsPrintHTML(
    studentsWithWrongs,
    `${zipFileName.replace(".zip", "")} - 전체 학생 통합 오답노트`,
    { autoPrint: false }
  );
  zip.file("00_전체학생_통합_오답노트.html", combinedHTML);

  // 2. 학생별 개별 HTML 및 TXT 파일 추가
  for (let i = 0; i < studentsWithWrongs.length; i++) {
    const s = studentsWithWrongs[i];
    onProgress?.(i + 1, studentsWithWrongs.length);

    const safeName = s.studentName.replace(/[/\\?%*:|"<>]/g, "_");
    const classPrefix = s.className ? `[${s.className.replace(/[/\\?%*:|"<>]/g, "_")}]_` : "";
    const fileBase = `${classPrefix}${safeName}_오답노트`;

    const singleHTML = buildSingleStudentPrintHTML(s.studentName, s.items, s.className, {
      autoPrint: false,
    });
    const singleText = buildSingleStudentText(s.studentName, s.items, s.className);

    zip.file(`${fileBase}.html`, singleHTML);
    zip.file(`${fileBase}.txt`, singleText);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = zipFileName.endsWith(".zip") ? zipFileName : `${zipFileName}.zip`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * 복수 학생의 오답노트를 새 창에 띄우고 즉시 인쇄 다이얼로그 호출
 */
export function openCombinedPrintWindow(
  studentsData: StudentWrongNoteData[],
  title?: string
) {
  const studentsWithWrongs = studentsData
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (item) => !item.questionType || item.questionType === "multiple_choice"
      ),
    }))
    .filter((s) => s.items.length > 0);
  if (studentsWithWrongs.length === 0) {
    alert("객관식 오답이 있는 학생이 없습니다.");
    return;
  }
  const html = buildCombinedStudentsPrintHTML(studentsWithWrongs, title, { autoPrint: true });
  const win = window.open("", "_blank");
  if (!win) {
    alert("브라우저의 팝업 차단을 해제해주세요.");
    return;
  }
  win.document.write(html);
  win.document.close();
}
