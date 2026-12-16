# 함현된다 (hhdd) 프로젝트

함현고 학생 시험 성적 관리 웹앱 (hhdd.vercel.app)

## 주요 기능
- QR 코드로 답안 제출
- 즉시 채점 및 실시간 랭킹
- 학부모 알림
- 자동 오답노트 생성
- 학생은 코드(code)로 로그인

## 기술 스택
- Next.js (App Router)
- Supabase (DB + Auth)
- Vercel 배포
- GitHub 저장소 관리

## 참고 사항
- Supabase 무료 플랜은 7일 미사용 시 자동 일시정지되므로, 사용량이 적은 시기(방학 등)에 주의 필요
- RLS(Row Level Security) 정책이 일부 테이블에 비활성화되어 있어 보안 개선 여지 있음 (resources, resource_files 등)
