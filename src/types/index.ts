export type QuestionType = 'multiple_choice' | 'short_answer' | 'vocabulary'

export interface Exam {
  id: string
  title: string
  description: string | null
  exam_date: string
  target_class?: string | null
  is_active: boolean
  is_published: boolean
  created_at: string
}

export interface Question {
  id: string
  exam_id: string
  question_number: number
  question_text: string
  question_type: QuestionType
  option_1: string | null
  option_2: string | null
  option_3: string | null
  option_4: string | null
  option_5: string | null
  correct_answer: string
  explanation: string | null
  points: number
  extra_answers?: string[]
  is_voided?: boolean
  created_at: string
  vocabulary_items?: VocabularyItem[]
}

export interface VocabularyItem {
  id: string
  exam_id: string
  question_id: string
  word: string
  meaning: string
  created_at: string
}

export interface StudentOnboarding {
  isNewStudent?: boolean
  noticeSent?: boolean
  initialConsultDate?: string
  initialConsultDone?: boolean
  initialConsultMemo?: string
  firstClassParentCallDone?: boolean
  contactExported?: boolean
}

export interface Student {
  id: string
  name: string
  student_code: string
  class_name: string | null
  student_phone?: string | null
  parent_email: string | null
  parent_phone: string | null
  tuition?: number | null
  memo?: string | null
  onboarding?: StudentOnboarding | null
  created_at: string
}

export interface Submission {
  id: string
  exam_id: string
  student_id: string
  student_name: string
  score: number
  total_points: number
  percentage: number
  essay_score: number
  rank: number | null
  submitted_at: string
  students?: Student
  exams?: Exam
}

export interface SubmissionAnswer {
  id: string
  submission_id: string
  question_id: string
  student_answer: string | null
  is_correct: boolean
  created_at: string
  questions?: Question
}
