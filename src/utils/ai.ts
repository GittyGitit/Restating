// 핵심어 자동 추출 및 재추천 (로컬 알고리즘 + 변형 추천)
const STOPWORDS = new Set([
  '그리고', '하지만', '그래서', '또한', '그러나', '따라서', '때문에', '이것은', '그것은',
  '있는', '없는', '하는', '되는', '입니다', '습니다', '합니다', '합니다.', '있습니다',
  '우리', '사람', '경우', '통해', '위해', '대해', '가지', '매우', '가장', '정말',
  '수', '것', '등', '및', '더', '잘', '많이', '때', '중', '안', '못', '이', '그', '저'
]);

export function extractKeywordsPool(text: string): string[] {
  const words = text
    .replace(/[^가-힣a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

  const freq: Record<string, number> = {};
  for (const w of words) {
    // 간단한 조사 제거 시도
    const stem = w.replace(/(은|는|이|가|을|를|에|에서|으로|로|와|과|의|도)$/, '');
    const key = stem.length >= 2 ? stem : w;
    freq[key] = (freq[key] || 0) + 1;
  }

  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, 12);
}

export function pickKeywords(pool: string[], offset: number): string[] {
  if (pool.length === 0) return ['핵심내용', '중심생각', '이해하기'];
  if (pool.length <= 3) return pool;
  const result: string[] = [];
  for (let i = 0; i < 3; i++) {
    result.push(pool[(offset + i) % pool.length]);
  }
  return result;
}

export async function evaluateRetelling(
  sourceText: string,
  keywords: string[],
  spokenText: string,
  apiKey?: string
): Promise<{
  matchedKeywords: string[];
  missedKeywords: string[];
  feedbackSummary: string;
  detailedFeedback: string;
  scoreLevel: 'excellent' | 'good' | 'try-again';
}> {
  const cleanSpoken = spokenText.trim();

  // OpenAI API 키가 입력된 경우 실제 GPT-4o-mini 호출
  if (apiKey && apiKey.trim().startsWith('sk-')) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.4,
          messages: [
            {
              role: 'system',
              content:
                '당신은 초등학생의 읽기-덮기-말하기(재진술) 활동을 돕는 다정하고 구체적인 선생님입니다. 반드시 JSON 형식으로만 답하세요: {"matchedKeywords": string[], "missedKeywords": string[], "feedbackSummary": string, "detailedFeedback": string, "scoreLevel": "excellent" | "good" | "try-again"}',
            },
            {
              role: 'user',
              content: `[원문]
${sourceText}

[핵심어]
${keywords.join(', ')}

[학생이 덮고 말한 내용]
${cleanSpoken}

학생이 원문의 핵심 내용을 자기 말로 잘 짚었는지 평가하고, 잘한 점과 부족한 점(빠뜨린 핵심 내용이나 보완할 설명)을 초등학생 눈높이에 맞게 상세히 설명해 주세요.`,
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const content = data.choices?.[0]?.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      }
    } catch {
      // API 실패 시 아래 로컬 분석으로 폴백
    }
  }

  // 로컬 정밀 분석 (API 키 미입력 또는 오프라인 데모 모드)
  const matchedKeywords = keywords.filter((kw) =>
    cleanSpoken.toLowerCase().includes(kw.toLowerCase())
  );
  const missedKeywords = keywords.filter(
    (kw) => !cleanSpoken.toLowerCase().includes(kw.toLowerCase())
  );

  const lengthRatio = cleanSpoken.length / Math.max(sourceText.length, 1);

  let scoreLevel: 'excellent' | 'good' | 'try-again' = 'good';
  let feedbackSummary = '';
  let detailedFeedback = '';

  if (cleanSpoken.length < 10) {
    scoreLevel = 'try-again';
    feedbackSummary = '조금 더 길게 내 말로 설명해 볼까요?';
    detailedFeedback =
      '아직 말한 내용이 너무 짧아서 핵심 내용을 확인하기 어려워요. 원문에서 기억나는 장면을 떠올리며 2~3문장 이상으로 다시 이야기해 보세요!';
  } else if (missedKeywords.length === 0 && lengthRatio >= 0.25) {
    scoreLevel = 'excellent';
    feedbackSummary = '핵심 내용을 모두 짚어서 내 말로 아주 잘 설명했어요!';
    detailedFeedback = `잘한 점: 선생님이 뽑은 핵심어(${matchedKeywords.join(', ')})를 모두 자연스럽게 넣어서 설명했어요! 원문을 그대로 외우지 않고 나만의 말로 풀어낸 점이 아주 훌륭합니다.

더 생각해 볼 점: 지금처럼 핵심 단어를 연결해서 친구에게 설명하듯 말하면 기억에 훨씬 오래 남아요.`;
  } else if (matchedKeywords.length >= 1) {
    scoreLevel = 'good';
    feedbackSummary = '중요한 내용을 잘 기억했지만, 빠진 핵심어가 있어요!';
    detailedFeedback = `잘한 점: '${matchedKeywords.join(', ')}'에 대한 내용은 정확하게 짚어서 말했어요.

보완할 점: '${missedKeywords.join(', ')}' 부분이 설명에서 빠졌어요. 원문에서 이 단어들이 어떤 뜻으로 쓰였는지 한 번 더 떠올려 보고, 다음에는 그 내용까지 연결해서 말해 보면 완벽할 거예요!`;
  } else {
    scoreLevel = 'try-again';
    feedbackSummary = '핵심 단어를 떠올리며 다시 한 번 도전해 볼까요?';
    detailedFeedback = `아쉬운 점: 글의 중심이 되는 핵심어(${keywords.join(', ')})가 아직 설명에 잘 드러나지 않았어요.

도움말: 다시 읽기 화면으로 돌아가서 형광펜으로 중요한 단어에 밑줄을 그어 본 뒤, 그 단어들을 꼭 넣어서 다시 말해 보세요!`;
  }

  return {
    matchedKeywords,
    missedKeywords,
    feedbackSummary,
    detailedFeedback,
    scoreLevel,
  };
}
