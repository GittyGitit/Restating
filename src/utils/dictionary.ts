const MINI_DICT: Record<string, string> = {
  '재진술': '남이 말하거나 쓴 내용을 이해한 뒤, 나만의 말로 다시 풀어서 설명하는 것.',
  '생성형': '인공지능이 스스로 글, 그림, 소리 등을 새로 만들어 내는 성질.',
  '인공지능': '사람처럼 생각하고 배우며 문제를 해결하도록 만든 컴퓨터 기술.',
  '핵심어': '글이나 이야기에서 가장 중요한 뜻을 담고 있는 중심 낱말.',
  '요약': '긴 글이나 이야기의 중요한 내용만 짧게 추려 정리하는 것.',
  '광합성': '식물이 햇빛, 물, 이산화탄소를 이용해 스스로 양분을 만드는 과정.',
  '기후': '한 지역에서 오랜 기간에 걸쳐 나타나는 평균적인 날씨 상태.',
  '생태계': '생물과 그 생물을 둘러싼 환경이 서로 영향을 주고받으며 살아가는 체계.',
  '민주주의': '나라의 주인이 국민이며, 국민이 스스로 대표를 뽑아 나라를 다스리는 제도.',
  '마찰력': '두 물체가 맞닿아 움직일 때 그 움직임을 방해하는 힘.',
  '중력': '지구가 물체를 지구 중심 쪽으로 끌어당기는 힘.',
  '저작권': '글, 그림, 음악 등을 만든 사람이 자신의 작품에 대해 가지는 권리.',
  '정보': '관찰이나 측정을 통해 얻은 자료를 뜻이 있게 정리한 것.',
  '비판적': '어떤 사실이나 주장을 그대로 믿지 않고 옳고 그름을 따져 보는 태도.',
};

export function lookupWord(word: string): { found: boolean; meaning: string } {
  const clean = word.trim();
  if (!clean) {
    return { found: false, meaning: '찾고 싶은 단어를 입력해 주세요.' };
  }
  if (MINI_DICT[clean]) {
    return { found: true, meaning: MINI_DICT[clean] };
  }
  const partialKey = Object.keys(MINI_DICT).find(
    (k) => k.includes(clean) || clean.includes(k)
  );
  if (partialKey) {
    return {
      found: true,
      meaning: `[${partialKey}] ${MINI_DICT[partialKey]}`,
    };
  }
  return {
    found: false,
    meaning: `'${clean}'은(는) 내장 미니 사전에 없어요. 아래 '네이버 국어사전으로 찾기' 버튼을 눌러 바로 확인해 보세요!`,
  };
}
