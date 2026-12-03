// Hangeul Unicode decomposition, syllable builder, Romanizer (Alphabet), TTS audio & Mirinae-style Parser

const CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

const JUNGSEONG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'
];

const JONGSEONG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ',
  'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ',
  'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

const CHO_ROM = [
  'g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp',
  's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'
];

const JUNG_ROM = [
  'a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa',
  'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'
];

const JONG_ROM = [
  '', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm',
  'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't',
  'ng', 't', 't', 'k', 't', 'p', 't'
];

export function composeSyllable(choChar, jungChar, jongChar = '') {
  const choIdx = CHOSEONG.indexOf(choChar);
  const jungIdx = JUNGSEONG.indexOf(jungChar);
  const jongIdx = jongChar ? JONGSEONG.indexOf(jongChar) : 0;
  if (choIdx < 0 || jungIdx < 0 || jongIdx < 0) return '';
  const code = 0xac00 + (choIdx * 21 + jungIdx) * 28 + jongIdx;
  return String.fromCharCode(code);
}

export function decomposeSyllable(char) {
  const code = char.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return null;
  const offset = code - 0xac00;
  const jongIdx = offset % 28;
  const jungIdx = ((offset - jongIdx) / 28) % 21;
  const choIdx = Math.floor((offset - jongIdx) / 28 / 21);
  return {
    cho: CHOSEONG[choIdx],
    jung: JUNGSEONG[jungIdx],
    jong: JONGSEONG[jongIdx],
    choIdx,
    jungIdx,
    jongIdx,
  };
}

// Revised Romanization with natural Korean liaison & nasalization rules
export function toRomanization(text) {
  if (!text) return '';
  const chars = Array.from(text);
  const syllables = chars.map((ch) => decomposeSyllable(ch));
  const out = [];

  for (let i = 0; i < chars.length; i++) {
    const cur = syllables[i];
    if (!cur) {
      out.push(chars[i]);
      continue;
    }

    let { choIdx, jungIdx, jongIdx } = cur;
    const prev = i > 0 ? syllables[i - 1] : null;
    const next = i + 1 < syllables.length ? syllables[i + 1] : null;

    // Liaison from previous syllable's final consonant onto current 'ㅇ' (choIdx === 11)
    let onset = CHO_ROM[choIdx];
    if (choIdx === 11 && prev && prev.jongIdx > 0) {
      const liaisonMap = {
        1: 'g', 2: 'kk', 3: 's', 4: 'n', 5: 'j', 6: 'n', 7: 'd',
        8: 'r', 9: 'g', 10: 'm', 11: 'b', 12: 's', 13: 't', 14: 'p',
        15: 'r', 16: 'm', 17: 'b', 18: 's', 19: 's', 20: 'ss',
        22: 'j', 23: 'ch', 24: 'k', 25: 't', 26: 'p', 27: ''
      };
      if (prev.jongIdx !== 21) {
        onset = liaisonMap[prev.jongIdx] || '';
      }
    }

    // Nasalization (ㅂ->m, ㄱ->ng, ㄷ->n before ㄴ/ㅁ)
    let coda = JONG_ROM[jongIdx];
    if (next) {
      // If next starts with ㅇ (11), coda moves to next syllable (except ㅇ = 21)
      if (next.choIdx === 11 && jongIdx !== 21 && jongIdx !== 0) {
        coda = '';
      } else if (next.choIdx === 2 || next.choIdx === 6) {
        // Next is ㄴ or ㅁ
        if ([17, 18, 26].includes(jongIdx)) coda = 'm';
        if ([1, 2, 3, 24].includes(jongIdx)) coda = 'ng';
        if ([7, 19, 20, 22, 23, 25, 27].includes(jongIdx)) coda = 'n';
      }
      // ㄹ + ㄹ -> ll
      if (jongIdx === 8 && next.choIdx === 5) {
        coda = 'l';
      }
    }

    if (prev && prev.jongIdx === 8 && choIdx === 5) {
      onset = 'l';
    }

    const vowel = JUNG_ROM[jungIdx];
    const sylRom = `${onset}${vowel}${coda}`;
    if (i > 0 && syllables[i - 1]) {
      out.push('-' + sylRom);
    } else {
      out.push(sylRom);
    }
  }

  return out.join('').replace(/\s+-/g, ' ');
}

