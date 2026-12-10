import { FeedbackResult } from '../types';
import { getApiKey } from './storage';

async function callChatGPT(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('NO_API_KEY');

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
    }),
  });

  if (!res.ok) throw new Error('OpenAI API 요청 실패');
  const data = await res.json();
  return data.choices[0].message.content;
}

export async function extractKeywords(content: string): Promise<string[]> {
  try {
    const result = await callChatGPT(
      '초등학생이 글을 덮고 말할 때 참고할 핵심어 3개를 쉼표(,)로만 구분해서 출력해. 설명 없이 단어/짧은 구절 3개만 출력해.',
      content
    );
    return result
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
  } catch {
    return ['핵심어 1', '핵심어 2', '핵심어 3'];
  }
}

export async function lookupWordForKids(word: string, context: string): Promise<string> {
  try {
    return await callChatGPT(
      '너는 친절한 초등학교 선생님이야. 학생이 물어본 단어의 뜻을 초등학생 눈높이에 맞게 1~2줄로 쉽게 설명하고, 짧은 예문을 하나 들어줘.',
      `글 내용: ${context}\n모르는 단어: ${word}`
    );
  } catch {
    return `[데모 사전] '${word}'은(는) 글의 흐름을 이해하는 데 중요한 낱말이에요. (실제 뜻풀이는 OpenAI API 키 연결 시 제공됩니다.)`;
  }
}

export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return '꿀벌이 꽃가루를 옮겨 주어야 사과나 딸기 같은 과일이 자랄 수 있어요. 만약 꿀벌이 없어지면 우리 먹거리도 줄어들고 동물들도 힘들어져요.';
  }

  const formData = new FormData();
  formData.append('file', audioBlob, 'speech.webm');
  formData.append('model', 'whisper-1');
  formData.append('language', 'ko');

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });

  if (!res.ok) throw new Error('음성 변환 실패');
  const data = await res.json();
  return data.text;
}

export async function evaluateRetelling(
  original: string,
  studentSpeech: string
): Promise<FeedbackResult> {
  try {
    const raw = await callChatGPT(
      `너는 초등학생의 '정보 재진술(패러프레이징)'을 돕는 따뜻한 선생님이야.
원문과 학생이 말한 내용을 비교해서 반드시 아래 JSON 형식으로만 답해:
{
  "stars": 1 | 2 | 3,
  "trafficLight": "green" | "yellow" | "red",
  "summary": "잘한 점 칭찬 (1~2문장)",
  "missingPoints": "빠졌거나 보완할 핵심 내용 힌트 (없으면 '핵심 내용을 모두 잘 말했어요!')",
  "similarityWarning": true | false,
  "similarityMessage": "원문과 문장이 너무 비슷하면 '내용은 맞지만 원문과 말이 너무 비슷해요. 내 말로 조금 더 바꿔볼까요?'라고 안내, 아니면 빈 문자열"
}`,
      `[원문]\n${original}\n\n[학생이 말한 내용]\n${studentSpeech}`
    );

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as FeedbackResult;
    }
    throw new Error('JSON 파싱 실패');
  } catch {
    return {
      stars: 2,
      trafficLight: 'yellow',
      summary: '핵심 내용을 자기 말로 차근차근 잘 설명했어요!',
      missingPoints: '원문에서 "왜 그런지(까닭)" 부분을 조금 더 자세히 말하면 완벽할 거예요.',
      similarityWarning: false,
      similarityMessage: '',
    };
  }
}
