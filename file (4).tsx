import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Mic,
  Square,
  RotateCcw,
  CheckCircle2,
  Search,
  Sparkles,
  Download,
  Settings,
  GraduationCap,
  AlertTriangle,
  Star,
} from 'lucide-react';
import {
  getMaterial,
  saveMaterial,
  getRecords,
  addRecord,
  clearRecords,
  downloadRecordsCSV,
  getApiKey,
  saveApiKey,
} from './lib/storage';
import {
  extractKeywords,
  lookupWordForKids,
  transcribeAudio,
  evaluateRetelling,
} from './lib/openai';
import { FeedbackResult, LessonMaterial, StudentRecord } from './types';

type Mode = 'student' | 'teacher';
type Step = 'login' | 'read' | 'speak' | 'feedback' | 'memo' | 'done';

export default function App() {
  const [mode, setMode] = useState<Mode>('student');

  // 교사 상태
  const [material, setMaterial] = useState<LessonMaterial>(getMaterial());
  const [records, setRecords] = useState<StudentRecord[]>(getRecords());
  const [apiKeyInput, setApiKeyInput] = useState(getApiKey());
  const [extracting, setExtracting] = useState(false);

  // 학생 상태
  const [step, setStep] = useState<Step>('login');
  const [studentId, setStudentId] = useState('');
  const [searchWord, setSearchWord] = useState('');
  const [wordMeaning, setWordMeaning] = useState('');
  const [searching, setSearching] = useState(false);

  // 녹음 및 피드백 상태
  const [isRecording, setIsRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [firstSpeech, setFirstSpeech] = useState('');
  const [currentSpeech, setCurrentSpeech] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackResult | null>(null);
  const [memo, setMemo] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // 교사: 핵심어 자동 추출
  const handleExtractKeywords = async () => {
    setExtracting(true);
    const kws = await extractKeywords(material.content);
    setMaterial((prev) => ({ ...prev, keywords: kws }));
    setExtracting(false);
  };

  const handleSaveTeacherSettings = () => {
    saveMaterial({ ...material, updatedAt: new Date().toISOString() });
    saveApiKey(apiKeyInput);
    alert('수업 자료와 설정이 저장되었습니다!');
  };

  // 학생: 단어 검색
  const handleWordSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchWord.trim()) return;
    setSearching(true);
    const meaning = await lookupWordForKids(searchWord, material.content);
    setWordMeaning(meaning);
    setSearching(false);
  };

  // 학생: 녹음 시작
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        setTranscribing(true);
        const text = await transcribeAudio(blob);
        setCurrentSpeech(text);
        if (!firstSpeech) setFirstSpeech(text);

        const fb = await evaluateRetelling(material.content, text);
        setFeedback(fb);
        setTranscribing(false);
        setStep('feedback');
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      alert('마이크 권한이 필요합니다. (데모 테스트를 위해 가상 녹음을 진행합니다.)');
      setTranscribing(true);
      const text = await transcribeAudio(new Blob());
      setCurrentSpeech(text);
      if (!firstSpeech) setFirstSpeech(text);
      const fb = await evaluateRetelling(material.content, text);
      setFeedback(fb);
      setTranscribing(false);
      setStep('feedback');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // 학생: 재도전
  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setStep('read');
  };

  // 학생: 최종 메모 제출
  const handleSubmitMemo = () => {
    if (!memo.trim()) return alert('내 말로 메모를 적어주세요!');
    const newRecord: StudentRecord = {
      id: crypto.randomUUID(),
      studentId,
      firstSpeech,
      latestSpeech: currentSpeech,
      feedbackSummary: feedback ? `${feedback.summary} (${feedback.missingPoints})` : '',
      retryCount,
      finalMemo: memo,
      createdAt: new Date().toISOString(),
    };
    addRecord(newRecord);
    setRecords(getRecords());
    setStep('done');
  };

  const resetStudent = () => {
    setStep('login');
    setStudentId('');
    setFirstSpeech('');
    setCurrentSpeech('');
    setRetryCount(0);
    setFeedback(null);
    setMemo('');
    setWordMeaning('');
    setSearchWord('');
  };

  return (
    <div className="min-h-screen bg-[#FFF9F2] text-stone-800">
      {/* 상단 헤더 */}
      <header className="border-b border-orange-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-400 text-white">
              <BookOpen className="h-5 w-5" />
            </span>
            <h1 className="text-lg font-bold text-stone-800">읽고 덮고 내 말로!</h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setMode('student')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                mode === 'student'
                  ? 'bg-orange-500 text-white'
                  : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              학생 모드
            </button>
            <button
              onClick={() => setMode('teacher')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                mode === 'teacher'
                  ? 'bg-stone-800 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Settings className="h-4 w-4" />
              교사 모드
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl p-4 sm:p-6">
        {mode === 'teacher' ? (
          /* ================= 교사(관리자) 모드 ================= */
          <div className="space-y-6">
            <section className="rounded-2xl border border-orange-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-lg font-bold">1. 수업 자료 및 핵심어 설정</h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-600">자료 제목</label>
                  <input
                    type="text"
                    value={material.title}
                    onChange={(e) => setMaterial({ ...material, title: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 focus:border-orange-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-600">
                    AI 생성 글 (붙여넣기)
                  </label>
                  <textarea
                    rows={5}
                    value={material.content}
                    onChange={(e) => setMaterial({ ...material, content: e.target.value })}
                    className="w-full rounded-xl border border-stone-300 p-3 focus:border-orange-400 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-sm font-medium text-stone-600">
                      덮고 말하기용 핵심어 (쉼표로 구분, 2~3개)
                    </label>
                    <button
                      onClick={handleExtractKeywords}
                      disabled={extracting}
                      className="flex items-center gap-1 rounded-lg bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-200"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {extracting ? '추출 중...' : 'AI 핵심어 자동 추출'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={material.keywords.join(', ')}
                    onChange={(e) =>
                      setMaterial({
                        ...material,
                        keywords: e.target.value.split(',').map((s) => s.trim()),
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 focus:border-orange-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-600">
                    OpenAI API Key (선택 - 미입력 시 데모 모드로 작동)
                  </label>
                  <input
                    type="password"
                    placeholder="sk-..."
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 focus:border-orange-400 focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleSaveTeacherSettings}
                  className="rounded-xl bg-orange-500 px-5 py-2.5 font-semibold text-white hover:bg-orange-600"
                >
                  자료 및 설정 저장하기
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-orange-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">2. 연구용 학생 활동 데이터 ({records.length}건)</h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => downloadRecordsCSV(records)}
                    disabled={records.length === 0}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    <Download className="h-4 w-4" />
                    CSV(엑셀) 다운로드
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('모든 학생 기록을 삭제할까요?')) {
                        clearRecords();
                        setRecords([]);
                      }
                    }}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-600 hover:bg-stone-100"
                  >
                    초기화
                  </button>
                </div>
              </div>

              {records.length === 0 ? (
                <p className="py-8 text-center text-stone-400">아직 제출된 학생 기록이 없습니다.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                        <th className="p-3">학생 번호</th>
                        <th className="p-3">재도전</th>
                        <th className="p-3">최종 말하기</th>
                        <th className="p-3">최종 메모</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((r) => (
                        <tr key={r.id} className="border-b border-stone-100">
                          <td className="p-3 font-medium">{r.studentId}</td>
                          <td className="p-3">{r.retryCount}회</td>
                          <td className="max-w-xs truncate p-3">{r.latestSpeech}</td>
                          <td className="max-w-xs truncate p-3">{r.finalMemo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        ) : (
          /* ================= 학생 모드 ================= */
          <div className="space-y-6">
            {/* 진행 바 */}
            {step !== 'login' && step !== 'done' && (
              <div className="flex items-center justify-between rounded-2xl bg-white p-3 shadow-sm">
                {[
                  { key: 'read', label: '1. 읽기' },
                  { key: 'speak', label: '2. 덮고 말하기' },
                  { key: 'feedback', label: '3. AI 확인' },
                  { key: 'memo', label: '4. 내 말로 메모' },
                ].map((item, idx) => {
                  const active = step === item.key;
                  return (
                    <div
                      key={item.key}
                      className={`flex-1 rounded-xl py-2 text-center text-sm font-bold transition ${
                        active ? 'bg-orange-500 text-white' : 'text-stone-400'
                      }`}
                    >
                      {item.label}
                      {idx < 3 && <span className="sr-only"> → </span>}
                    </div>
                  );
                })}
              </div>
            )}

            {/* 0. 로그인 */}
            {step === 'login' && (
              <div className="mx-auto max-w-md rounded-3xl border border-orange-200 bg-white p-8 text-center shadow-sm">
                <h2 className="mb-2 text-2xl font-bold text-stone-800">안녕! 오늘의 읽기 활동</h2>
                <p className="mb-6 text-sm text-stone-500">
                  이름이나 번호를 적고 시작 버튼을 눌러 주세요.
                </p>
                <input
                  type="text"
                  placeholder="예: 5학년 1반 3번 김하늘"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="mb-4 w-full rounded-2xl border-2 border-orange-200 px-4 py-3 text-center text-lg focus:border-orange-400 focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (!studentId.trim()) return alert('이름 또는 번호를 입력해 주세요!');
                    setStep('read');
                  }}
                  className="w-full rounded-2xl bg-orange-500 py-3.5 text-lg font-bold text-white shadow-sm hover:bg-orange-600"
                >
                  활동 시작하기
                </button>
              </div>
            )}

            {/* 1. 읽기 */}
            {step === 'read' && (
              <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-3xl border border-orange-200 bg-white p-6 shadow-sm md:col-span-2">
                  <span className="mb-2 inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                    1단계: 천천히 읽어보기
                  </span>
                  <h2 className="mb-4 text-xl font-bold">{material.title}</h2>
                  <p className="whitespace-pre-line text-lg leading-relaxed text-stone-700">
                    {material.content}
                  </p>
                  <button
                    onClick={() => setStep('speak')}
                    className="mt-8 w-full rounded-2xl bg-orange-500 py-4 text-lg font-bold text-white hover:bg-orange-600"
                  >
                    다 읽었어요! (글 덮고 말하기)
                  </button>
                </div>

                {/* AI 초등 사전 */}
                <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5">
                  <h3 className="mb-2 flex items-center gap-1.5 font-bold text-amber-900">
                    <Search className="h-4 w-4" />
                    모르는 단어 검색
                  </h3>
                  <p className="mb-3 text-xs text-amber-800">
                    뜻을 모르는 낱말이 있으면 검색해 보세요.
                  </p>
                  <form onSubmit={handleWordSearch} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="예: 수분"
                      value={searchWord}
                      onChange={(e) => setSearchWord(e.target.value)}
                      className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={searching}
                      className="shrink-0 rounded-xl bg-amber-500 px-3 py-2 text-sm font-bold text-white hover:bg-amber-600"
                    >
                      찾기
                    </button>
                  </form>
                  {wordMeaning && (
                    <div className="mt-4 rounded-xl bg-white p-3 text-sm leading-relaxed text-stone-700 shadow-sm">
                      {wordMeaning}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. 덮고 말하기 */}
            {step === 'speak' && (
              <div className="rounded-3xl border border-orange-200 bg-white p-8 text-center shadow-sm">
                <span className="mb-2 inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                  2단계: 글을 덮고 내 말로 설명하기
                </span>
                <h2 className="mb-2 text-xl font-bold">아래 핵심어를 보고 자유롭게 말해 보세요!</h2>
                <p className="mb-6 text-sm text-stone-500">
                  글을 외우지 말고, 친구에게 설명하듯 내 말로 이야기해 보세요.
                </p>

                <div className="mb-8 flex flex-wrap justify-center gap-3">
                  {material.keywords.map((kw, i) => (
                    <span
                      key={i}
                      className="rounded-2xl border-2 border-orange-300 bg-orange-50 px-5 py-2.5 text-lg font-bold text-orange-800"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>

                {transcribing ? (
                  <p className="py-6 text-lg font-semibold text-orange-600">
                    목소리를 글로 옮기고 AI 선생님이 살펴보는 중이에요...
                  </p>
                ) : !isRecording ? (
                  <button
                    onClick={startRecording}
                    className="mx-auto flex items-center gap-2 rounded-full bg-rose-500 px-8 py-4 text-lg font-bold text-white shadow-md hover:bg-rose-600"
                  >
                    <Mic className="h-6 w-6" />
                    말하기 녹음 시작
                  </button>
                ) : (
                  <button
                    onClick={stopRecording}
                    className="mx-auto flex animate-pulse items-center gap-2 rounded-full bg-stone-800 px-8 py-4 text-lg font-bold text-white shadow-md"
                  >
                    <Square className="h-5 w-5" />
                    녹음 완료하기
                  </button>
                )}
              </div>
            )}

            {/* 3. AI 피드백 및 재도전 */}
            {step === 'feedback' && feedback && (
              <div className="rounded-3xl border border-orange-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="mb-4 flex items-center justify-between">
                  <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                    3단계: AI 선생님의 피드백
                  </span>
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-6 w-6 ${n <= feedback.stars ? 'fill-amber-400' : 'text-stone-200'}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="mb-4 rounded-2xl bg-stone-50 p-4">
                  <p className="mb-1 text-xs font-bold text-stone-400">내가 말한 내용</p>
                  <p className="text-stone-700">{currentSpeech}</p>
                </div>

                <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
                  <p className="font-bold text-emerald-900">👍 잘한 점: {feedback.summary}</p>
                  <p className="text-sm text-emerald-800">💡 힌트: {feedback.missingPoints}</p>
                </div>

                {feedback.similarityWarning && (
                  <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    <p className="text-sm font-medium">{feedback.similarityMessage}</p>
                  </div>
                )}

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button
                    onClick={handleRetry}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-orange-300 bg-white py-3.5 font-bold text-orange-700 hover:bg-orange-50"
                  >
                    <RotateCcw className="h-5 w-5" />
                    원문 다시 보고 재도전하기
                  </button>
                  <button
                    onClick={() => setStep('memo')}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-orange-500 py-3.5 font-bold text-white hover:bg-orange-600"
                  >
                    이 내용으로 메모하러 가기
                  </button>
                </div>
              </div>
            )}

            {/* 4. 내 말로 메모하기 */}
            {step === 'memo' && (
              <div className="rounded-3xl border border-orange-200 bg-white p-6 shadow-sm sm:p-8">
                <span className="mb-2 inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700">
                  4단계: 내 말로 메모하기
                </span>
                <h2 className="mb-2 text-xl font-bold">
                  방금 말한 내용을 바탕으로 1~2문장으로 정리해 보세요!
                </h2>
                <p className="mb-4 text-sm text-stone-500">
                  원문을 보지 않고 내가 이해한 내용만 간단히 적으면 됩니다.
                </p>
                <textarea
                  rows={4}
                  placeholder="예: 꿀벌은 꽃가루를 옮겨서 과일이 열리게 도와주는 고마운 곤충이에요."
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  className="mb-4 w-full rounded-2xl border-2 border-orange-200 p-4 text-lg focus:border-orange-400 focus:outline-none"
                />
                <button
                  onClick={handleSubmitMemo}
                  className="w-full rounded-2xl bg-emerald-500 py-4 text-lg font-bold text-white hover:bg-emerald-600"
                >
                  활동 완료 및 제출하기
                </button>
              </div>
            )}

            {/* 완료 */}
            {step === 'done' && (
              <div className="mx-auto max-w-md rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
                <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-emerald-500" />
                <h2 className="mb-2 text-2xl font-bold">참 잘했어요!</h2>
                <p className="mb-6 text-stone-600">
                  내 말로 설명하고 메모까지 멋지게 해냈어요.
                </p>
                <button
                  onClick={resetStudent}
                  className="w-full rounded-2xl bg-orange-500 py-3 font-bold text-white hover:bg-orange-600"
                >
                  처음 화면으로 돌아가기
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