// High-clarity Korean Audio TTS
export function speakKorean(text, rate = 0.95) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const clean = text.replace(/\[.*?\]/g, '').replace(/\(.*?\)/g, '').trim();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'ko-KR';
  utter.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const koVoice =
    voices.find((v) => v.lang.includes('ko') && (v.name.includes('Google') || v.name.includes('Yuna') || v.name.includes('Sora'))) ||
    voices.find((v) => v.lang.includes('ko'));
  if (koVoice) utter.voice = koVoice;
  window.speechSynthesis.speak(utter);
}

// Built-in Dictionary & Mirinae-style Morphological Sentence Analyzer
const MINI_DICT = {
  '저': { mean: 'tôi (khiêm nhường)', pos: 'Đại từ' },
  '나': { mean: 'tôi / tớ', pos: 'Đại từ' },
  '이름': { mean: 'tên', pos: 'Danh từ' },
  '학생': { mean: 'học sinh / sinh viên', pos: 'Danh từ' },
  '선생님': { mean: 'giáo viên', pos: 'Danh từ' },
  '회사원': { mean: 'nhân viên văn phòng', pos: 'Danh từ' },
  '한국': { mean: 'Hàn Quốc', pos: 'Danh từ' },
  '베트남': { mean: 'Việt Nam', pos: 'Danh từ' },
  '사람': { mean: 'người', pos: 'Danh từ' },
  '학교': { mean: 'trường học', pos: 'Danh từ' },
  '교실': { mean: 'phòng học', pos: 'Danh từ' },
  '도서관': { mean: 'thư viện', pos: 'Danh từ' },
  '식당': { mean: 'nhà ăn / quán ăn', pos: 'Danh từ' },
  '카페': { mean: 'quán cà phê', pos: 'Danh từ' },
  '책': { mean: 'sách', pos: 'Danh từ' },
  '가방': { mean: 'cặp sách / túi xách', pos: 'Danh từ' },
  '의자': { mean: 'cái ghế', pos: 'Danh từ' },
  '책상': { mean: 'cái bàn học', pos: 'Danh từ' },
  '오늘': { mean: 'hôm nay', pos: 'Danh từ' },
  '내일': { mean: 'ngày mai', pos: 'Danh từ' },
  '어제': { mean: 'hôm qua', pos: 'Danh từ' },
  '주말': { mean: 'cuối tuần', pos: 'Danh từ' },
  '친구': { mean: 'bạn bè', pos: 'Danh từ' },
  '가족': { mean: 'gia đình', pos: 'Danh từ' },
  '어머니': { mean: 'mẹ', pos: 'Danh từ' },
  '아버지': { mean: 'bố', pos: 'Danh từ' },
  '음식': { mean: 'món ăn / thức ăn', pos: 'Danh từ' },
  '불고기': { mean: 'thịt nướng Bulgogi', pos: 'Danh từ' },
  '비빔밥': { mean: 'cơm trộn Bibimbap', pos: 'Danh từ' },
  '김치': { mean: 'kim chi', pos: 'Danh từ' },
  '커피': { mean: 'cà phê', pos: 'Danh từ' },
  '물': { mean: 'nước', pos: 'Danh từ' },
  '날씨': { mean: 'thời tiết', pos: 'Danh từ' },
  '집': { mean: 'nhà', pos: 'Danh từ' },
  '시간': { mean: 'thời gian / tiếng', pos: 'Danh từ' },
  '영화': { mean: 'phim', pos: 'Danh từ' },
  '음악': { mean: 'âm nhạc', pos: 'Danh từ' },
  '운동': { mean: 'thể thao / vận động', pos: 'Danh từ' },
  '지하철': { mean: 'tàu điện ngầm', pos: 'Danh từ' },
  '버스': { mean: 'xe buýt', pos: 'Danh từ' },
  '한국어': { mean: 'tiếng Hàn', pos: 'Danh từ' },
  '공부': { mean: 'việc học', pos: 'Danh từ' },
  '사과': { mean: 'quả táo', pos: 'Danh từ' },
  '얼마': { mean: 'bao nhiêu (tiền)', pos: 'Từ để hỏi' },
  '어디': { mean: 'ở đâu', pos: 'Từ để hỏi' },
  '무엇': { mean: 'cái gì', pos: 'Từ để hỏi' },
  '뭐': { mean: 'cái gì (nói tắt)', pos: 'Từ để hỏi' },
  '누구': { mean: 'ai', pos: 'Từ để hỏi' },
  '언제': { mean: 'khi nào', pos: 'Từ để hỏi' },
  '안녕하세요': { mean: 'Xin chào (lịch sự)', pos: 'Chào hỏi' },
  '감사합니다': { mean: 'Cảm ơn (trang trọng)', pos: 'Chào hỏi' },
  '죄송합니다': { mean: 'Xin lỗi (trang trọng)', pos: 'Chào hỏi' },
  '네': { mean: 'Vâng / Dạ', pos: 'Cảm thán' },
  '아니요': { mean: 'Không', pos: 'Cảm thán' },
  '아주': { mean: 'rất', pos: 'Phó từ' },
  '너무': { mean: 'quá / rất', pos: 'Phó từ' },
  '정말': { mean: 'thật sự', pos: 'Phó từ' },
  '많이': { mean: 'nhiều', pos: 'Phó từ' },
  '같이': { mean: 'cùng nhau', pos: 'Phó từ' },
};

