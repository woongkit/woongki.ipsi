# WK ENGLISH · 입시는이쌤 김웅기T 영어 학습 플랫폼

기존 `함현된다(hhdd)` 프로덕션 플랫폼을 **입시는이쌤 고등부(심학1 · 교하1 · 심학2 · 심학3)** 운영에 맞춰 전면 개편한 Next.js 16 + Supabase 통합 학습·관리 플랫폼입니다.

## 주요 기능

### 1. 매일 수업 & 학생 관리
- **출결 관리 (`/admin/attendance`)**: 출석·지각·결석·조퇴 1클릭 버튼 + 당월 누적 출석 회차 자동 집계
- **단어·과제·클리닉 · 재시험 · 학부모 피드백 (`/admin/clinic`)**:
  - 100점 만점 단어 점수 입력 → 90점 미만 자동 재시험 대기열 연동
  - 과제 드롭다운 + 클리닉 A/B/C 등급
  - 단어 재시험 완료/미완료 체크 + 90점 미만 완료 시 사유 입력
  - 출결·단어·과제·클리닉·재시험 데이터 기반 **학부모 주간 피드백 자동 동기화 & 카톡 1클릭 복사**
- **신규 등록 & 6단계 온보딩 (`/admin/onboarding`)**:
  - 아카2000 엑셀(`.xlsx`/`.csv`) · 아카 웹 `Cmd+C` 표 · 매니저 카톡 3초 복붙 일괄 등록
  - 맥 연락처 → 아이클라우드 → 아이폰 자동 동기화용 `.vcf` 1클릭 생성
  - Step 4 안내문자(유튜브 OT 링크 포함) · Step 5 초기 상담 · Step 6 첫 수업 학부모 전화 보드
- **학생 관리 (`/admin/students`)**: 4개 반(심학1·교하1·심학2·심학3) 필터, 학생/학부모 연락처·수강료·메모 관리

### 2. 시험 · QR OMR · AI 오답 아카이브
- **시험 등록 및 PDF AI 파싱 (`/admin/exams`)**: 시험지 PDF 업로드 → 자동 문항 분석 → QR OMR 자동 채점
- **자동 오답노트 PDF 생성 (`/admin/wrongnote`)** & **단어 오답 관리 (`/admin/vocab`)**
- **실시간 클리닉 피드백 생성기 (`/admin/clinic-feedback`)** & **시험 성적 분석 (`/admin/results`)**

### 3. 수업 콘텐츠 & 비율제 정산
- **반별 자료실 (`/admin/resources`, `/resources`)**: 전체 / 심학1 / 교하1 / 심학2 / 심학3 대상별 배포
- **영상 강의(`/admin/lecture`) · 숙제(`/admin/homework`) · 공지(`/admin/notice`)**
- **비율제 매출·정산 시뮬레이터 (`/admin/finance`)**: 원생 수 × 수강료 × 정산 비율 × 3.3% 세후 실수령액

---

## 새 Supabase + Vercel 3단계 오픈 가이드

> **주의**: 기존 `woongkit/hhdd` 레포지토리와 Supabase 프로젝트는 그대로 보존됩니다. 반드시 **새 Supabase 프로젝트**와 **새 GitHub 레포지토리**(예: `woongkit/wk-english`)에 연결하세요.

### 1단계. Supabase 스키마 원클릭 생성
1. [Supabase](https://supabase.com)에서 새 프로젝트 생성 (리전: Seoul `ap-northeast-2` 권장)
2. 좌측 **SQL Editor** → `supabase/wk_english_full_schema.sql` 전체 복사·붙여넣기 후 **Run**

### 2단계. 환경 변수 설정
`.env.example`을 복사해 `.env.local`(로컬) 또는 Vercel Project Settings → Environment Variables에 입력합니다.
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_PASSWORD` (미설정 시 기본값: `wkenglish1234`)
- `GEMINI_API_KEY` (시험지/단어 PDF AI 파싱용)

### 3단계. 로컬 실행 또는 Vercel 배포
```bash
npm install
npm run dev
```
새 GitHub 레포에 푸시할 때는 기존 `origin`을 변경한 뒤 푸시하세요:
```bash
git remote set-url origin https://github.com/woongkit/wk-english.git
git push -u origin main
```
