import { LessonMaterial, StudentRecord } from '../types';

const MATERIAL_KEY = 'rcr_lesson_material';
const RECORDS_KEY = 'rcr_student_records';
const API_KEY_STORAGE = 'rcr_openai_api_key';

const DEFAULT_MATERIAL: LessonMaterial = {
  title: '꿀벌이 사라지면 어떤 일이 생길까요?',
  content:
    '꿀벌은 꽃의 꿀을 모으면서 꽃가루를 다른 꽃으로 옮겨 주는 아주 중요한 역할을 합니다. 이것을 수분이라고 부릅니다. 우리가 먹는 사과, 딸기, 아몬드 같은 많은 과일과 채소는 꿀벌이 꽃가루를 옮겨 주어야 열매를 맺을 수 있습니다. 만약 꿀벌이 사라지면 식물이 열매를 맺지 못해 먹거리가 줄어들고, 식물을 먹고 사는 동물들도 함께 위험해집니다.',
  keywords: ['꽃가루 옮기기(수분)', '과일과 채소', '생태계 연결'],
  updatedAt: new Date().toISOString(),
};

export function getMaterial(): LessonMaterial {
  const raw = localStorage.getItem(MATERIAL_KEY);
  if (!raw) return DEFAULT_MATERIAL;
  try {
    return JSON.parse(raw);
  } catch {
    return DEFAULT_MATERIAL;
  }
}

export function saveMaterial(material: LessonMaterial) {
  localStorage.setItem(MATERIAL_KEY, JSON.stringify(material));
}

export function getRecords(): StudentRecord[] {
  const raw = localStorage.getItem(RECORDS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function addRecord(record: StudentRecord) {
  const records = getRecords();
  records.unshift(record);
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export function clearRecords() {
  localStorage.removeItem(RECORDS_KEY);
}

export function getApiKey(): string {
  return localStorage.getItem(API_KEY_STORAGE) || '';
}

export function saveApiKey(key: string) {
  localStorage.setItem(API_KEY_STORAGE, key.trim());
}

export function downloadRecordsCSV(records: StudentRecord[]) {
  const headers = [
    '학생번호',
    '1차 말하기 텍스트',
    'AI 피드백 요약',
    '재도전 횟수',
    '최종 말하기 텍스트',
    '최종 메모',
    '제출 시각',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = records.map((r) =>
    [
      r.studentId,
      r.firstSpeech,
      r.feedbackSummary,
      r.retryCount,
      r.latestSpeech,
      r.finalMemo,
      new Date(r.createdAt).toLocaleString('ko-KR'),
    ]
      .map(escapeCsv)
      .join(',')
  );

  // UTF-8 BOM 추가 (엑셀 한글 깨짐 방지)
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `재진술_연구데이터_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