const PARTICLES = [
  { suffix: '에서는', tag: 'Tiểu từ nơi chốn + nhấn mạnh', mean: 'tại / ở (nơi diễn ra hành động)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '에게서', tag: 'Tiểu từ xuất phát', mean: 'từ (ai đó)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '한테서', tag: 'Tiểu từ xuất phát (khẩu ngữ)', mean: 'từ (ai đó)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '에서', tag: 'Tiểu từ địa điểm / xuất phát', mean: 'ở / tại (nơi hành động) hoặc từ', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '에게', tag: 'Tiểu từ đối tượng', mean: 'cho / đến (ai đó)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '한테', tag: 'Tiểu từ đối tượng (khẩu ngữ)', mean: 'cho / đến (ai đó)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '으로', tag: 'Tiểu từ phương hướng / phương tiện', mean: 'về phía / bằng (phương tiện)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '하고', tag: 'Tiểu từ liên kết', mean: 'và / với', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '부터', tag: 'Tiểu từ khởi điểm', mean: 'từ (mốc thời gian)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '까지', tag: 'Tiểu từ giới hạn', mean: 'đến / tới', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '은', tag: 'Tiểu từ chủ đề (có patchim)', mean: 'thì / là (đánh dấu chủ đề)', color: 'bg-sky-100 text-sky-800 border-sky-300' },
  { suffix: '는', tag: 'Tiểu từ chủ đề (không patchim)', mean: 'thì / là (đánh dấu chủ đề)', color: 'bg-sky-100 text-sky-800 border-sky-300' },
  { suffix: '이', tag: 'Tiểu từ chủ ngữ (có patchim)', mean: '(đánh dấu chủ ngữ)', color: 'bg-sky-100 text-sky-800 border-sky-300' },
  { suffix: '가', tag: 'Tiểu từ chủ ngữ (không patchim)', mean: '(đánh dấu chủ ngữ)', color: 'bg-sky-100 text-sky-800 border-sky-300' },
  { suffix: '을', tag: 'Tiểu từ tân ngữ (có patchim)', mean: '(đánh dấu tân ngữ chịu tác động)', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { suffix: '를', tag: 'Tiểu từ tân ngữ (không patchim)', mean: '(đánh dấu tân ngữ chịu tác động)', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { suffix: '에', tag: 'Tiểu từ thời gian / địa điểm tĩnh', mean: 'vào lúc / ở / đến', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '와', tag: 'Tiểu từ liên kết', mean: 'và / với', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '과', tag: 'Tiểu từ liên kết', mean: 'và / với', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { suffix: '도', tag: 'Tiểu từ bổ sung', mean: 'cũng', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  { suffix: '의', tag: 'Tiểu từ sở hữu', mean: 'của', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  { suffix: '로', tag: 'Tiểu từ phương hướng / phương tiện', mean: 'về phía / bằng (phương tiện)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
];

const ENDINGS = [
  { suffix: '을 거예요', tag: 'Đuôi thì tương lai', mean: 'sẽ ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: 'ㄹ 거예요', tag: 'Đuôi thì tương lai', mean: 'sẽ ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '고 싶어요', tag: 'Đuôi mong muốn', mean: 'muốn ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '고 있습니다', tag: 'Đuôi tiếp diễn trang trọng', mean: 'đang ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '고 있어요', tag: 'Đuôi tiếp diễn thân mật', mean: 'đang ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '았습니다', tag: 'Đuôi thì quá khứ trang trọng', mean: 'đã ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '었습니다', tag: 'Đuôi thì quá khứ trang trọng', mean: 'đã ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '했습니다', tag: 'Đuôi thì quá khứ trang trọng', mean: 'đã làm ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '았어요', tag: 'Đuôi thì quá khứ lịch sự', mean: 'đã ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '었어요', tag: 'Đuôi thì quá khứ lịch sự', mean: 'đã ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '했어요', tag: 'Đuôi thì quá khứ lịch sự', mean: 'đã làm ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '으세요', tag: 'Đuôi mệnh lệnh / kính ngữ', mean: 'hãy / xin vui lòng ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '세요', tag: 'Đuôi mệnh lệnh / kính ngữ', mean: 'hãy / xin vui lòng ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '이에요', tag: 'Đuôi định danh (có patchim)', mean: 'là ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '예요', tag: 'Đuôi định danh (không patchim)', mean: 'là ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '입니다', tag: 'Đuôi định danh trang trọng', mean: 'là ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '입니까', tag: 'Đuôi nghi vấn trang trọng', mean: 'có phải là ... không?', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '습니다', tag: 'Đuôi trần thuật trang trọng', mean: '(kết thúc câu trang trọng)', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '습니까', tag: 'Đuôi nghi vấn trang trọng', mean: '... phải không? (câu hỏi)', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: 'ㅂ니다', tag: 'Đuôi trần thuật trang trọng', mean: '(kết thúc câu trang trọng)', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '아요', tag: 'Đuôi lịch sự thân mật (아/오)', mean: '(kết thúc câu lịch sự)', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '어요', tag: 'Đuôi lịch sự thân mật', mean: '(kết thúc câu lịch sự)', color: 'bg-rose-100 text-rose-800 border-rose-300' },
  { suffix: '해요', tag: 'Đuôi lịch sự của 하다', mean: 'làm / thực hiện ...', color: 'bg-rose-100 text-rose-800 border-rose-300' },
];

export function analyzeKoreanSentence(sentence) {
  const clean = sentence.trim();
  const tokens = clean.split(/\s+/);
  const parsedTokens = tokens.map((raw) => {
    const punctMatch = raw.match(/([.?!,]+)$/);
    const punct = punctMatch ? punctMatch[1] : '';
    const word = punct ? raw.slice(0, -punct.length) : raw;
    const rom = toRomanization(word);

    if (MINI_DICT[word]) {
      return {
        raw,
        word,
        rom,
        parts: [
          {
            text: word,
            rom,
            tag: MINI_DICT[word].pos,
            mean: MINI_DICT[word].mean,
            color: 'bg-indigo-100 text-indigo-800 border-indigo-300',
          },
        ],
      };
    }

    // Try matching endings first
    for (const end of ENDINGS) {
      if (word.endsWith(end.suffix) && word.length > end.suffix.length) {
        const stem = word.slice(0, -end.suffix.length);
        const dictHit = MINI_DICT[stem];
        return {
          raw,
          word,
          rom,
          parts: [
            {
              text: stem,
              rom: toRomanization(stem),
              tag: dictHit ? dictHit.pos : 'Gốc động/tính từ hoặc danh từ',
              mean: dictHit ? dictHit.mean : `Gốc từ "${stem}"`,
              color: 'bg-indigo-100 text-indigo-800 border-indigo-300',
            },
            {
              text: '-' + end.suffix,
              rom: toRomanization(end.suffix),
              tag: end.tag,
              mean: end.mean,
              color: end.color,
            },
          ],
        };
      }
    }

    // Try matching particles
    for (const p of PARTICLES) {
      if (word.endsWith(p.suffix) && word.length > p.suffix.length) {
        const stem = word.slice(0, -p.suffix.length);
        const dictHit = MINI_DICT[stem];
        return {
          raw,
          word,
          rom,
          parts: [
            {
              text: stem,
              rom: toRomanization(stem),
              tag: dictHit ? dictHit.pos : 'Danh từ / Đại từ',
              mean: dictHit ? dictHit.mean : `Từ "${stem}"`,
              color: 'bg-indigo-100 text-indigo-800 border-indigo-300',
            },
            {
              text: '-' + p.suffix,
              rom: toRomanization(p.suffix),
              tag: p.tag,
              mean: p.mean,
              color: p.color,
            },
          ],
        };
      }
    }

    return {
      raw,
      word,
      rom,
      parts: [
        {
          text: word,
          rom,
          tag: 'Từ vựng / Cụm từ',
          mean: 'Từ vựng tiếng Hàn (bấm nghe để luyện phát âm)',
          color: 'bg-slate-100 text-slate-800 border-slate-300',
        },
      ],
    };
  });

  const literalMeaning = parsedTokens
    .map((t) => t.parts.map((p) => p.mean).join(' + '))
    .join(' | ');

  return {
    sentence: clean,
    romanization: toRomanization(clean),
    tokens: parsedTokens,
    summary: literalMeaning,
  };
}
