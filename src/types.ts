export interface LessonMaterial {
  title: string;
  content: string;
  keywords: string[];
  updatedAt: string;
}

export interface FeedbackResult {
  stars: 1 | 2 | 3;
  trafficLight: 'green' | 'yellow' | 'red';
  summary: string;
  missingPoints: string;
  similarityWarning: boolean;
  similarityMessage: string;
}

export interface StudentRecord {
  id: string;
  studentId: string;
  firstSpeech: string;
  latestSpeech: string;
  feedbackSummary: string;
  retryCount: number;
  finalMemo: string;
  createdAt: string;
}
