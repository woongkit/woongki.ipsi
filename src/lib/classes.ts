export interface ClassDefinition {
  id: '심학1' | '교하1' | '심학2' | '심학3';
  label: string;
  school: string;
  grade: 1 | 2 | 3;
  schedule: string;
  clinic: string;
  otYoutubeUrl: string;
  defaultTuition: number;
  badgeColor: string;
}

export const WK_CLASSES: ClassDefinition[] = [
  {
    id: '심학1',
    label: '심학고 1학년',
    school: '심학고',
    grade: 1,
    schedule: '화 · 목 18:00 ~ 20:00',
    clinic: '화 · 목 정규 클리닉 + 미흡자 금·토 오전 보충',
    otYoutubeUrl: 'https://youtu.be/baQTOgQ3rO4',
    defaultTuition: 360000,
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: '교하1',
    label: '교하고 1학년',
    school: '교하고',
    grade: 1,
    schedule: '수 20:00 ~ 22:00 / 토 13:00 ~ 15:00',
    clinic: '수 · 토 정규 클리닉 + 미흡자 금·토 오전 보충',
    otYoutubeUrl: 'https://youtu.be/baQTOgQ3rO4',
    defaultTuition: 360000,
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: '심학2',
    label: '심학고 2학년',
    school: '심학고',
    grade: 2,
    schedule: '월 · 수 18:00 ~ 20:00',
    clinic: '월 · 수 20:00 ~ 22:00 (수업 후) + 미흡자 금·토 보충',
    otYoutubeUrl: 'https://youtu.be/_DtFEqaexFE',
    defaultTuition: 380000,
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: '심학3',
    label: '심학고 3학년',
    school: '심학고',
    grade: 3,
    schedule: '화 20:00 ~ 22:00 / 토 15:00 ~ 17:00',
    clinic: '화 18:00~20:00 · 토 13:00~15:00 (수업 전) + 미흡자 금·토 보충',
    otYoutubeUrl: 'https://youtu.be/TBWq9KuwNQk',
    defaultTuition: 400000,
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

export const WK_CLASS_IDS = WK_CLASSES.map((c) => c.id);

export function normalizeClassName(raw?: string | null, fallback = '심학1'): string {
  const s = (raw || '').replace(/\s+/g, '').toLowerCase();
  if (!s) return fallback;
  if (s.includes('교하') || s.includes('gyoha')) return '교하1';
  if (s.includes('심학3') || s.includes('심학고3') || s.includes('예비고3') || s.includes('고3')) {
    return '심학3';
  }
  if (s.includes('심학2') || s.includes('심학고2') || s.includes('예비고2') || s.includes('고2')) {
    return '심학2';
  }
  if (s.includes('심학1') || s.includes('심학고1') || s.includes('예비고1') || s.includes('고1')) {
    return '심학1';
  }
  if (s.includes('심학') && s.includes('3')) return '심학3';
  if (s.includes('심학') && s.includes('2')) return '심학2';
  if (s.includes('심학')) return '심학1';
  return raw?.trim() || fallback;
}

export function getClassDef(className?: string | null): ClassDefinition {
  const norm = normalizeClassName(className);
  return WK_CLASSES.find((c) => c.id === norm) || WK_CLASSES[0];
}
