import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Mic,
  MicOff,
  Download,
  RefreshCw,
  ArrowLeft,
  Sparkles,
  GraduationCap,
  Users,
  Highlighter,
  Search,
  CheckCircle2,
  AlertCircle,
  FileUp,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { LessonData, ScreenMode, StudentRecord } from './types';
import { extractKeywordsPool, pickKeywords, evaluateRetelling } from './utils/ai';
import { lookupWord } from './utils/dictionary';

const DEFAULT_LESSON: LessonData = {
  id: 'default-1',
  title: '식물의 광합성과 우리의 생활',
  sourceText:
    '식물은 햇빛, 물, 그리고 공기 중의 이산화탄소를 이용해 스스로 양분을 만듭니다. 이 과정을 광합성이라고 부릅니다. 광합성을 통해 식물은 자라는 데 필요한 영양분을 얻을 뿐만 아니라, 우리가 숨 쉬는 데 꼭 필요한 산소를 공기 중으로 내보냅니다. 그래서 숲과 나무가 많은 곳에 가면 공기가 맑고 상쾌하게 느껴집니다.',
  keywords: ['광합성', '햇빛', '산소'],
  updatedAt: new Date().toLocaleDateString('ko-KR'),
};

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('home');

  // 교사 설정 데이터
  const [lesson, setLesson] = useState<LessonData>(() => {
    const saved = localStorage.getItem('rcr_lesson');
    return saved ? JSON.parse(saved) : DEFAULT_LESSON;
  });
  const [records, setRecords] = useState<StudentRecord[]>(() => {
    const saved = localStorage.getItem('rcr_records');
    return saved ? JSON.parse(saved) : [];
  });
  const [apiKey, setApiKey] = useState<string>(() => {
    return localStorage.getItem('rcr_api_key') || '';
  });

  // 교사용 화면 상태
  const [draftTitle, setDraftTitle] = useState(lesson.title);
  const [draftText, setDraftText] = useState(lesson.sourceText);
  const [keywordPool, setKeywordPool] = useState<string[]>(() =>
    extractKeywordsPool(lesson.sourceText)
  );
  const [keywordOffset, setKeywordOffset] = useState(0);
  const [draftKeywords, setDraftKeywords] = useState<string[]>(lesson.keywords);
  const [teacherSavedMsg, setTeacherSavedMsg] = useState('');

  // 학생용 읽기 화면 상태
  const [studentName, setStudentName] = useState('학생 1');
  const [highlightMode, setHighlightMode] = useState(false);
  const [highlightedIndices, setHighlightedIndices] = useState<number[]>([]);
  const [dictOpen, setDictOpen] = useState(false);
  const [dictQuery, setDictQuery] = useState('');
  const [dictResult, setDictResult] = useState<{ found: boolean; meaning: string } | null>(null);

  // 학생용 말하기(녹음) 화면 상태
  const [isRecording, setIsRecording] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const recognitionRef = useRef<any>(null);

  // 학생용 피드백 화면 상태
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [latestRecord, setLatestRecord] = useState<StudentRecord | null>(null);

  // 교사: 텍스트 변경 시 핵심어 후보 갱신
  const handleAnalyzeKeywords = () => {
    const pool = extractKeywordsPool(draftText);
    setKeywordPool(pool);
    setKeywordOffset(0);
    setDraftKeywords(pickKeywords(pool, 0));
  };

  const handleRerollKeywords = () => {
    const pool = keywordPool.length > 0 ? keywordPool : extractKeywordsPool(draftText);
    const nextOffset = keywordOffset + 3;
    setKeywordPool(pool);
    setKeywordOffset(nextOffset);
    setDraftKeywords(pickKeywords(pool, nextOffset));
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type === 'text/plain') {
      const text = await file.text();
      setDraftText(text);
      const pool = extractKeywordsPool(text);
      setKeywordPool(pool);
      setDraftKeywords(pickKeywords(pool, 0));
      return;
    }
    alert(
      'PDF 파일이 선택되었습니다! PDF 안의 글자를 드래그해 복사한 뒤 아래 입력 칸에 붙여넣어 주세요. (초등학생 학습용으로 오탈자 없이 정확하게 입력하기 위함입니다.)'
    );
  };

  const handleSaveLesson = () => {
    const updated: LessonData = {
      id: Date.now().toString(),
      title: draftTitle.trim() || '오늘의 읽기 자료',
      sourceText: draftText.trim(),
      keywords: draftKeywords.filter((k) => k.trim() !== ''),
      updatedAt: new Date().toLocaleString('ko-KR'),
    };
    setLesson(updated);
    localStorage.setItem('rcr_lesson', JSON.stringify(updated));
    localStorage.setItem('rcr_api_key', apiKey);
    setTeacherSavedMsg('저장 완료! 학생용 화면에 바로 반영되었습니다.');
    setTimeout(() => setTeacherSavedMsg(''), 3000);
  };

  const handleDownloadCsv = () => {
    if (records.length === 0) {
      alert('아직 저장된 학생 활동 기록이 없습니다.');
      return;
    }
    const headers = [
      '기록ID',
      '학생이름',
      '수업주제',
      '말한내용',
      '포함된핵심어',
      '빠진핵심어',
      '평가등급',
      '요약피드백',
      '활동일시',
    ];
    const rows = records.map((r) => [
      r.id,
      r.studentName,
      r.lessonTitle,
      `"${r.spokenText.replace(/"/g, '""')}"`,
      `"${r.matchedKeywords.join(', ')}"`,
      `"${r.missedKeywords.join(', ')}"`,
      r.scoreLevel,
      `"${r.feedbackSummary.replace(/"/g, '""')}"`,
      r.createdAt,
    ]);
    const csvContent =
  '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `재진술_연구데이터_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 학생: 단어 하이라이트 토글
  const toggleWordHighlight = (idx: number) => {
    if (!highlightMode) return;
    setHighlightedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  // 학생: 국어사전 검색
  const handleDictSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setDictResult(lookupWord(dictQuery));
  };

  // 학생: 음성 녹음 시작/중지 (Web Speech API)
  const toggleRecording = () => {
    setSpeechError('');
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError(
        '이 브라우저는 실시간 음성 인식을 지원하지 않습니다. 크롬(Chrome)이나 엣지(Edge)를 사용하거나, 아래 칸에 직접 입력해 주세요.'
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'ko-KR';
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalTranscript = spokenText ? spokenText + ' ' : '';

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript + ' ';
        } else {
          interim += transcript;
        }
      }
      setSpokenText(finalTranscript + interim);
    };

    recognition.onerror = (event: any) => {
      setSpeechError(`음성 인식 오류: ${event.error}. 마이크 권한을 확인해 주세요.`);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  // 학생: 녹음 완료 -> AI 피드백
  const handleFinishSpeaking = async () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }
    if (!spokenText.trim()) {
      alert('먼저 목소리로 녹음하거나 내용을 입력해 주세요!');
      return;
    }
    setIsEvaluating(true);
    setScreen('student-feedback');

    const evalResult = await evaluateRetelling(
      lesson.sourceText,
      lesson.keywords,
      spokenText,
      apiKey
    );

    const newRecord: StudentRecord = {
      id: Date.now().toString(),
      studentName: studentName.trim() || '익명 학생',
      lessonTitle: lesson.title,
      spokenText: spokenText.trim(),
      matchedKeywords: evalResult.matchedKeywords,
      missedKeywords: evalResult.missedKeywords,
      feedbackSummary: evalResult.feedbackSummary,
      detailedFeedback: evalResult.detailedFeedback,
      scoreLevel: evalResult.scoreLevel,
      createdAt: new Date().toLocaleString('ko-KR'),
    };

    const updatedRecords = [newRecord, ...records];
    setRecords(updatedRecords);
    localStorage.setItem('rcr_records', JSON.stringify(updatedRecords));
    setLatestRecord(newRecord);
    setIsEvaluating(false);
  };

  return (
    <div className="min-h-screen bg-[#FFEB3B] text-black p-4 md:p-8 flex flex-col">
      {/* 상단 공통 네비게이션 */}
      {screen !== 'home' && (
        <header className="max-w-5xl w-full mx-auto mb-6 flex items-center justify-between">
          <button
            onClick={() => {
              if (isRecording) recognitionRef.current?.stop();
              setIsRecording(false);
              setScreen('home');
            }}
            className="neo-btn bg-white px-4 py-2 flex items-center gap-2 text-sm md:text-base hover:bg-[#FFF59D]"
          >
            <ArrowLeft className="w-5 h-5" />
            처음으로
          </button>
          <div className="neo-box px-4 py-1.5 bg-[#FF4081] text-white font-black text-sm">
            읽고 덮고 내 말로!
          </div>
        </header>
      )}

      {/* 0~3. 메인 화면 */}
      {screen === 'home' && (
        <main className="max-w-5xl w-full mx-auto my-auto py-8">
          <div className="mb-10">
            <span className="inline-block bg-[#FF4081] text-white font-black text-xs md:text-sm px-3 py-1 border-2 border-black shadow-neo-sm mb-4">
              AI LITERACY & RETELLING
            </span>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4 leading-tight">
              읽고 덮고 내 말로!
            </h1>
            <p className="text-lg md:text-xl font-bold text-neutral-900 max-w-4xl break-keep leading-relaxed bg-white/80 border-4 border-black p-4 shadow-neo-sm">
              AI가 들려준 답변, 혹시 그대로 베껴 쓰고 있진 않나요?
              <br className="hidden md:block" />
              눈으로 꼼꼼히 읽고, 화면을 덮은 뒤, 나의 목소리로 다시 말하며 진짜 내 생각으로 만들어 봅시다!
            </p>

          </div>

          {/* 2개의 메인 카드 버튼: 왼쪽 교사용, 오른쪽 학생용 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* 왼쪽: 교사용 */}
            <button
              onClick={() => setScreen('teacher')}
              className="neo-box p-8 text-left bg-white hover:bg-[#E0F7FA] transition-colors group flex flex-col justify-between min-h-[260px]"
            >
              <div>
                <div className="w-16 h-16 bg-[#FF4081] border-4 border-black shadow-neo-sm flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                  <GraduationCap className="w-9 h-9 text-white" />
                </div>
                <h2 className="text-3xl font-black mb-3">교사용</h2>
                <p className="text-base font-bold text-neutral-700 leading-relaxed">
                  AI 생성 답변을 업로드하고 핵심어를 추천받으세요. 학생들의 활동 데이터를 CSV로 내려받을 수 있습니다.
                </p>
              </div>
              <div className="mt-6 inline-flex items-center font-black text-lg underline decoration-4 underline-offset-4">
                수업 자료 설정하기 →
              </div>
            </button>

            {/* 오른쪽: 학생용 */}
            <button
              onClick={() => {
                setHighlightedIndices([]);
                setSpokenText('');
                setScreen('student-read');
              }}
              className="neo-box p-8 text-left bg-white hover:bg-[#F3E5F5] transition-colors group flex flex-col justify-between min-h-[260px]"
            >
              <div>
                <div className="w-16 h-16 bg-[#00E5FF] border-4 border-black shadow-neo-sm flex items-center justify-center mb-6 group-hover:scale-105 transition-transform">
                  <Users className="w-9 h-9 text-black" />
                </div>
                <h2 className="text-3xl font-black mb-3">학생용</h2>
                <p className="text-base font-bold text-neutral-700 leading-relaxed">
                  선생님이 준비한 글을 읽고, 모르는 단어는 국어사전으로 찾은 뒤, 화면을 덮고 내 말로 발표해 보세요!
                </p>
              </div>
              <div className="mt-6 inline-flex items-center font-black text-lg underline decoration-4 underline-offset-4">
                활동 시작하기 →
              </div>
            </button>
          </div>
        </main>
      )}

      {/* 4~7. 교사용 화면 */}
      {screen === 'teacher' && (
        <main className="max-w-4xl w-full mx-auto space-y-6">
          <div className="neo-box p-6 md:p-8 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b-4 border-black">
              <div>
                <h2 className="text-2xl md:text-3xl font-black">교사용 수업 자료 관리</h2>
                <p className="text-sm font-bold text-neutral-600 mt-1">
                  PDF 파일을 올리거나 AI가 만든 글을 직접 복사해서 붙여넣어 주세요.
                </p>
              </div>
              <button
                onClick={handleDownloadCsv}
                className="neo-btn bg-[#76FF03] px-4 py-2.5 flex items-center gap-2 text-sm"
              >
                <Download className="w-4 h-4" />
                연구 데이터 CSV 다운로드 ({records.length}건)
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="block font-black text-base mb-2">수업 주제 (제목)</label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="w-full border-4 border-black p-3 font-bold text-lg focus:outline-none focus:bg-[#FFFDE7]"
                  placeholder="예: 식물의 광합성과 우리의 생활"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="font-black text-base">
                    AI 생성 답변 (텍스트 붙여넣기 또는 파일 업로드)
                  </label>
                  <label className="neo-btn bg-[#00E5FF] px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1.5">
                    <FileUp className="w-4 h-4" />
                    PDF / TXT 업로드
                    <input
                      type="file"
                      accept=".pdf,.txt"
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={6}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="w-full border-4 border-black p-4 font-medium text-base leading-relaxed focus:outline-none focus:bg-[#FFFDE7]"
                  placeholder="여기에 AI가 생성한 글을 복사해서 붙여넣으세요..."
                />
              </div>

              {/* 5. 핵심어 추천 및 다시 추천 */}
              <div className="bg-[#FFF9C4] border-4 border-black p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="font-black text-base flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#FF4081]" />
                    추천 핵심어 (2~3개)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleAnalyzeKeywords}
                      className="neo-btn bg-white px-3 py-1.5 text-xs"
                    >
                      글에서 새로 뽑기
                    </button>
                    <button
                      type="button"
                      onClick={handleRerollKeywords}
                      className="neo-btn bg-[#FF4081] text-white px-3 py-1.5 text-xs flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      다시 추천
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[0, 1, 2].map((i) => (
                    <input
                      key={i}
                      type="text"
                      value={draftKeywords[i] || ''}
                      onChange={(e) => {
                        const next = [...draftKeywords];
                        next[i] = e.target.value;
                        setDraftKeywords(next);
                      }}
                      placeholder={`핵심어 ${i + 1}`}
                      className="border-4 border-black bg-white p-2.5 font-black text-center"
                    />
                  ))}
                </div>
              </div>

              {/* 선택: OpenAI API 키 */}
              <div>
                <label className="block font-bold text-xs text-neutral-600 mb-1">
                  OpenAI API Key (선택사항 - 미입력 시에도 기본 AI 분석 데모 모드로 정상 작동합니다)
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full border-2 border-black p-2 text-sm bg-neutral-50"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="font-black text-[#D500F9] text-sm">{teacherSavedMsg}</span>
                <button
                  onClick={handleSaveLesson}
                  className="neo-btn bg-[#FF4081] text-white px-8 py-3 text-lg"
                >
                  저장하고 적용하기
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* 9~11. 학생용 읽기 화면 */}
      {screen === 'student-read' && (
        <main className="max-w-5xl w-full mx-auto flex-1 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <span className="neo-box bg-[#00E5FF] px-3 py-1 font-black text-sm">
                1단계: 꼼꼼히 읽기
              </span>
              <h2 className="text-xl md:text-2xl font-black">{lesson.title}</h2>
            </div>
            <div className="flex items-center gap-2">
              <label className="font-black text-sm">이름:</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="border-4 border-black bg-white px-3 py-1 font-bold w-28 text-sm"
              />
            </div>
          </div>

          {/* 9. 모서리가 둥근 사각형의 굵은 박스 + 큰 글씨 */}
          <div className="border-4 border-black bg-white shadow-neo-lg rounded-3xl p-6 md:p-10 flex-1 flex flex-col justify-between mb-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-6 pb-3 border-b-2 border-dashed border-neutral-300">
                <p className="text-sm font-bold text-neutral-600">
                  {highlightMode
                    ? '💡 형광펜 켜짐: 중요한 단어를 클릭해서 밑줄을 그어 보세요!'
                    : '글을 천천히 읽고 머릿속으로 내용을 그려 보세요.'}
                </p>
                <button
                  onClick={() => setHighlightMode(!highlightMode)}
                  className={`neo-btn px-3 py-1.5 text-sm flex items-center gap-1.5 ${
                    highlightMode ? 'bg-[#76FF03]' : 'bg-white'
                  }`}
                >
                  <Highlighter className="w-4 h-4" />
                  {highlightMode ? '형광펜 끄기' : '형광펜 밑줄'}
                </button>
              </div>

              <div className="text-xl md:text-2xl lg:text-3xl font-bold leading-[1.9] tracking-wide break-keep">
                {lesson.sourceText.split(' ').map((word, idx) => {
                  const isHighlighted = highlightedIndices.includes(idx);
                  return (
                    <span
                      key={idx}
                      onClick={() => toggleWordHighlight(idx)}
                      className={`inline-block mr-2 px-1 rounded transition-colors ${
                        highlightMode ? 'cursor-pointer hover:bg-yellow-200' : ''
                      } ${
                        isHighlighted
                          ? 'bg-[#FFEB3B] underline decoration-4 decoration-[#FF4081]'
                          : ''
                      }`}
                    >
                      {word}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* 10. 국어사전 아이콘 + 11. 덮고 말하기 버튼 */}
            <div className="mt-8 pt-6 border-t-4 border-black flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={() => setDictOpen(true)}
                className="neo-btn bg-[#FFF59D] px-5 py-3 flex items-center gap-2 text-base md:text-lg"
              >
                <BookOpen className="w-6 h-6 text-[#FF4081]" />
                국어 사전
              </button>

              <button
                onClick={() => setScreen('student-speak')}
                className="neo-btn bg-[#FF4081] text-white px-8 py-4 text-lg md:text-xl flex items-center gap-2"
              >
                <Volume2 className="w-6 h-6" />
                다 읽었어요! 덮고 말하기 →
              </button>
            </div>
          </div>

          {/* 국어사전 모달 */}
          {dictOpen && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
              <div className="neo-box bg-white max-w-md w-full p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-black flex items-center gap-2">
                    <BookOpen className="w-6 h-6 text-[#FF4081]" />
                    초등 국어 사전
                  </h3>
                  <button
                    onClick={() => setDictOpen(false)}
                    className="border-2 border-black p-1 hover:bg-neutral-200"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <form onSubmit={handleDictSearch} className="flex gap-2 mb-4">
                  <input
                    type="text"
                    value={dictQuery}
                    onChange={(e) => setDictQuery(e.target.value)}
                    placeholder="모르는 단어를 입력해 보세요"
                    className="flex-1 border-4 border-black p-2.5 font-bold"
                  />
                  <button type="submit" className="neo-btn bg-[#00E5FF] px-4">
                    <Search className="w-5 h-5" />
                  </button>
                </form>
                {dictResult && (
                  <div className="bg-[#FFF9C4] border-4 border-black p-4 font-bold text-base leading-relaxed">
                    {dictResult.meaning}
                    {!dictResult.found && dictQuery.trim() && (
                      <a
                        href={`https://ko.dict.naver.com/#/search?query=${encodeURIComponent(
                          dictQuery.trim()
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block mt-3 text-sm underline text-blue-700 font-black"
                      >
                        네이버 국어사전에서 바로 찾기 →
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      )}

      {/* 12~13. 학생용 덮고 말하기(녹음) 화면 */}
      {screen === 'student-speak' && (
        <main className="max-w-4xl w-full mx-auto flex-1 flex flex-col justify-center">
          <div className="neo-box bg-white p-6 md:p-10 text-center">
            <span className="inline-block bg-[#00E5FF] border-2 border-black px-3 py-1 font-black text-sm mb-4">
              2단계: 화면 덮고 내 말로 설명하기
            </span>
            <h2 className="text-2xl md:text-3xl font-black mb-2">
              기억나는 내용을 친구에게 말하듯 들려주세요!
            </h2>
            <p className="text-sm md:text-base font-bold text-[#D50000] bg-[#FFEBEE] border-2 border-black inline-block px-4 py-1.5 mb-8">
              ⚠️ 주변이 소란스러우면 녹음이 원활히 진행되지 않을 수 있습니다.
            </p>

            {/* 마이크 아이콘 및 음성 녹음하기 버튼 */}
            <div className="flex flex-col items-center mb-8">
              <div
                className={`w-28 h-28 rounded-full border-4 border-black shadow-neo flex items-center justify-center mb-5 transition-colors ${
                  isRecording ? 'bg-[#FF4081] animate-pulse' : 'bg-[#FFEB3B]'
                }`}
              >
                {isRecording ? (
                  <Mic className="w-14 h-14 text-white" />
                ) : (
                  <MicOff className="w-14 h-14 text-black" />
                )}
              </div>

              <button
                onClick={toggleRecording}
                className={`neo-btn px-8 py-4 text-xl flex items-center gap-2 ${
                  isRecording ? 'bg-black text-white' : 'bg-[#76FF03] text-black'
                }`}
              >
                <Mic className="w-6 h-6" />
                {isRecording ? '녹음 멈추기' : '음성 녹음하기'}
              </button>

              {speechError && (
                <p className="mt-3 text-sm font-bold text-red-600">{speechError}</p>
              )}
            </div>

            {/* 실시간 타이핑 영역 */}
            <div className="text-left mb-6">
              <label className="block font-black text-sm mb-2">
                내가 말한 내용 (실시간으로 글자가 입력됩니다. 직접 고칠 수도 있어요!)
              </label>
              <textarea
                rows={5}
                value={spokenText}
                onChange={(e) => setSpokenText(e.target.value)}
                placeholder="음성 녹음하기 버튼을 누르고 말하면 여기에 실시간으로 글자가 나타납니다..."
                className="w-full border-4 border-black p-4 text-lg font-bold leading-relaxed bg-[#FFFDE7] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={() => setScreen('student-read')}
                className="neo-btn bg-white px-5 py-3 text-base"
              >
                ← 글 다시 읽기
              </button>
              <button
                onClick={handleFinishSpeaking}
                className="neo-btn bg-[#FF4081] text-white px-8 py-4 text-xl"
              >
                녹음 완료! AI 피드백 받기 →
              </button>
            </div>
          </div>
        </main>
      )}

      {/* 14. AI 피드백 화면 */}
      {screen === 'student-feedback' && (
        <main className="max-w-4xl w-full mx-auto flex-1 flex flex-col justify-center">
          <div className="neo-box bg-white p-6 md:p-10">
            {isEvaluating || !latestRecord ? (
              <div className="py-16 text-center">
                <div className="w-16 h-16 border-4 border-black border-t-[#FF4081] rounded-full animate-spin mx-auto mb-4" />
                <h2 className="text-2xl font-black">AI 선생님이 발표 내용을 살펴보고 있어요...</h2>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-4 border-black">
                  <div>
                    <span className="inline-block bg-[#76FF03] border-2 border-black px-3 py-1 font-black text-xs mb-2">
                      3단계: AI 맞춤 피드백
                    </span>
                    <h2 className="text-2xl md:text-3xl font-black">
                      {latestRecord.feedbackSummary}
                    </h2>
                  </div>
                </div>

                {/* 핵심어 체크 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border-4 border-black bg-[#E8F5E9] p-4">
                    <h3 className="font-black text-base flex items-center gap-2 mb-2">
                      <CheckCircle2 className="w-5 h-5 text-green-700" />
                      잘 짚어낸 핵심어
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {latestRecord.matchedKeywords.length > 0 ? (
                        latestRecord.matchedKeywords.map((kw, i) => (
                          <span
                            key={i}
                            className="bg-white border-2 border-black px-3 py-1 font-black text-sm"
                          >
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm font-bold text-neutral-600">
                          아직 포함된 핵심어가 없어요.
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="border-4 border-black bg-[#FFEBEE] p-4">
                    <h3 className="font-black text-base flex items-center gap-2 mb-2">
                      <AlertCircle className="w-5 h-5 text-red-700" />
                      다음에 꼭 넣을 핵심어
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {latestRecord.missedKeywords.length > 0 ? (
                        latestRecord.missedKeywords.map((kw, i) => (
                          <span
                            key={i}
                            className="bg-white border-2 border-black px-3 py-1 font-black text-sm"
                          >
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm font-bold text-green-800">
                          모든 핵심어를 완벽하게 말했어요!
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 상세 피드백 */}
                <div className="border-4 border-black bg-[#FFF9C4] p-5">
                  <h3 className="font-black text-lg mb-2">선생님의 상세 피드백</h3>
                  <p className="font-bold text-base leading-relaxed whitespace-pre-line">
                    {latestRecord.detailedFeedback}
                  </p>
                </div>

                <div className="flex flex-wrap justify-between gap-4 pt-2">
                  <button
                    onClick={() => {
                      setSpokenText('');
                      setScreen('student-read');
                    }}
                    className="neo-btn bg-[#00E5FF] px-6 py-3 text-base flex items-center gap-2"
                  >
                    <RotateCcw className="w-5 h-5" />
                    다시 읽고 도전하기
                  </button>
                  <button
                    onClick={() => setScreen('home')}
                    className="neo-btn bg-white px-6 py-3 text-base"
                  >
                    처음 화면으로
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}
