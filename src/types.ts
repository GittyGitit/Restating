export type ScreenMode =
  | 'home'
  | 'teacher'
  | 'student-read'
  | 'student-speak'
  | 'student-feedback';

export interface LessonData {
  id: string;
  title: string;
  sourceText: string;
  keywords: string[];
  updatedAt: string;
}

export interface StudentRecord {
  id: string;
  studentName: string;
  lessonTitle: string;
  spokenText: string;
  matchedKeywords: string[];
  missedKeywords: string[];
  feedbackSummary: string;
  detailedFeedback: string;
  scoreLevel: 'excellent' | 'good' | 'try-again';
  createdAt: string;
}
