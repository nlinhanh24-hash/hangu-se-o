```jsx
import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Volume2,
  Users,
  Sparkles,
  Mic,
  Award,
  CheckCircle2,
  Circle,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Bookmark,
  AlertTriangle,
  Layers,
  HelpCircle,
  Cloud,
  CloudOff,
  Edit3,
  Eye,
  EyeOff,
  Key,
  Trophy,
  Menu,
  X,
  ArrowRightLeft,
  CheckSquare,
  Lightbulb,
} from 'lucide-react';
import {
  ensureAuth,
  loginWithGoogle,
  logoutUser,
  subscribeProfile,
  saveProfileCloud,
} from './firebase';
import {
  composeSyllable,
  toRomanization,
  speakKorean,
  analyzeKoreanSentence,
} from './koreanUtils';
import {
  HANGEUL_DATA,
  LESSONS,
  TEUIDA_SCENARIOS,
  SEJONG_TEST_QUESTIONS,
  CHEAT_SHEET_DATA,
} from './curriculumData';

const DEFAULT_PROFILE_DATA = (id, defaultName) => ({
  id,
  name: defaultName,
  completedLessons: [],
  vocabStatus: {},
  exerciseScores: {},
  savedWords: [],
  mistakeBank: [],
  sejongHistory: [],
  speakingCompleted: [],
  updatedAt: Date.now(),
});

function KoBlock({ ko, rom, vi, showHelper, size = 'md', inline = false }) {
  const computedRom = rom || toRomanization(ko);
  const textClasses =
    size === 'xl'
      ? 'text-2xl sm:text-3xl font-bold'
      : size === 'lg'
      ? 'text-lg sm:text-xl font-bold'
      : size === 'sm'
      ? 'text-sm font-semibold'
      : 'text-base font-bold';

  if (inline) {
    return (
      <span className="inline-flex flex-col align-top">
        <span className="inline-flex items-center gap-1.5 font-kr font-bold text-slate-900">
          <span>{ko}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              speakKorean(ko, 0.95);
            }}
            title="Nghe phát âm chuẩn"
            className="p-1 rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </span>
        {showHelper && (
          <>
            {computedRom && (
              <span className="text-xs font-medium text-indigo-600">
                [{computedRom}]
              </span>
            )}
            {vi && <span className="text-xs text-slate-600">{vi}</span>}
          </>
        )}
      </span>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-start gap-2 flex-wrap">
        <span className={`font-kr text-slate-900 leading-snug ${textClasses}`}>
          {ko}
        </span>
        <div className="inline-flex items-center gap-1 shrink-0 mt-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              speakKorean(ko, 0.95);
            }}
            title="Nghe tốc độ chuẩn"
            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition"
          >
            <Volume2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              speakKorean(ko, 0.65);
            }}
            title="Nghe chậm 0.65x để bắt từng âm"
            className="px-1.5 py-1 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 text-[11px] font-semibold transition"
          >
            0.65x
          </button>
        </div>
      </div>
      {showHelper && (
        <div className="space-y-0.5 pl-0.5">
          {computedRom && (
            <p className="text-xs sm:text-sm font-medium text-indigo-600">
              🔤 {computedRom}
            </p>
          )}
          {vi && (
            <p className="text-xs sm:text-sm text-slate-600">
              🇻🇳 {vi}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [activeUserId, setActiveUserId] = useState(() => localStorage.getItem('hf_active_user') || 'user1');
  const [profiles, setProfiles] = useState(() => ({
    user1: JSON.parse(localStorage.getItem('hf_profile_user1') || 'null') || DEFAULT_PROFILE_DATA('user1', 'Học viên 1 (Linh Anh)'),
    user2: JSON.parse(localStorage.getItem('hf_profile_user2') || 'null') || DEFAULT_PROFILE_DATA('user2', 'Học viên 2 (Bạn đồng hành)'),
  }));
  const [cloudConnected, setCloudConnected] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [editingName, setEditingName] = useState(false);
  const [tempName, setTempName] = useState('');

  const [showHelper, setShowHelper] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedLessonId, setSelectedLessonId] = useState(1);
  const [lessonSubTab, setLessonSubTab] = useState('grammar'); // Default to upgraded grammar view
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Optional Gemini API key
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('hf_gemini_key') || '');
  const [showApiModal, setShowApiModal] = useState(false);

  // Hangeul Syllable Builder state
  const [cho, setCho] = useState('ㅎ');
  const [jung, setJung] = useState('ㅏ');
  const [jong, setJong] = useState('ㄴ');

  // Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Conjugation inputs
  const [conjInputs, setConjInputs] = useState({});
  const [conjChecked, setConjChecked] = useState(false);

  // Grammar AI Deep Dive & Instant Sentence Check states
  const [grammarAiExplain, setGrammarAiExplain] = useState({});
  const [grammarAiLoading, setGrammarAiLoading] = useState({});
  const [grammarPracticeInputs, setGrammarPracticeInputs] = useState({});
  const [grammarPracticeResults, setGrammarPracticeResults] = useState({});
  const [grammarPracticeLoading, setGrammarPracticeLoading] = useState({});

  // Language Reactor clicked word popup
  const [inspectedWord, setInspectedWord] = useState(null);

  // Workbook quiz state
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Writing state
  const [writingText, setWritingText] = useState('');
  const [writingFeedback, setWritingFeedback] = useState(null);
  const [writingLoading, setWritingLoading] = useState(false);

  // Mirinae Parser state
  const [mirinaeInput, setMirinaeInput] = useState('저는 도서관에서 한국어를 열심히 공부하고 있어요.');
  const [mirinaeResult, setMirinaeResult] = useState(() =>
    analyzeKoreanSentence('저는 도서관에서 한국어를 열심히 공부하고 있어요.')
  );
  const [mirinaeAiNote, setMirinaeAiNote] = useState('');
  const [mirinaeLoading, setMirinaeLoading] = useState(false);

  // Teuida Roleplay state
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [chatHistory, setChatHistory] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [speechFeedback, setSpeechFeedback] = useState(null);
  const [teuidaSelectedWord, setTeuidaSelectedWord] = useState(null);
  const [teuidaAiExplain, setTeuidaAiExplain] = useState({});
  const [teuidaAiLoading, setTeuidaAiLoading] = useState({});

  // King Sejong Level Test state
  const [sejongStarted, setSejongStarted] = useState(false);
  const [sejongAnswers, setSejongAnswers] = useState({});
  const [sejongSubmitted, setSejongSubmitted] = useState(false);
  const [sejongSecondsLeft, setSejongSecondsLeft] = useState(600);

  const currentProfile = profiles[activeUserId] || DEFAULT_PROFILE_DATA(activeUserId, 'Học viên');
  const selectedLesson = LESSONS.find((l) => l.id === selectedLessonId) || LESSONS[0];

  useEffect(() => {
    let unsub1 = () => {};
    let unsub2 = () => {};

    ensureAuth().then((user) => {
      setAuthUser(user);
      unsub1 = subscribeProfile('user1', (data, ok) => {
        setCloudConnected(ok);
        if (data) {
          setProfiles((prev) => {
            const merged = { ...DEFAULT_PROFILE_DATA('user1', 'Học viên 1 (Linh Anh)'), ...data };
            localStorage.setItem('hf_profile_user1', JSON.stringify(merged));
            return { ...prev, user1: merged };
          });
        }
      });
      unsub2 = subscribeProfile('user2', (data, ok) => {
        setCloudConnected(ok);
        if (data) {
          setProfiles((prev) => {
            const merged = { ...DEFAULT_PROFILE_DATA('user2', 'Học viên 2 (Bạn đồng hành)'), ...data };
            localStorage.setItem('hf_profile_user2', JSON.stringify(merged));
            return { ...prev, user2: merged };
          });
        }
      });
    });

    return () => {
      unsub1();
      unsub2();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('hf_active_user', activeUserId);
  }, [activeUserId]);

  useEffect(() => {
    if (!sejongStarted || sejongSubmitted) return;
    const timer = setInterval(() => {
      setSejongSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitSejong();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [sejongStarted, sejongSubmitted]);

  const updateActiveProfile = async (updater) => {
    setProfiles((prev) => {
      const cur = prev[activeUserId];
      const next = typeof updater === 'function' ? updater(cur) : { ...cur, ...updater };
      localStorage.setItem(`hf_profile_${activeUserId}`, JSON.stringify(next));
      saveProfileCloud(activeUserId, next);
      return { ...prev, [activeUserId]: next };
    });
  };

  const toggleLessonComplete = (lessonId) => {
    updateActiveProfile((cur) => {
      const exists = cur.completedLessons.includes(lessonId);
      const completedLessons = exists
        ? cur.completedLessons.filter((id) => id !== lessonId)
        : [...cur.completedLessons, lessonId];
      return { ...cur, completedLessons };
    });
  };

  const setWordMastery = (ko, status) => {
    updateActiveProfile((cur) => ({
      ...cur,
      vocabStatus: { ...cur.vocabStatus, [ko]: status },
    }));
  };

  const saveWordToNotebook = (wordObj) => {
    updateActiveProfile((cur) => {
      if (cur.savedWords.some((w) => w.ko === wordObj.ko)) return cur;
      return { ...cur, savedWords: [wordObj, ...cur.savedWords] };
    });
  };

  const removeSavedWord = (ko) => {
    updateActiveProfile((cur) => ({
      ...cur,
      savedWords: cur.savedWords.filter((w) => w.ko !== ko),
    }));
  };

  const selectLesson = (id) => {
    setSelectedLessonId(id);
    setCardIndex(0);
    setCardFlipped(false);
    setConjInputs({});
    setConjChecked(false);
    setGrammarAiExplain({});
    setGrammarPracticeInputs({});
    setGrammarPracticeResults({});
    setInspectedWord(null);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setWritingText('');
    setWritingFeedback(null);
    setActiveTab('lessons');
    setMobileMenuOpen(false);
  };

  // Call Gemini helper with specialized Vietnamese Korean-tutor System Prompt
  const callGeminiTutor = async (userPrompt) => {
    if (!geminiApiKey.trim()) return null;
    const resp = await fetch(
      `[https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$](https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$){geminiApiKey.trim()}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'Bạn là gia sư tiếng Hàn chuyên dạy người Việt mất gốc theo tư duy cầm tay chỉ việc, tránh thuật ngữ hàn lâm. Luôn trình bày rõ ràng bằng tiếng Việt, kèm phiên âm Alphabet dễ đọc và nghĩa tiếng Việt sát đời sống.',
              },
            ],
          },
          contents: [{ parts: [{ text: userPrompt }] }],
        }),
      }
    );
    const data = await resp.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  };

  // Explain grammar deeply for beginners
  const handleExplainGrammarDeep = async (idx, g) => {
    const key = `${selectedLesson.id}_${idx}`;
    if (!geminiApiKey.trim()) {
      setGrammarAiExplain((prev) => ({
        ...prev,
        [key]:
          '💡 Bạn chưa nhập Gemini API Key ở góc dưới bên trái nên hệ thống đang hiển thị bản phân tích Cầm tay chỉ việc 4 bước tích hợp sẵn ở trên. Nếu muốn AI sinh thêm 3 ví dụ tình huống mới và giải đáp thêm, hãy bấm "Gemini AI Key (Tùy chọn)" ở thanh menu bên trái để dán key miễn phí nhé!',
      }));
      return;
    }
    setGrammarAiLoading((prev) => ({ ...prev, [key]: true }));
    try {
      const prompt = `Giải thích cặn kẽ cấu trúc tiếng Hàn "${g.pattern}" (${g.meaning}) cho người Việt mất gốc theo đúng 4 mục:
1) Bản chất & dịch thoát nghĩa tự nhiên trong đời sống
2) Tách từ & quy tắc chia từng bước một
3) So sánh ngắn gọn với ngữ pháp dễ nhầm nhất
4) 3 ví dụ giao tiếp đời thường (mỗi ví dụ ghi rõ: Câu tiếng Hàn | Phiên âm Alphabet | Nghĩa tiếng Việt).`;
      const text = await callGeminiTutor(prompt);
      setGrammarAiExplain((prev) => ({ ...prev, [key]: text || 'Không nhận được phản hồi từ AI.' }));
    } catch {
      setGrammarAiExplain((prev) => ({ ...prev, [key]: 'Lỗi kết nối Gemini API. Hãy kiểm tra lại API Key của bạn.' }));
    }
    setGrammarAiLoading((prev) => ({ ...prev, [key]: false }));
  };

  // Instant sentence practice checker per grammar point
  const handleCheckGrammarSentence = async (idx, g) => {
    const key = `${selectedLesson.id}_${idx}`;
    const sentence = (grammarPracticeInputs[key] || '').trim();
    if (!sentence) return;

    const kw = g.practiceKeyword || '';
    const hasKw = !kw || sentence.includes(kw);
    const rom = toRomanization(sentence);

    if (!geminiApiKey.trim()) {
      setGrammarPracticeResults((prev) => ({
        ...prev,
        [key]: {
          rom,
          feedback: hasKw
            ? `✅ Đã nhận diện đúng dấu hiệu ngữ pháp "${kw}" trong câu của bạn! Phiên âm đọc: [${rom}]. (Gắn thêm Gemini API Key ở menu trái nếu muốn AI chấm chi tiết từng tiểu từ 은/는, 이/가, 을/를).`
            : `⚠️ Trong câu của bạn chưa thấy xuất hiện phần đuôi/từ khóa "${kw}" của mẫu ${g.pattern}. Hãy kiểm tra lại cách chia và thử lại nhé!`,
        },
      }));
      return;
    }

    setGrammarPracticeLoading((prev) => ({ ...prev, [key]: true }));
    try {
      const prompt = `Học viên Việt Nam đang luyện đặt câu với ngữ pháp "${g.pattern}" (${g.meaning}).
Câu học viên viết: "${sentence}"
Hãy chấm lỗi tức thì theo 3 ý ngắn gọn:
1) Đúng/Sai ngữ pháp & chính tả (nếu sai chỉ rõ sai ở tiểu từ 은/는, 이/가, 을/를 hay chia đuôi)
2) Câu sửa lại chuẩn tự nhiên như người Hàn (kèm phiên âm Alphabet và nghĩa tiếng Việt)
3) Một lời khen hoặc mẹo nhớ nhanh.`;
      const text = await callGeminiTutor(prompt);
      setGrammarPracticeResults((prev) => ({
        ...prev,
        [key]: { rom, feedback: text },
      }));
    } catch {
      setGrammarPracticeResults((prev) => ({
        ...prev,
        [key]: { rom, feedback: 'Lỗi gọi AI chấm câu. Kiểm tra lại Gemini API Key.' },
      }));
    }
    setGrammarPracticeLoading((prev) => ({ ...prev, [key]: false }));
  };

  // Workbook submission
  const handleSubmitWorkbook = () => {
    let correct = 0;
    const newMistakes = [];
    selectedLesson.exercises.forEach((ex, idx) => {
      if (quizAnswers[idx] === ex.ans) {
        correct += 1;
      } else {
        newMistakes.push({
          lessonId: selectedLesson.id,
          q: ex.q,
          qRom: ex.qRom,
          qVi: ex.qVi,
          correctAns: ex.options[ex.ans],
          explain: ex.explain,
        });
      }
    });
    const pct = Math.round((correct / selectedLesson.exercises.length) * 100);
    setQuizSubmitted(true);
    updateActiveProfile((cur) => ({
      ...cur,
      exerciseScores: { ...cur.exerciseScores, [selectedLesson.id]: pct },
      mistakeBank: [...newMistakes, ...cur.mistakeBank.filter((m) => m.lessonId !== selectedLesson.id)],
    }));
  };

  // Writing grading
  const handleGradeWriting = async () => {
    if (!writingText.trim()) return;
    setWritingLoading(true);
    const mustHave = selectedLesson.writingPrompt.mustHave || [];
    const matched = mustHave.filter((kw) => writingText.includes(kw));
    const missing = mustHave.filter((kw) => !writingText.includes(kw));
    const rom = toRomanization(writingText);

    let aiDetail = '';
    if (geminiApiKey.trim()) {
      try {
        aiDetail = await callGeminiTutor(
          `Chấm đoạn văn tiếng Hàn Sơ cấp 1 theo đề bài: "${selectedLesson.writingPrompt.vi}".
Bài viết học viên: "${writingText}"
Trả lời ngắn gọn: 1) Sửa lỗi chính tả, khoảng cách (띄어쓰기) và tiểu từ 은/는, 이/가, 을/를; 2) Viết lại bản hoàn chỉnh tự nhiên kèm phiên âm Alphabet & nghĩa tiếng Việt.`
        );
      } catch (e) {
        console.warn('Gemini writing API fallback:', e);
      }
    }

    const baseScore = Math.min(
      100,
      Math.round(60 + (matched.length / Math.max(1, mustHave.length)) * 30 + (writingText.length > 25 ? 10 : 0))
    );

    setWritingFeedback({
      score: baseScore,
      rom,
      matched,
      missing,
      aiDetail,
    });
    setWritingLoading(false);
  };

  // Mirinae Parser runner
  const handleRunMirinae = async (textOverride) => {
    const target = (textOverride ?? mirinaeInput).trim();
    if (!target) return;
    setMirinaeInput(target);
    const parsed = analyzeKoreanSentence(target);
    setMirinaeResult(parsed);
    setMirinaeAiNote('');

    if (geminiApiKey.trim()) {
      setMirinaeLoading(true);
      try {
        const note = await callGeminiTutor(
          `Phân tích câu tiếng Hàn "${target}" cho người Việt mới học: 1) Dịch thoát nghĩa tự nhiên; 2) Giải thích cấu trúc ngữ pháp và tiểu từ trong câu.`
        );
        setMirinaeAiNote(note || '');
      } catch (e) {
        console.warn(e);
      }
      setMirinaeLoading(false);
    }
  };

  // Teuida Roleplay helpers
  const activeScenario = TEUIDA_SCENARIOS[scenarioIdx] || TEUIDA_SCENARIOS[0];
  const currentTurn = activeScenario.turns[turnIdx];

  const startScenario = (idx) => {
    setScenarioIdx(idx);
    setTurnIdx(0);
    setSpeechFeedback(null);
    setTeuidaSelectedWord(null);
    setTeuidaAiExplain({});
    const first = TEUIDA_SCENARIOS[idx].turns[0];
    setChatHistory([
      {
        role: 'ai',
        ko: first.aiKo,
        rom: first.aiRom,
        vi: first.aiVi,
        words: first.words || [],
      },
    ]);
    speakKorean(first.aiKo, 0.95);
  };

  useEffect(() => {
    if (activeTab === 'teuida' && chatHistory.length === 0) {
      startScenario(0);
    }
  }, [activeTab]);

  const handleSelectRoleplayChoice = (choice) => {
    const nextHistory = [
      ...chatHistory,
      {
        role: 'user',
        ko: choice.ko,
        rom: choice.rom,
        vi: choice.vi,
        words: choice.words || [],
      },
    ];
    const nextTurnIdx = turnIdx + 1;
    if (nextTurnIdx < activeScenario.turns.length) {
      const nextTurn = activeScenario.turns[nextTurnIdx];
      nextHistory.push({
        role: 'ai',
        ko: nextTurn.aiKo,
        rom: nextTurn.aiRom,
        vi: nextTurn.aiVi,
        words: nextTurn.words || [],
      });
      setTurnIdx(nextTurnIdx);
      speakKorean(nextTurn.aiKo, 0.95);
    } else {
      nextHistory.push({
        role: 'ai',
        ko: '참 잘했어요! 대화를 완벽하게 마쳤습니다.',
        rom: 'cham jal-hae-sseo-yo! dae-hwa-reul wan-byeok-ha-ge ma-chyeot-sseum-ni-da.',
        vi: 'Bạn làm tốt lắm! Bạn đã hoàn thành xuất sắc đoạn hội thoại.',
        words: [
          { w: '참 잘했어요!', root: '참 + 잘하다 + 았어요', rom: 'cham jal-hae-sseo-yo', vi: 'Làm tốt lắm!' },
          { w: '완벽하게', root: '완벽하다 + 게', rom: 'wan-byeok-ha-ge', vi: 'một cách hoàn hảo' },
        ],
      });
      speakKorean('참 잘했어요!', 0.95);
      updateActiveProfile((cur) => ({
        ...cur,
        speakingCompleted: Array.from(new Set([...cur.speakingCompleted, activeScenario.id])),
      }));
    }
    setChatHistory(nextHistory);
    setSpeechFeedback(null);
  };

  const handleExplainTeuidaSentence = async (msgIdx, koSentence) => {
    if (!geminiApiKey.trim()) {
      setTeuidaAiExplain((prev) => ({
        ...prev,
        [msgIdx]:
          '💡 Bấm trực tiếp vào từng ô từ màu trắng ngay phía trên để xem bóc tách từng chữ một! (Nếu muốn AI giải thích thêm sắc thái giao tiếp ngoài đời, hãy thêm Gemini API Key miễn phí ở menu bên trái).',
      }));
      return;
    }
    setTeuidaAiLoading((prev) => ({ ...prev, [msgIdx]: true }));
    try {
      const text = await callGeminiTutor(
        `Giải thích câu thoại tiếng Hàn "${koSentence}" cho người mới học: 1) Tách từng từ và tiểu từ; 2) Ngữ cảnh dùng câu này ở Hàn Quốc; 3) 2 cách nói biến thể khác ngắn gọn (kèm phiên âm Alphabet & nghĩa Việt).`
      );
      setTeuidaAiExplain((prev) => ({ ...prev, [msgIdx]: text }));
    } catch {
      setTeuidaAiExplain((prev) => ({ ...prev, [msgIdx]: 'Lỗi kết nối AI.' }));
    }
    setTeuidaAiLoading((prev) => ({ ...prev, [msgIdx]: false }));
  };

  const handleMicPractice = (expectedKo) => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechFeedback({
        ok: false,
        msg: 'Trình duyệt của bạn chưa hỗ trợ thu âm trực tiếp (hãy dùng Chrome/Edge trên máy tính hoặc Android).',
      });
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'ko-KR';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsListening(true);
    setSpeechFeedback(null);

    recognition.onresult = (event) => {
      const said = event.results[0][0].transcript;
      const cleanExpected = expectedKo.replace(/[?.!,\s]/g, '');
      const cleanSaid = said.replace(/[?.!,\s]/g, '');
      const match = cleanExpected === cleanSaid || cleanExpected.includes(cleanSaid) || cleanSaid.includes(cleanExpected);
      setSpeechFeedback({
        ok: match,
        said,
        rom: toRomanization(said),
        msg: match
          ? 'Phát âm chuẩn xác! Hệ thống nhận diện khớp câu mẫu.'
          : 'Hệ thống nghe được hơi khác một chút — bấm nghe lại câu mẫu và thử đọc chậm từng âm tiết nhé!',
      });
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setSpeechFeedback({
        ok: false,
        msg: 'Không thu được giọng nói. Kiểm tra quyền Micro trên trình duyệt và thử lại.',
      });
    };

    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  // King Sejong Level Test
  const handleSubmitSejong = () => {
    let correct = 0;
    SEJONG_TEST_QUESTIONS.forEach((q, idx) => {
      if (sejongAnswers[idx] === q.ans) correct += 1;
    });
    const pct = Math.round((correct / SEJONG_TEST_QUESTIONS.length) * 100);
    const level =
      pct >= 85
        ? 'Sơ cấp 1 Hoàn thiện (Sẵn sàng lên Sơ cấp 2 / B1)'
        : pct >= 60
        ? 'Sơ cấp 1 Trung bình (Đang đi đúng tiến độ)'
        : 'Sơ cấp 1 Nhập môn (Cần ôn chắc Hangeul & Bài 1–5)';
    setSejongSubmitted(true);
    updateActiveProfile((cur) => ({
      ...cur,
      sejongHistory: [
        {
          date: new Date().toLocaleDateString('vi-VN'),
          score: correct,
          total: SEJONG_TEST_QUESTIONS.length,
          pct,
          level,
        },
        ...cur.sejongHistory,
      ],
    }));
  };

  const getStats = (prof) => {
    const lessonsDone = prof.completedLessons?.length || 0;
    const masteredVocab = Object.values(prof.vocabStatus || {}).filter((s) => s === 'mastered').length;
    const bestSejong =
      prof.sejongHistory && prof.sejongHistory.length > 0
        ? Math.max(...prof.sejongHistory.map((h) => h.pct))
        : 0;
    const totalProgress = Math.min(100, Math.round((lessonsDone / 16) * 70 + (masteredVocab / 180) * 30));
    return { lessonsDone, masteredVocab, bestSejong, totalProgress };
  };

  const p1Stats = getStats(profiles.user1);
  const p2Stats = getStats(profiles.user2);
  const activeStats = getStats(currentProfile);
  const composedChar = composeSyllable(cho, jung, jong);

  const navItems = [
    { id: 'dashboard', label: 'Lộ trình 4 Tháng & 2 Học viên', icon: Users },
    { id: 'hangeul', label: 'Tuần 1: Hangeul & Phát âm', icon: Layers },
    { id: 'lessons', label: 'Giáo trình 15 Bài (Cầm tay chỉ việc)', icon: BookOpen },
    { id: 'mirinae', label: 'Phân tích câu (Mirinae AI)', icon: Sparkles },
    { id: 'teuida', label: 'Luyện nói phản xạ (Teuida)', icon: Mic },
    { id: 'sejong', label: 'Test Trình độ (King Sejong)', icon: Award },
    { id: 'notebook', label: 'Sổ tay Từ vựng & Câu sai', icon: Bookmark },
    { id: 'cheatsheet', label: 'Tra cứu Số đếm & Đơn vị', icon: HelpCircle },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-kr font-extrabold">
            한
          </div>
          <div>
            <h1 className="font-extrabold text-sm text-slate-900">HangeulFlow</h1>
            <p className="text-[11px] text-slate-500">{currentProfile.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHelper((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
              showHelper ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {showHelper ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Alphabet+Nghĩa
          </button>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="p-2 rounded-lg bg-slate-100 text-slate-700"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-40 block' : 'hidden'
        } lg:block lg:w-72 lg:shrink-0 bg-white border-r border-slate-200 overflow-y-auto`}
      >
        <div className="p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-kr font-extrabold text-xl shadow-sm">
                한
              </div>
              <div>
                <h1 className="font-extrabold text-base text-slate-900 leading-tight">
                  HangeulFlow
                </h1>
                <p className="text-xs text-slate-500">Tiếng Hàn Thực Chiến SC1</p>
              </div>
            </div>
            {mobileMenuOpen && (
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-1.5 rounded-lg bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* 2-User Switcher Card */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Chọn Hồ Sơ Học Viên
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  cloudConnected
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                }`}
              >
                {cloudConnected ? (
                  <>
                    <Cloud className="w-3 h-3" /> Cloud Sync
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3 h-3" /> Local
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {['user1', 'user2'].map((uid, idx) => {
                const prof = profiles[uid];
                const isSel = activeUserId === uid;
                return (
                  <button
                    key={uid}
                    onClick={() => {
                      setActiveUserId(uid);
                      setEditingName(false);
                    }}
                    className={`p-2.5 rounded-xl text-left transition border ${
                      isSel
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-[10px] opacity-80 font-semibold">
                      Người {idx + 1}
                    </div>
                    <div className="text-xs font-bold truncate mt-0.5">
                      {prof.name}
                    </div>
                  </button>
                );
              })}
            </div>

            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  placeholder="Nhập tên của bạn..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-indigo-300 focus:outline-none"
                />
                <button
                  onClick={() => {
                    if (tempName.trim()) {
                      updateActiveProfile({ name: tempName.trim() });
                    }
                    setEditingName(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                >
                  Lưu
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-200">
                <span className="truncate font-medium">
                  Đang học: <strong>{currentProfile.name}</strong>
                </span>
                <button
                  onClick={() => {
                    setTempName(currentProfile.name);
                    setEditingName(true);
                  }}
                  className="text-indigo-600 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <Edit3 className="w-3 h-3" /> Đổi tên
                </button>
              </div>
            )}
          </div>

          {/* Global Alphabet + Meaning Toggle */}
          <button
            onClick={() => setShowHelper((v) => !v)}
            className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between ${
              showHelper
                ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                : 'bg-slate-100 border-slate-200 text-slate-600'
            }`}
          >
            <div>
              <div className="text-xs font-bold">
                Phiên âm Alphabet & Nghĩa Việt
              </div>
              <div className="text-[11px] opacity-80">
                {showHelper ? 'ĐANG BẬT dưới mọi từ/câu' : 'ĐANG TẮT (chế độ tự nhớ)'}
              </div>
            </div>
            <span
              className={`px-2 py-1 rounded-lg text-[11px] font-extrabold ${
                showHelper ? 'bg-indigo-600 text-white' : 'bg-slate-300 text-slate-700'
              }`}
            >
              {showHelper ? 'BẬT' : 'TẮT'}
            </span>
          </button>

          {/* Navigation */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Optional Gemini API Key & Google Account */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <button
              onClick={() => setShowApiModal(true)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-amber-600" />
                Gemini AI Key (Tùy chọn)
              </span>
              <span className="text-[11px] text-emerald-600 font-bold">
                {geminiApiKey ? 'Đã gắn' : 'Thêm'}
              </span>
            </button>

            {authUser && !authUser.isAnonymous ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 text-xs text-emerald-800">
                <span className="truncate">{authUser.email}</span>
                <button onClick={logoutUser} className="underline font-semibold ml-2">
                  Thoát
                </button>
              </div>
            ) : (
              <button
                onClick={() => loginWithGoogle().catch(() => {})}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold transition"
              >
                Liên kết tài khoản Google
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 rounded-3xl p-6 sm:p-8 text-white shadow-md">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
                    Lộ trình 4 Tháng (16 Tuần) • Chế độ Cầm Tay Chỉ Việc Cho Người Mất Gốc
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold">
                    Xin chào, {currentProfile.name}!
                  </h2>
                  <p className="text-sm text-indigo-100 max-w-2xl">
                    Mỗi điểm ngữ pháp đã được mổ xẻ sẵn <strong>Bản chất thực tế + Quy tắc chia 3 bước + Bảng so sánh cặp dễ nhầm + Bẫy lỗi sai của người Việt</strong> kèm hội thoại Teuida bóc tách từng chữ.
                  </p>
                </div>
                <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-4 min-w-[180px] text-center">
                  <div className="text-3xl font-extrabold">{activeStats.totalProgress}%</div>
                  <div className="text-xs text-indigo-100 mt-1">Tiến độ hoàn thành</div>
                </div>
              </div>
            </div>

            {/* 2-Learner Side-by-Side Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { uid: 'user1', prof: profiles.user1, stats: p1Stats, badge: 'Hồ sơ 1' },
                { uid: 'user2', prof: profiles.user2, stats: p2Stats, badge: 'Hồ sơ 2' },
              ].map((item) => {
                const isCurrent = activeUserId === item.uid;
                return (
                  <div
                    key={item.uid}
                    onClick={() => setActiveUserId(item.uid)}
                    className={`cursor-pointer rounded-2xl p-5 border transition ${
                      isCurrent
                        ? 'bg-white border-indigo-500 ring-2 ring-indigo-100 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <span className="text-[11px] font-bold uppercase text-indigo-600">
                          {item.badge} {isCurrent && '• Đang chọn'}
                        </span>
                        <h3 className="text-lg font-extrabold text-slate-900">
                          {item.prof.name}
                        </h3>
                      </div>
                      <Trophy
                        className={`w-6 h-6 ${
                          item.stats.totalProgress >= 50 ? 'text-amber-500' : 'text-slate-300'
                        }`}
                      />
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mb-4">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all"
                        style={{ width: `${item.stats.totalProgress}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-50">
                        <div className="text-lg font-extrabold text-slate-900">
                          {item.stats.lessonsDone}/16
                        </div>
                        <div className="text-[11px] text-slate-500">Tuần đã xong</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50">
                        <div className="text-lg font-extrabold text-emerald-600">
                          {item.stats.masteredVocab}
                        </div>
                        <div className="text-[11px] text-slate-500">Từ đã thuộc</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50">
                        <div className="text-lg font-extrabold text-violet-600">
                          {item.stats.bestSejong}%
                        </div>
                        <div className="text-[11px] text-slate-500">Điểm Sejong</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 16-Week Roadmap Checklist */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Kế hoạch học tập 16 Tuần (4 Tháng) — {currentProfile.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Bấm vào từng tuần để vào bài học ngay, hoặc tích ô tròn để đánh dấu hoàn thành.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 hover:border-indigo-300 bg-slate-50/60 transition">
                  <div
                    onClick={() => setActiveTab('hangeul')}
                    className="cursor-pointer flex-1 pr-3"
                  >
                    <span className="text-[11px] font-bold text-indigo-600 uppercase">
                      Tuần 1 • Nhập môn
                    </span>
                    <div className="font-bold text-sm text-slate-900">
                      Bảng chữ cái Hangeul, Ghép vần & Quy tắc biến âm
                    </div>
                  </div>
                  <button
                    onClick={() => toggleLessonComplete(0)}
                    className="p-1.5 text-indigo-600 hover:scale-110 transition"
                    title="Đánh dấu hoàn thành Tuần 1"
                  >
                    {currentProfile.completedLessons.includes(0) ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    ) : (
                      <Circle className="w-6 h-6 text-slate-300" />
                    )}
                  </button>
                </div>

                {LESSONS.map((lesson) => {
                  const done = currentProfile.completedLessons.includes(lesson.id);
                  return (
                    <div
                      key={lesson.id}
                      className={`flex items-center justify-between p-4 rounded-2xl border transition ${
                        done
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-white border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div
                        onClick={() => selectLesson(lesson.id)}
                        className="cursor-pointer flex-1 pr-3"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-indigo-600 uppercase">
                            {lesson.week}
                          </span>
                          <span className="text-xs font-kr font-bold text-slate-500">
                            {lesson.title}
                          </span>
                        </div>
                        <div className="font-bold text-sm text-slate-900 mt-0.5">
                          {lesson.viTitle}
                        </div>
                      </div>
                      <button
                        onClick={() => toggleLessonComplete(lesson.id)}
                        className="p-1.5 hover:scale-110 transition"
                        title="Đánh dấu hoàn thành bài này"
                      >
                        {done ? (
                          <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                        ) : (
                          <Circle className="w-6 h-6 text-slate-300" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: WEEK 1 HANGEUL & PRONUNCIATION */}
        {activeTab === 'hangeul' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <div>
                <span className="text-xs font-bold uppercase text-indigo-600">Tuần 1 • Nền tảng</span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Công cụ Ghép Âm Tiết Hangeul Tương Tác
                </h2>
                <p className="text-sm text-slate-600">
                  Chọn 1 Phụ âm đầu + 1 Nguyên âm + 1 Patchim (tùy chọn) để xem cách ghép khối chữ Hàn, phiên âm Alphabet và nghe phát âm chuẩn.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                <div className="lg:col-span-2 space-y-4">
                  <div>
                    <div className="text-xs font-bold text-slate-700 mb-1.5">
                      1. Chọn Phụ âm đầu (초성):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'].map((c) => (
                        <button
                          key={c}
                          onClick={() => setCho(c)}
                          className={`w-9 h-9 rounded-xl font-kr font-bold text-base border transition ${
                            cho === c
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-slate-700 mb-1.5">
                      2. Chọn Nguyên âm (중성):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['ㅏ','ㅐ','ㅑ','ㅓ','ㅔ','ㅕ','ㅗ','ㅘ','ㅚ','ㅛ','ㅜ','ㅝ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'].map((v) => (
                        <button
                          key={v}
                          onClick={() => setJung(v)}
                          className={`w-9 h-9 rounded-xl font-kr font-bold text-base border transition ${
                            jung === v
                              ? 'bg-violet-600 text-white border-violet-600'
                              : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-violet-300'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-slate-700 mb-1.5">
                      3. Chọn Phụ âm cuối / Patchim (받침 - có thể bỏ trống):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['', 'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'].map((j) => (
                        <button
                          key={j || 'none'}
                          onClick={() => setJong(j)}
                          className={`px-3 h-9 rounded-xl font-kr font-bold text-sm border transition ${
                            jong === j
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          {j || 'Không có'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-indigo-50 border border-indigo-200 rounded-3xl p-6 text-center space-y-3">
                  <div className="text-xs font-bold text-indigo-700 uppercase">
                    Âm tiết hoàn chỉnh
                  </div>
                  <div className="text-7xl font-kr font-extrabold text-slate-900 py-2">
                    {composedChar}
                  </div>
                  <div className="text-lg font-bold text-indigo-600">
                    🔤 {toRomanization(composedChar)}
                  </div>
                  <button
                    onClick={() => speakKorean(composedChar, 0.85)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 transition"
                  >
                    <Volume2 className="w-4 h-4" /> Nghe phát âm
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-lg font-extrabold text-slate-900">
                  19 Phụ âm tiếng Hàn (자음)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {HANGEUL_DATA.consonants.map((c) => (
                    <div
                      key={c.char}
                      onClick={() => speakKorean(c.example, 0.85)}
                      className="cursor-pointer p-3 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl font-kr font-extrabold text-indigo-700">
                          {c.char}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {c.rom}
                        </span>
                      </div>
                      <div className="text-xs font-kr font-semibold text-slate-800">
                        VD: {c.example} ({c.exRom})
                      </div>
                      <div className="text-[11px] text-slate-500">{c.exVi}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-lg font-extrabold text-slate-900">
                  Nguyên âm cơ bản & mở rộng (모음)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {HANGEUL_DATA.vowels.map((v) => (
                    <div
                      key={v.char}
                      onClick={() => speakKorean(v.example, 0.85)}
                      className="cursor-pointer p-3 rounded-2xl border border-slate-200 hover:border-violet-400 hover:bg-violet-50/40 transition space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl font-kr font-extrabold text-violet-700">
                          {v.char}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {v.rom}
                        </span>
                      </div>
                      <div className="text-xs font-kr font-semibold text-slate-800">
                        VD: {v.example} ({v.exRom})
                      </div>
                      <div className="text-[11px] text-slate-500">{v.exVi}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                4 Quy tắc Biến âm & Phát âm chuẩn (발음 규칙)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {HANGEUL_DATA.pronunciationRules.map((rule) => (
                  <div
                    key={rule.title}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                  >
                    <h4 className="font-bold text-sm text-indigo-700">{rule.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{rule.desc}</p>
                    <div className="space-y-1.5 pt-1">
                      {rule.examples.map((ex) => (
                        <div
                          key={ex.written}
                          onClick={() => speakKorean(ex.written, 0.85)}
                          className="cursor-pointer flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 text-xs"
                        >
                          <div>
                            <span className="font-kr font-bold text-slate-900">
                              {ex.written}
                            </span>{' '}
                            <span className="font-kr font-bold text-rose-600">
                              → {ex.spoken}
                            </span>{' '}
                            <span className="text-indigo-600 font-medium">
                              ({ex.rom})
                            </span>
                          </div>
                          <span className="text-slate-500">{ex.vi}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: 15 LESSONS */}
        {activeTab === 'lessons' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center gap-2 overflow-x-auto">
              {LESSONS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => selectLesson(l.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition ${
                    selectedLessonId === l.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Bài {l.id}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase text-indigo-600">
                    {selectedLesson.week} • {selectedLesson.title}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                    {selectedLesson.viTitle}
                  </h2>
                </div>
                <button
                  onClick={() => toggleLessonComplete(selectedLesson.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition ${
                    currentProfile.completedLessons.includes(selectedLesson.id)
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {currentProfile.completedLessons.includes(selectedLesson.id)
                    ? 'Đã hoàn thành bài này'
                    : 'Đánh dấu hoàn thành'}
                </button>
              </div>

              <div
                onClick={() => speakKorean(selectedLesson.pronunciation.written, 0.85)}
                className="cursor-pointer p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3"
              >
                <div className="text-xs sm:text-sm">
                  <span className="font-bold text-amber-900">Phát âm trọng tâm: </span>
                  <span className="font-kr font-bold text-slate-900">
                    {selectedLesson.pronunciation.written}
                  </span>{' '}
                  <span className="font-kr font-bold text-rose-600">
                    {selectedLesson.pronunciation.spoken}
                  </span>{' '}
                  {showHelper && (
                    <span className="text-indigo-700 font-medium">
                      • {selectedLesson.pronunciation.rom} ({selectedLesson.pronunciation.vi})
                    </span>
                  )}
                </div>
                <Volume2 className="w-4 h-4 text-amber-700 shrink-0" />
              </div>

              {/* 5 Lesson Sub-tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                {[
                  { id: 'grammar', label: '1. Ngữ pháp Cầm tay chỉ việc' },
                  { id: 'vocab', label: '2. Từ vựng & Flashcard' },
                  { id: 'dialogue', label: '3. Hội thoại Bóc tách từ' },
                  { id: 'workbook', label: '4. Bài tập Trắc nghiệm' },
                  { id: 'writing', label: '5. Luyện viết Đoạn văn' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setLessonSubTab(st.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold transition border ${
                      lessonSubTab === st.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* SUBTAB 1: PRACTICAL GRAMMAR ("CẦM TAY CHỈ VIỆC") */}
            {lessonSubTab === 'grammar' && (
              <div className="space-y-6">
                {selectedLesson.grammar.map((g, idx) => {
                  const gKey = `${selectedLesson.id}_${idx}`;
                  const aiText = grammarAiExplain[gKey];
                  const isAiLoading = grammarAiLoading[gKey];
                  const practiceVal = grammarPracticeInputs[gKey] || '';
                  const practiceRes = grammarPracticeResults[gKey];
                  const practiceLoad = grammarPracticeLoading[gKey];

                  return (
                    <div
                      key={idx}
                      className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-sm"
                    >
                      {/* Header + AI Deep Dive Button */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="space-y-1">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-extrabold uppercase">
                            Điểm ngữ pháp {idx + 1}
                          </span>
                          <h3 className="text-xl font-kr font-extrabold text-indigo-700">
                            {g.pattern}
                          </h3>
                          {showHelper && (
                            <p className="text-xs font-semibold text-slate-500">
                              🔤 {g.rom}
                            </p>
                          )}
                          <p className="text-sm font-bold text-slate-900">
                            {g.meaning}
                          </p>
                        </div>

                        <button
                          onClick={() => handleExplainGrammarDeep(idx, g)}
                          disabled={isAiLoading}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold hover:opacity-95 transition inline-flex items-center gap-1.5 shrink-0 shadow-sm"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {isAiLoading
                            ? 'AI đang phân tích...'
                            : 'Giải thích cặn kẽ cho người mất gốc'}
                        </button>
                      </div>

                      {/* 4-Layer Hands-On Breakdown */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Layer 1: Essence */}
                        <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-800 uppercase">
                            <Lightbulb className="w-4 h-4 text-indigo-600" />
                            1. Bản chất & Dịch thoát nghĩa tự nhiên
                          </div>
                          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                            {g.essence}
                          </p>
                        </div>

                        {/* Layer 2: 3-Step Instant Conjugation */}
                        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 uppercase">
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                            2. Quy tắc chia "ăn liền" 3 bước
                          </div>
                          <ul className="space-y-1 text-xs sm:text-sm text-slate-700">
                            {(g.steps || []).map((st, sIdx) => (
                              <li key={sIdx} className="leading-relaxed">
                                • {st}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Layer 3: Confusing Pair Comparison Table */}
                      {g.comparison && (
                        <div className="rounded-2xl border border-slate-200 overflow-hidden">
                          <div className="bg-slate-100 px-4 py-2.5 flex items-center gap-2 text-xs font-extrabold text-slate-800">
                            <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
                            3. So sánh "Cặp bài trùng" dễ nhầm: {g.comparison.title}
                          </div>
                          <div className="divide-y divide-slate-200">
                            {g.comparison.rows.map((row, rIdx) => (
                              <div
                                key={rIdx}
                                className="p-3.5 grid grid-cols-1 md:grid-cols-3 gap-2 text-xs bg-white"
                              >
                                <div className="font-kr font-bold text-indigo-700">
                                  A: {row.a}
                                </div>
                                <div className="font-kr font-bold text-violet-700">
                                  B: {row.b}
                                </div>
                                <div className="text-slate-600">{row.diff}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Layer 4: Classic Vietnamese Learner Trap */}
                      {g.vietTrap && (
                        <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-800 uppercase">
                            <AlertTriangle className="w-4 h-4 text-rose-600" />
                            4. Bẫy lỗi sai kinh điển của người Việt
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="p-2.5 rounded-xl bg-white border border-rose-200 text-rose-700 font-kr font-semibold">
                              ❌ {g.vietTrap.wrong}
                            </div>
                            <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 font-kr font-semibold">
                              ✅ {g.vietTrap.right}
                            </div>
                          </div>
                          <p className="text-xs text-slate-700">
                            <strong>Tại sao sai:</strong> {g.vietTrap.why}
                          </p>
                        </div>
                      )}

                      {/* AI Expanded Explanation Box */}
                      {aiText && (
                        <div className="p-4 rounded-2xl bg-violet-50 border border-violet-200 space-y-1.5">
                          <div className="text-xs font-extrabold text-violet-800 uppercase">
                            ✨ Gia sư AI giải thích mở rộng:
                          </div>
                          <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                            {aiText}
                          </div>
                        </div>
                      )}

                      {/* Examples */}
                      <div className="space-y-2">
                        <div className="text-xs font-bold uppercase text-slate-500">
                          Ví dụ mẫu áp dụng thực tế:
                        </div>
                        {g.examples.map((ex, eIdx) => (
                          <div
                            key={eIdx}
                            className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200"
                          >
                            <KoBlock
                              ko={ex.ko}
                              rom={ex.rom}
                              vi={ex.vi}
                              showHelper={showHelper}
                              size="md"
                            />
                          </div>
                        ))}
                      </div>

                      {/* Instant Sentence Making & Error Grading */}
                      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                        <div className="text-xs font-extrabold text-amber-900 uppercase">
                          ✍️ Luyện đặt câu áp dụng {g.pattern} & Chấm lỗi tức thì:
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={practiceVal}
                            onChange={(e) =>
                              setGrammarPracticeInputs((prev) => ({
                                ...prev,
                                [gKey]: e.target.value,
                              }))
                            }
                            placeholder={`Gõ 1 câu tiếng Hàn dùng mẫu ${g.pattern}...`}
                            className="flex-1 px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white font-kr text-sm focus:outline-none focus:border-indigo-500"
                          />
                          <button
                            onClick={() => handleCheckGrammarSentence(idx, g)}
                            disabled={practiceLoad || !practiceVal.trim()}
                            className="px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-50 shrink-0"
                          >
                            {practiceLoad ? 'Đang chấm...' : 'Chấm câu của tôi'}
                          </button>
                        </div>
                        {practiceRes && (
                          <div className="p-3 rounded-xl bg-white border border-amber-200 text-xs text-slate-800 whitespace-pre-line leading-relaxed space-y-1">
                            <div className="font-semibold text-indigo-600">
                              🔤 Phiên âm câu bạn viết: {practiceRes.rom}
                            </div>
                            <div>{practiceRes.feedback}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Interactive Conjugation Drill */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Bài tập thực hành Chia đuôi câu tại chỗ
                  </h3>
                  <div className="space-y-3">
                    {selectedLesson.conjugations.map((c, idx) => {
                      const userVal = (conjInputs[idx] || '').trim();
                      const isRight = userVal === c.answer;
                      return (
                        <div
                          key={idx}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-kr font-bold text-base text-slate-900">
                              {c.base}{' '}
                              <span className="text-indigo-600">{c.target}</span>
                            </div>
                            {showHelper && (
                              <div className="text-xs text-slate-500">
                                Nghĩa mục tiêu: {c.vi}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={conjInputs[idx] || ''}
                              onChange={(e) => {
                                setConjInputs((prev) => ({
                                  ...prev,
                                  [idx]: e.target.value,
                                }));
                                setConjChecked(false);
                              }}
                              placeholder="Gõ tiếng Hàn..."
                              className="px-3 py-2 rounded-xl border border-slate-300 font-kr text-sm w-44 focus:outline-none focus:border-indigo-500"
                            />
                            {conjChecked && (
                              <span
                                className={`text-xs font-bold px-2.5 py-1.5 rounded-lg ${
                                  isRight
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {isRight ? 'Đúng!' : `Đáp án: ${c.answer}`}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => setConjChecked(true)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition"
                  >
                    Kiểm tra kết quả chia đuôi
                  </button>
                </div>
              </div>
            )}

            {/* SUBTAB 2: VOCABULARY & FLASHCARDS */}
            {lessonSubTab === 'vocab' && (
              <div className="space-y-6">
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Thẻ ghi nhớ tương tác ({cardIndex + 1}/{selectedLesson.vocab.length})
                    </h3>
                    <button
                      onClick={() => setCardFlipped((v) => !v)}
                      className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Lật thẻ
                    </button>
                  </div>

                  {(() => {
                    const card = selectedLesson.vocab[cardIndex] || selectedLesson.vocab[0];
                    return (
                      <div
                        onClick={() => setCardFlipped((v) => !v)}
                        className="cursor-pointer min-h-[210px] rounded-3xl bg-gradient-to-br from-indigo-50 to-violet-50 border-2 border-indigo-200 p-6 flex flex-col items-center justify-center text-center space-y-3 transition hover:shadow-md"
                      >
                        <span className="px-3 py-1 rounded-full bg-white text-indigo-700 text-xs font-bold">
                          {card.cat}
                        </span>
                        <div className="text-4xl sm:text-5xl font-kr font-extrabold text-slate-900">
                          {card.ko}
                        </div>
                        {(showHelper || cardFlipped) && (
                          <div className="space-y-1">
                            <div className="text-base font-bold text-indigo-600">
                              🔤 {card.rom}
                            </div>
                            <div className="text-lg font-bold text-slate-800">
                              🇻🇳 {card.vi}
                            </div>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakKorean(card.ko, 0.85);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> Nghe phát âm
                        </button>
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setCardFlipped(false);
                        setCardIndex((prev) =>
                          prev === 0 ? selectedLesson.vocab.length - 1 : prev - 1
                        );
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Trước
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          setWordMastery(selectedLesson.vocab[cardIndex].ko, 'learning')
                        }
                        className="px-3.5 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold"
                      >
                        Cần ôn lại
                      </button>
                      <button
                        onClick={() =>
                          setWordMastery(selectedLesson.vocab[cardIndex].ko, 'mastered')
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        Đã thuộc từ này
                      </button>
                    </div>
                    <button
                      onClick={() => {
                        setCardFlipped(false);
                        setCardIndex((prev) => (prev + 1) % selectedLesson.vocab.length);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      Tiếp <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h3 className="text-base font-extrabold text-slate-900">
                    Danh sách Từ vựng Bài {selectedLesson.id}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedLesson.vocab.map((w) => {
                      const status = currentProfile.vocabStatus[w.ko];
                      const isSaved = currentProfile.savedWords.some((s) => s.ko === w.ko);
                      return (
                        <div
                          key={w.ko}
                          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                            status === 'mastered'
                              ? 'bg-emerald-50/50 border-emerald-200'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <KoBlock
                            ko={w.ko}
                            rom={w.rom}
                            vi={w.vi}
                            showHelper={showHelper}
                            size="lg"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() =>
                                setWordMastery(
                                  w.ko,
                                  status === 'mastered' ? 'learning' : 'mastered'
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                                status === 'mastered'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-100'
                              }`}
                            >
                              {status === 'mastered' ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                            </button>
                            <button
                              onClick={() => saveWordToNotebook(w)}
                              title="Lưu vào Sổ tay từ vựng"
                              className={`p-1.5 rounded-lg border ${
                                isSaved
                                  ? 'bg-amber-100 border-amber-300 text-amber-700'
                                  : 'bg-white border-slate-200 text-slate-500 hover:text-amber-600'
                              }`}
                            >
                              <Bookmark className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SUBTAB 3: LANGUAGE REACTOR DIALOGUE */}
            {lessonSubTab === 'dialogue' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Hội thoại Tương tác Kiểu Language Reactor
                  </h3>
                  <p className="text-xs text-slate-600">
                    Bấm trực tiếp vào <strong>từng từ tiếng Hàn</strong> trong đoạn hội thoại để xem từ gốc, phiên âm Alphabet và lưu vào sổ tay.
                  </p>
                </div>

                {inspectedWord && (
                  <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold uppercase text-indigo-600">
                        Tra cứu từ vừa bấm
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-kr font-extrabold text-slate-900">
                          {inspectedWord.w}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-white text-slate-600 font-kr">
                          Gốc: {inspectedWord.root}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-indigo-700">
                        🔤 {inspectedWord.rom} • 🇻🇳 {inspectedWord.vi}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => speakKorean(inspectedWord.w, 0.85)}
                        className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Nghe
                      </button>
                      <button
                        onClick={() =>
                          saveWordToNotebook({
                            ko: inspectedWord.w,
                            rom: inspectedWord.rom,
                            vi: inspectedWord.vi,
                            cat: `Bài ${selectedLesson.id}`,
                          })
                        }
                        className="px-3 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Bookmark className="w-3.5 h-3.5" /> Lưu từ
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {selectedLesson.dialogue.map((line, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-indigo-700">
                          {line.speaker}
                        </span>
                        <button
                          onClick={() => speakKorean(line.ko, 0.9)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-bold"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> Nghe cả câu
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(line.words || []).map((wordObj, wIdx) => (
                          <button
                            key={wIdx}
                            onClick={() => {
                              setInspectedWord(wordObj);
                              speakKorean(wordObj.w, 0.85);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 font-kr font-bold text-base text-slate-900 transition"
                          >
                            {wordObj.w}
                          </button>
                        ))}
                      </div>

                      {showHelper && (
                        <div className="text-xs space-y-0.5 pt-1">
                          <div className="text-indigo-600 font-medium">🔤 {line.rom}</div>
                          <div className="text-slate-600">🇻🇳 {line.vi}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SUBTAB 4: WORKBOOK QUIZ */}
            {lessonSubTab === 'workbook' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Bài tập Trắc nghiệm Tổng hợp Bài {selectedLesson.id}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Câu làm sai sẽ tự động được lưu vào Sổ tay Câu sai để bạn ôn lại.
                  </p>
                </div>

                <div className="space-y-4">
                  {selectedLesson.exercises.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="font-bold text-sm text-slate-900 font-kr">
                        Câu {idx + 1}: {ex.q}
                      </div>
                      {showHelper && (
                        <div className="text-xs text-slate-500">
                          🔤 {ex.qRom} • 🇻🇳 {ex.qVi}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ex.options.map((opt, oIdx) => {
                          const picked = quizAnswers[idx] === oIdx;
                          const isCorrect = ex.ans === oIdx;
                          let style = 'bg-white border-slate-200 text-slate-800 hover:border-indigo-400';
                          if (quizSubmitted) {
                            if (isCorrect) style = 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold';
                            else if (picked) style = 'bg-rose-100 border-rose-500 text-rose-900';
                          } else if (picked) {
                            style = 'bg-indigo-600 border-indigo-600 text-white font-bold';
                          }
                          return (
                            <button
                              key={oIdx}
                              onClick={() => {
                                if (!quizSubmitted) {
                                  setQuizAnswers((prev) => ({ ...prev, [idx]: oIdx }));
                                }
                              }}
                              className={`p-3 rounded-xl border text-left text-xs sm:text-sm font-kr transition ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
                          <strong>Giải thích:</strong> {ex.explain}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleSubmitWorkbook}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700"
                  >
                    Nộp bài & Chấm điểm
                  </button>
                  {quizSubmitted && (
                    <button
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizSubmitted(false);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-800 font-bold text-xs"
                    >
                      Làm lại
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* SUBTAB 5: WRITING PROMPT */}
            {lessonSubTab === 'writing' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase text-indigo-600">
                    Luyện kỹ năng Viết (쓰기)
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Đề bài: {selectedLesson.writingPrompt.vi}
                  </h3>
                </div>

                <textarea
                  rows={4}
                  value={writingText}
                  onChange={(e) => setWritingText(e.target.value)}
                  placeholder="Gõ đoạn văn tiếng Hàn của bạn vào đây (VD: 저는 베트남 사람입니다...)"
                  className="w-full p-4 rounded-2xl border border-slate-300 font-kr text-base focus:outline-none focus:border-indigo-500"
                />

                <button
                  onClick={handleGradeWriting}
                  disabled={writingLoading || !writingText.trim()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 disabled:opacity-50"
                >
                  {writingLoading ? 'Đang chấm bài...' : 'Chấm bài & Xem bài mẫu chuẩn'}
                </button>

                {writingFeedback && (
                  <div className="space-y-4 pt-2">
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                      <div className="text-base font-extrabold text-emerald-900">
                        Điểm đánh giá: {writingFeedback.score}/100
                      </div>
                      <div className="text-xs text-indigo-700 font-medium">
                        🔤 Phiên âm bài viết của bạn: {writingFeedback.rom}
                      </div>
                      {writingFeedback.missing.length > 0 && (
                        <div className="text-xs text-amber-800">
                          Gợi ý bổ sung từ khóa/ngữ pháp trọng tâm:{' '}
                          <strong className="font-kr">
                            {writingFeedback.missing.join(', ')}
                          </strong>
                        </div>
                      )}
                      {writingFeedback.aiDetail && (
                        <div className="text-xs text-slate-800 whitespace-pre-line pt-2 border-t border-emerald-200">
                          {writingFeedback.aiDetail}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-xs font-extrabold uppercase text-slate-500">
                        Bài mẫu tham khảo chuẩn giáo trình:
                      </div>
                      <KoBlock
                        ko={selectedLesson.writingPrompt.sampleKo}
                        rom={selectedLesson.writingPrompt.sampleRom}
                        vi={selectedLesson.writingPrompt.sampleVi}
                        showHelper={true}
                        size="md"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MIRINAE SENTENCE ANALYZER */}
        {activeTab === 'mirinae' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase text-indigo-600">
                  Công cụ phân tích cấu trúc câu
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Phân tích câu tiếng Hàn (Phong cách Mirinae)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Nhập bất kỳ câu tiếng Hàn nào để bóc tách từng thành phần (Chủ ngữ, Tân ngữ, Tiểu từ, Đuôi động từ) kèm phiên âm Alphabet và nghĩa tiếng Việt.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={mirinaeInput}
                  onChange={(e) => setMirinaeInput(e.target.value)}
                  placeholder="Nhập câu tiếng Hàn tại đây..."
                  className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 font-kr text-base focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => handleRunMirinae()}
                  className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shrink-0"
                >
                  Phân tích ngay
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  '저는 도서관에서 한국어를 열심히 공부하고 있어요.',
                  '어제 친구하고 식당에서 불고기를 먹었어요.',
                  '이번 주말에 제주도에 여행을 갈 거예요.',
                  '할아버지께서 방에서 주무세요.',
                ].map((sample) => (
                  <button
                    key={sample}
                    onClick={() => handleRunMirinae(sample)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-xs font-kr text-slate-700 hover:text-indigo-700 transition"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {mirinaeResult && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
                  <KoBlock
                    ko={mirinaeResult.original}
                    rom={mirinaeResult.fullRoman}
                    vi=""
                    showHelper={true}
                    size="lg"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 mb-3">
                    Sơ đồ bóc tách từng cụm từ & tiểu từ:
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {mirinaeResult.tokens.map((tok, idx) => (
                      <div
                        key={idx}
                        onClick={() => speakKorean(tok.surface, 0.85)}
                        className="cursor-pointer p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 bg-slate-50/70 space-y-1.5 transition"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl font-kr font-extrabold text-slate-900">
                            {tok.surface}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-700 text-[11px] font-bold">
                            {tok.role}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-indigo-600">
                          🔤 {tok.roman}
                        </div>
                        <div className="text-xs text-slate-700">
                          Gốc: <strong className="font-kr">{tok.stem}</strong> ({tok.meaning})
                        </div>
                        {tok.particle && (
                          <div className="text-[11px] text-emerald-700 font-semibold">
                            Ngữ pháp gắn kèm: <span className="font-kr">{tok.particle}</span> — {tok.grammarNote}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {mirinaeLoading && (
                  <div className="text-xs text-indigo-600 font-semibold">
                    Đang tải giải thích bổ sung từ Gemini AI...
                  </div>
                )}
                {mirinaeAiNote && (
                  <div className="p-4 rounded-2xl bg-violet-50 border border-violet-200 text-xs sm:text-sm text-slate-800 whitespace-pre-line">
                    {mirinaeAiNote}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: TEUIDA SPEAKING ROLEPLAY (ENHANCED) */}
        {activeTab === 'teuida' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase text-indigo-600">
                  Luyện nói phản xạ tình huống có chiều sâu
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Hội thoại Thực tế & Bóc tách từng từ (Phong cách Teuida)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Mạch hội thoại thực tế nhiều lượt qua lại. Bấm vào <strong>từng cụm từ</strong> trên bong bóng thoại để xem cấu tạo chi tiết, và chọn phản hồi ở cấp độ <strong>Dễ</strong> hoặc <strong>Tự nhiên</strong>.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {TEUIDA_SCENARIOS.map((sc, idx) => {
                  const done = currentProfile.speakingCompleted.includes(sc.id);
                  return (
                    <button
                      key={sc.id}
                      onClick={() => startScenario(idx)}
                      className={`p-4 rounded-2xl border text-left transition ${
                        scenarioIdx === idx
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] opacity-80 font-bold">
                        <span>{sc.level}</span>
                        {done && <span>✓ Đã xong</span>}
                      </div>
                      <div className="font-bold text-sm mt-1">{sc.title}</div>
                      <div className="text-[11px] opacity-85 mt-1 line-clamp-2">{sc.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Word-by-word Breakdown Banner */}
            {teuidaSelectedWord && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="space-y-1">
                  <span className="text-[11px] font-extrabold uppercase text-amber-800">
                    🔍 Bóc tách cụm từ vừa bấm
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl font-kr font-extrabold text-slate-900">
                      {teuidaSelectedWord.w}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-amber-200 text-xs font-kr font-semibold text-slate-700">
                      Cấu tạo: {teuidaSelectedWord.root}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-indigo-700">
                    🔤 {teuidaSelectedWord.rom} • 🇻🇳 {teuidaSelectedWord.vi}
                  </p>
                </div>
                <button
                  onClick={() => speakKorean(teuidaSelectedWord.w, 0.85)}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Nghe cụm này
                </button>
              </div>
            )}

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    {activeScenario.title}
                  </h3>
                  <p className="text-xs text-slate-500">{activeScenario.desc}</p>
                </div>
                <button
                  onClick={() => startScenario(scenarioIdx)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Bắt đầu lại
                </button>
              </div>

              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {chatHistory.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[80%] p-4 rounded-2xl space-y-2.5 ${
                        msg.role === 'user'
                          ? 'bg-indigo-50 border border-indigo-200'
                          : 'bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase text-slate-500">
                          {msg.role === 'user' ? `${currentProfile.name} (Bạn)` : 'Người bản xứ Hàn Quốc'}
                        </span>
                        <button
                          onClick={() => handleExplainTeuidaSentence(idx, msg.ko)}
                          className="text-[11px] font-bold text-violet-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" /> Bóc tách câu này
                        </button>
                      </div>

                      <KoBlock
                        ko={msg.ko}
                        rom={msg.rom}
                        vi={msg.vi}
                        showHelper={showHelper}
                        size="md"
                      />

                      {/* Word-by-word clickable chips */}
                      {msg.words && msg.words.length > 0 && (
                        <div className="pt-1 border-t border-slate-200/80 space-y-1">
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            Bấm từng cụm để xem cấu tạo:
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.words.map((wObj, wIdx) => (
                              <button
                                key={wIdx}
                                onClick={() => {
                                  setTeuidaSelectedWord(wObj);
                                  speakKorean(wObj.w, 0.85);
                                }}
                                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-500 text-xs font-kr font-bold text-slate-800 transition"
                              >
                                {wObj.w}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {teuidaAiLoading[idx] && (
                        <div className="text-xs text-violet-600 font-semibold">
                          Đang phân tích câu thoại...
                        </div>
                      )}
                      {teuidaAiExplain[idx] && (
                        <div className="p-3 rounded-xl bg-white border border-violet-200 text-xs text-slate-800 whitespace-pre-line">
                          {teuidaAiExplain[idx]}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {currentTurn && chatHistory[chatHistory.length - 1]?.role === 'ai' && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="text-xs font-extrabold uppercase text-indigo-600">
                    Chọn câu trả lời theo cấp độ (hoặc bấm Micro để tự nói):
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentTurn.choices.map((ch, cIdx) => (
                      <div
                        key={cIdx}
                        className="p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 bg-slate-50/70 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                              cIdx === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-violet-100 text-violet-800'
                            }`}
                          >
                            {ch.levelTag || (cIdx === 0 ? 'Dễ (An toàn)' : 'Tự nhiên (Bản xứ)')}
                          </span>
                        </div>

                        <KoBlock
                          ko={ch.ko}
                          rom={ch.rom}
                          vi={ch.vi}
                          showHelper={showHelper}
                          size="md"
                        />

                        {/* Preview word breakdown for choice */}
                        {ch.words && ch.words.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {ch.words.map((wObj, wIdx) => (
                              <button
                                key={wIdx}
                                type="button"
                                onClick={() => {
                                  setTeuidaSelectedWord(wObj);
                                  speakKorean(wObj.w, 0.85);
                                }}
                                className="px-2 py-0.5 rounded bg-white border border-slate-200 hover:border-indigo-400 text-[11px] font-kr font-semibold text-slate-700"
                              >
                                {wObj.w}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => handleSelectRoleplayChoice(ch)}
                            className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                          >
                            Chọn câu này
                          </button>
                          <button
                            onClick={() => handleMicPractice(ch.ko)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 ${
                              isListening
                                ? 'bg-rose-600 text-white animate-pulse'
                                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Mic className="w-3.5 h-3.5" />
                            {isListening ? 'Đang nghe...' : 'Nói thử bằng Mic'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {speechFeedback && (
                    <div
                      className={`p-3.5 rounded-2xl text-xs border ${
                        speechFeedback.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <div className="font-bold">{speechFeedback.msg}</div>
                      {speechFeedback.said && (
                        <div className="mt-1">
                          Bạn đã đọc: <strong className="font-kr">{speechFeedback.said}</strong> ({speechFeedback.rom})
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: KING SEJONG LEVEL TEST */}
        {activeTab === 'sejong' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase text-indigo-600">
                    Đánh giá năng lực chuẩn đầu ra
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Bài kiểm tra Xếp lớp & Đánh giá Trình độ (King Sejong)
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    10 câu hỏi tổng hợp Từ vựng, Ngữ pháp, Kính ngữ, Phát âm và Đọc hiểu Sơ cấp 1 (Thời gian: 10 phút).
                  </p>
                </div>

                {!sejongStarted ? (
                  <button
                    onClick={() => {
                      setSejongStarted(true);
                      setSejongSubmitted(false);
                      setSejongAnswers({});
                      setSejongSecondsLeft(600);
                    }}
                    className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shrink-0"
                  >
                    Bắt đầu làm bài test
                  </button>
                ) : (
                  <div className="px-4 py-2 rounded-2xl bg-amber-100 text-amber-900 font-extrabold text-sm shrink-0">
                    ⏱ Thời gian: {Math.floor(sejongSecondsLeft / 60)}:
                    {String(sejongSecondsLeft % 60).padStart(2, '0')}
                  </div>
                )}
              </div>

              {currentProfile.sejongHistory.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="text-xs font-bold text-slate-500 uppercase mb-2">
                    Lịch sử thi của {currentProfile.name}:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {currentProfile.sejongHistory.map((h, i) => (
                      <div
                        key={i}
                        className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <strong>{h.date}</strong>: {h.score}/{h.total} ({h.pct}%) —{' '}
                        <span className="text-indigo-700 font-bold">{h.level}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {sejongStarted && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                {SEJONG_TEST_QUESTIONS.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-bold">
                        Câu {idx + 1} • {q.skill}
                      </span>
                    </div>
                    <div className="font-bold text-sm text-slate-900 font-kr">{q.q}</div>
                    {showHelper && (
                      <div className="text-xs text-slate-500">
                        🔤 {q.qRom} • 🇻🇳 {q.qVi}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const picked = sejongAnswers[idx] === oIdx;
                        const isCorrect = q.ans === oIdx;
                        let style = 'bg-white border-slate-200 text-slate-800 hover:border-indigo-400';
                        if (sejongSubmitted) {
                          if (isCorrect) style = 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold';
                          else if (picked) style = 'bg-rose-100 border-rose-500 text-rose-900';
                        } else if (picked) {
                          style = 'bg-indigo-600 border-indigo-600 text-white font-bold';
                        }
                        return (
                          <button
                            key={oIdx}
                            onClick={() => {
                              if (!sejongSubmitted) {
                                setSejongAnswers((prev) => ({ ...prev, [idx]: oIdx }));
                              }
                            }}
                            className={`p-3 rounded-xl border text-left text-xs sm:text-sm font-kr transition ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {sejongSubmitted && (
                      <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
                        <strong>Đáp án & Giải thích:</strong> {q.explain}
                      </div>
                    )}
                  </div>
                ))}

                {!sejongSubmitted ? (
                  <button
                    onClick={handleSubmitSejong}
                    className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700"
                  >
                    Nộp bài & Xem xếp loại trình độ
                  </button>
                ) : (
                  <div className="p-5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2">
                    <div className="text-lg font-extrabold text-indigo-900">
                      Kết quả: {currentProfile.sejongHistory[0]?.score}/
                      {currentProfile.sejongHistory[0]?.total} câu đúng (
                      {currentProfile.sejongHistory[0]?.pct}%)
                    </div>
                    <div className="text-sm font-bold text-slate-800">
                      Xếp loại: {currentProfile.sejongHistory[0]?.level}
                    </div>
                    <button
                      onClick={() => {
                        setSejongStarted(false);
                        setSejongSubmitted(false);
                      }}
                      className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                    >
                      Đóng bài test
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 7: NOTEBOOK & MISTAKE BANK */}
        {activeTab === 'notebook' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-amber-500" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  Sổ tay Từ vựng đã lưu ({currentProfile.savedWords.length})
                </h2>
              </div>
              {currentProfile.savedWords.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Chưa có từ nào được lưu. Bấm biểu tượng đánh dấu trang ở phần Từ vựng hoặc Hội thoại để lưu từ khó vào đây.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {currentProfile.savedWords.map((w) => (
                    <div
                      key={w.ko}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <KoBlock
                        ko={w.ko}
                        rom={w.rom}
                        vi={w.vi}
                        showHelper={true}
                        size="md"
                      />
                      <button
                        onClick={() => removeSavedWord(w.ko)}
                        className="text-xs text-rose-600 font-semibold hover:underline shrink-0"
                      >
                        Xóa
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  Ngân hàng Câu làm sai ({currentProfile.mistakeBank.length})
                </h2>
              </div>
              {currentProfile.mistakeBank.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Tuyệt vời! Hiện tại bạn chưa có câu sai nào tồn đọng.
                </p>
              ) : (
                <div className="space-y-3">
                  {currentProfile.mistakeBank.map((m, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200 space-y-1.5 text-xs"
                    >
                      <span className="font-bold text-rose-700">Bài {m.lessonId}</span>
                      <div className="font-kr font-bold text-sm text-slate-900">{m.q}</div>
                      <div className="text-emerald-700 font-bold font-kr">
                        Đáp án đúng: {m.correctAns}
                      </div>
                      <div className="text-slate-600">{m.explain}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 8: CHEAT SHEET */}
        {activeTab === 'cheatsheet' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
                <h3 className="text-lg font-extrabold text-slate-900">
                  1. Hệ Số Hán Hàn (일, 이, 삼...)
                </h3>
                <p className="text-xs text-slate-500">
                  Dùng cho: Ngày, tháng, năm, phút, giây, số tiền (won), số điện thoại, số tầng.
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {CHEAT_SHEET_DATA.sinoNumbers.map((n) => (
                    <div
                      key={n.num}
                      onClick={() => speakKorean(n.ko, 0.85)}
                      className="cursor-pointer p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-indigo-400 text-center"
                    >
                      <div className="text-xs font-bold text-slate-400">{n.num}</div>
                      <div className="text-lg font-kr font-extrabold text-slate-900">{n.ko}</div>
                      <div className="text-[11px] font-semibold text-indigo-600">{n.rom}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
                <h3 className="text-lg font-extrabold text-slate-900">
                  2. Hệ Số Thuần Hàn (하나, 둘, 셋...)
                </h3>
                <p className="text-xs text-slate-500">
                  Dùng cho: Giờ (시), tuổi (살), và đếm số lượng người/đồ vật (kết hợp danh từ đơn vị).
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {CHEAT_SHEET_DATA.nativeNumbers.map((n) => (
                    <div
                      key={n.num}
                      onClick={() => speakKorean(n.ko.split(' ')[0], 0.85)}
                      className="cursor-pointer p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-violet-400 text-center"
                    >
                      <div className="text-xs font-bold text-slate-400">{n.num}</div>
                      <div className="text-base font-kr font-extrabold text-slate-900">{n.ko}</div>
                      <div className="text-[11px] font-semibold text-violet-600">{n.rom}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                3. Bảng Danh từ Đơn vị đếm Thông dụng (단위 명사)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {CHEAT_SHEET_DATA.counters.map((c) => (
                  <div
                    key={c.unit}
                    onClick={() => speakKorean(c.ex.split('(')[0], 0.85)}
                    className="cursor-pointer p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-indigo-400 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-kr font-extrabold text-indigo-700">
                          {c.unit}
                        </span>
                        <span className="text-xs font-bold text-indigo-600">({c.rom})</span>
                        <span className="text-xs font-semibold text-slate-700">— {c.vi}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 font-kr">{c.ex}</div>
                    </div>
                    <Volume2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Optional Gemini API Key Modal */}
      {showApiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900">
                Cấu hình Gemini API Key (Tùy chọn)
              </h3>
              <button
                onClick={() => setShowApiModal(false)}
                className="p-1 rounded-lg bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ứng dụng đã tích hợp sẵn toàn bộ giải thích 4 lớp cho 15 bài, từ điển phân tích câu và bộ chấm điểm mà <strong>không cần API key</strong>. Nếu bạn muốn kích hoạt thêm nút "Giải thích cặn kẽ cho người mất gốc" bằng AI và chấm lỗi tiểu từ tự động, hãy dán Gemini API Key miễn phí từ Google AI Studio vào đây (chỉ lưu trên trình duyệt của bạn).
            </p>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-indigo-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  localStorage.removeItem('hf_gemini_key');
                  setGeminiApiKey('');
                  setShowApiModal(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Xóa Key
              </button>
              <button
                onClick={() => {
                  localStorage.setItem('hf_gemini_key', geminiApiKey.trim());
                  setShowApiModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
