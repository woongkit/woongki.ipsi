import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. 정적 에셋, 빌드 파일, PWA 매니페스트 및 파비콘 등은 통과
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon-32.png" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/manifest.json" ||
    pathname === "/sw.js" ||
    pathname === "/logo.png" ||
    pathname.endsWith(".ico") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".jpeg") ||
    pathname.endsWith(".svg") ||
    pathname.endsWith(".webp") ||
    pathname.endsWith(".woff") ||
    pathname.endsWith(".woff2")
  ) {
    return NextResponse.next();
  }

  // 2. API 경로는 자체 인증 또는 라우트 핸들러에서 처리하므로 통과
  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // 3. 관리자 로그인 페이지 (/admin/login) 통과
  if (pathname === "/admin/login") {
    return NextResponse.next();
  }

  // 4. 학생 로그인 페이지 (/login), 사용법 (/guide), 무로그인 QR 레벨테스트 (/level-test), 범용 웹 OMR (/omr), 단어 오답 QR (/vocab-check), 비로그인 학부모 리포트 (/r/*) 통과
  if (
    pathname === "/login" ||
    pathname === "/guide" ||
    pathname === "/level-test" ||
    pathname.startsWith("/level-test/") ||
    pathname === "/omr" ||
    pathname.startsWith("/omr/") ||
    pathname === "/vocab-check" ||
    pathname.startsWith("/vocab-check/") ||
    pathname === "/r" ||
    pathname.startsWith("/r/")
  ) {
    return NextResponse.next();
  }

  // 5. 관리자 경로 보호 (/admin/login 제외 모든 /admin/*)
  if (pathname.startsWith("/admin")) {
    const adminAuth = request.cookies.get("admin_auth")?.value;
    const adminRole = request.cookies.get("admin_role")?.value;
    const studentId = request.cookies.get("student_id")?.value;
    if (!adminAuth && studentId !== "__admin__") {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    // 조교 계정은 매출/정산(/admin/finance) 접근 차단
    if (adminRole === "assistant" && pathname.startsWith("/admin/finance")) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  // 6. 사이트 전체 경로 보호 (메인 홈 / 포함 모든 일반 페이지)
  // 관리자 권한이 있거나, student_id 쿠키가 있는 로그인 사용자만 접근 허용
  const adminAuth = request.cookies.get("admin_auth")?.value;
  const studentId = request.cookies.get("student_id")?.value;

  if (adminAuth || (studentId && studentId.trim() !== "")) {
    return NextResponse.next();
  }

  // 비로그인 사용자는 로그인 페이지로 강제 리다이렉트
  const loginUrl = new URL("/login", request.url);
  if (pathname !== "/") {
    loginUrl.searchParams.set("redirect", pathname);
  }
  return NextResponse.redirect(loginUrl);
}

// Next.js 버전 및 설정과의 호환성을 위해 middleware 및 default export 병행
export const middleware = proxy;
export default proxy;

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|manifest\\.json|sw\\.js|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf)$).*)",
  ],
};
