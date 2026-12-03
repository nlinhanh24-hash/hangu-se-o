import React, { useState, useEffect, useRef } from 'react';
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
  AlertCircle,
  Search,
  Layers,
  MessageSquare,
  PenTool,
  HelpCircle,
  Cloud,
  CloudOff,
  Edit3,
  Eye,
  EyeOff,
  Play,
  Square,
  Sliders,
  Key,
  Trophy,
  Menu,
  X,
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
  vocabStatus: {}, // { '한국': 'mastered' | 'learning' | 'new' }
  exerciseScores: {}, // { lessonId: scorePercent }
  savedWords: [], // [{ ko, rom, vi, root }]
  mistakeBank: [], // [{ lessonId, q, qRom, qVi, correctAns, explain }]
  sejongHistory: [], // [{ date, score, total, level }]
  speakingCompleted: [], // scenario ids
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
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard | hangeul | lessons | mirinae | teuida | sejong | notebook | cheatsheet
  const [selectedLessonId, setSelectedLessonId] = useState(1);
  const [lessonSubTab, setLessonSubTab] = useState('vocab'); // vocab | grammar | dialogue | workbook | writing
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Optional Gemini API key for generative AI enhancements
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
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [speechFeedback, setSpeechFeedback] = useState(null);

  // King Sejong Level Test state
  const [sejongStarted, setSejongStarted] = useState(false);
  const [sejongAnswers, setSejongAnswers] = useState({});
  const [sejongSubmitted, setSejongSubmitted] = useState(false);
  const [sejongSecondsLeft, setSejongSecondsLeft] = useState(600);

  const currentProfile = profiles[activeUserId] || DEFAULT_PROFILE_DATA(activeUserId, 'Học viên');
  const selectedLesson = LESSONS.find((l) => l.id === selectedLessonId) || LESSONS[0];

  // Initialize Firebase Auth & Real-time Firestore subscriptions for BOTH profiles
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

  // Sejong test countdown timer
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

  // Lesson change reset
  const selectLesson = (id) => {
    setSelectedLessonId(id);
    setCardIndex(0);
    setCardFlipped(false);
    setConjInputs({});
    setConjChecked(false);
    setInspectedWord(null);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setWritingText('');
    setWritingFeedback(null);
    setActiveTab('lessons');
    setMobileMenuOpen(false);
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

  // Writing grading (Built-in rule checker + optional Gemini AI)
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
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey.trim()}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Bạn là giáo viên tiếng Hàn Sơ cấp 1. Hãy chấm đoạn văn tiếng Hàn sau của học viên Việt Nam theo đề bài: "${selectedLesson.writingPrompt.vi}".
Bài viết học viên: "${writingText}"
Yêu cầu trả lời ngắn gọn bằng tiếng Việt: 1) Nhận xét ngữ pháp & tiểu từ, 2) Câu sửa lại chuẩn tự nhiên hơn (kèm phiên âm Alphabet và nghĩa tiếng Việt).`,
                    },
                  ],
                },
              ],
            }),
          }
        );
        const data = await resp.json();
        aiDetail = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey.trim()}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Dịch tự nhiên sang tiếng Việt và giải thích ngắn gọn cấu trúc ngữ pháp chính của câu tiếng Hàn sau: "${target}".`,
                    },
                  ],
                },
              ],
            }),
          }
        );
        const data = await resp.json();
        setMirinaeAiNote(data?.candidates?.[0]?.content?.parts?.[0]?.text || '');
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
    setSpokenTranscript('');
    setSpeechFeedback(null);
    const first = TEUIDA_SCENARIOS[idx].turns[0];
    setChatHistory([
      {
        role: 'ai',
        ko: first.aiKo,
        rom: first.aiRom,
        vi: first.aiVi,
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
      { role: 'user', ko: choice.ko, rom: choice.rom, vi: choice.vi },
    ];
    const nextTurnIdx = turnIdx + 1;
    if (nextTurnIdx < activeScenario.turns.length) {
      const nextTurn = activeScenario.turns[nextTurnIdx];
      nextHistory.push({
        role: 'ai',
        ko: nextTurn.aiKo,
        rom: nextTurn.aiRom,
        vi: nextTurn.aiVi,
      });
      setTurnIdx(nextTurnIdx);
      speakKorean(nextTurn.aiKo, 0.95);
    } else {
      nextHistory.push({
        role: 'ai',
        ko: '참 잘했어요! 대화를 완벽하게 마쳤습니다.',
        rom: 'cham jal-hae-sseo-yo! dae-hwa-reul wan-byeok-ha-ge ma-chyeot-sseum-ni-da.',
        vi: 'Bạn làm tốt lắm! Bạn đã hoàn thành xuất sắc đoạn hội thoại.',
      });
      speakKorean('참 잘했어요!', 0.95);
      updateActiveProfile((cur) => ({
        ...cur,
        speakingCompleted: Array.from(new Set([...cur.speakingCompleted, activeScenario.id])),
      }));
    }
    setChatHistory(nextHistory);
    setSpokenTranscript('');
    setSpeechFeedback(null);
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
      setSpokenTranscript(said);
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

  // Stats calculation for Dashboard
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
    { id: 'lessons', label: 'Giáo trình 15 Bài (Sơ cấp 1)', icon: BookOpen },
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
          {/* Brand */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-kr font-extrabold text-xl shadow-sm">
                한
              </div>
              <div>
                <h1 className="font-extrabold text-base text-slate-900 leading-tight">
                  HangeulFlow
                </h1>
                <p className="text-xs text-slate-500">Tiếng Hàn Tổng Hợp SC1</p>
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

            {/* Rename Active Profile */}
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
        {/* TAB 1: DASHBOARD & 2-USER PROGRESS */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 rounded-3xl p-6 sm:p-8 text-white shadow-md">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
                    Lộ trình 4 Tháng (16 Tuần) • Giáo trình Tiếng Hàn Tổng Hợp SC1
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold">
                    Xin chào, {currentProfile.name}!
                  </h2>
                  <p className="text-sm text-indigo-100 max-w-2xl">
                    Mọi từ vựng, ngữ pháp và hội thoại đều có sẵn <strong>phiên âm Alphabet + nghĩa tiếng Việt</strong> bên dưới và đồng bộ dữ liệu riêng biệt cho 2 người học trên Firebase.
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Kế hoạch học tập 16 Tuần (4 Tháng) — {currentProfile.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Bấm vào từng tuần để vào bài học ngay, hoặc tích ô tròn để đánh dấu hoàn thành.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Week 1 Hangeul */}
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

                {/* Weeks 2-16: Lessons 1-15 */}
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

                {/* Result Card */}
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

            {/* Consonants & Vowels Grid */}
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

            {/* 4 Pronunciation Rules */}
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

        {/* TAB 3: 15 LESSONS (SƠ CẤP 1) */}
        {activeTab === 'lessons' && (
          <div className="space-y-6">
            {/* Horizontal Lesson Strip */}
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

            {/* Lesson Header */}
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

              {/* Pronunciation Tip Banner */}
              <div
                onClick={() => speakKorean(selectedLesson.pronunciation.written, 0.85)}
                className="cursor-pointer p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3"
              >
                <div className="text-xs sm:text-sm">
                  <span className="font-bold text-amber-900">Lưu ý phát âm bài này: </span>
                  <span className="font-kr font-bold text-slate-900">
                    {selectedLesson.pronunciation.written}
                  </span>{' '}
                  <span className="font-kr font-bold text-rose-600">
                    {selectedLesson.pronunciation.spoken}
                  </span>{' '}
                  <span className="text-indigo-700 font-medium">
                    ({selectedLesson.pronunciation.rom})
                  </span>{' '}
                  — <span className="text-slate-700">{selectedLesson.pronunciation.vi}</span>
                </div>
                <Volume2 className="w-5 h-5 text-amber-700 shrink-0" />
              </div>

              {/* Sub-tabs */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {[
                  { id: 'vocab', label: '1. Từ vựng & Flashcard SRS' },
                  { id: 'grammar', label: '2. Ngữ pháp & Chia đuôi câu' },
                  { id: 'dialogue', label: '3. Hội thoại (Bấm từng từ)' },
                  { id: 'workbook', label: '4. Sách bài tập tự chấm' },
                  { id: 'writing', label: '5. Luyện viết có chấm lỗi' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setLessonSubTab(st.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                      lessonSubTab === st.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* SUB-TAB 1: VOCABULARY & FLASHCARDS */}
            {lessonSubTab === 'vocab' && (
              <div className="space-y-6">
                {/* Interactive Flashcard */}
                {selectedLesson.vocab[cardIndex] && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-xl mx-auto text-center space-y-4 shadow-sm">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Thẻ {cardIndex + 1} / {selectedLesson.vocab.length}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                        {selectedLesson.vocab[cardIndex].cat}
                      </span>
                    </div>

                    <div
                      onClick={() => setCardFlipped((f) => !f)}
                      className="cursor-pointer py-8 px-4 rounded-2xl bg-gradient-to-b from-slate-50 to-indigo-50/50 border border-slate-200 space-y-3"
                    >
                      <div className="text-4xl font-kr font-extrabold text-slate-900">
                        {selectedLesson.vocab[cardIndex].ko}
                      </div>
                      {(showHelper || cardFlipped) && (
                        <>
                          <div className="text-base font-bold text-indigo-600">
                            🔤 {selectedLesson.vocab[cardIndex].rom}
                          </div>
                          <div className="text-lg font-bold text-emerald-700">
                            🇻🇳 {selectedLesson.vocab[cardIndex].vi}
                          </div>
                        </>
                      )}
                      <div className="text-[11px] text-slate-400 pt-2">
                        (Bấm vào thẻ để lật • Bấm loa bên dưới để nghe)
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => {
                          setCardIndex((i) => (i > 0 ? i - 1 : selectedLesson.vocab.length - 1));
                          setCardFlipped(false);
                        }}
                        className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => speakKorean(selectedLesson.vocab[cardIndex].ko, 0.9)}
                        className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="w-4 h-4" /> Nghe phát âm
                      </button>
                      <button
                        onClick={() => {
                          setCardIndex((i) => (i + 1) % selectedLesson.vocab.length);
                          setCardFlipped(false);
                        }}
                        className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>

                    {/* SRS Mastery Buttons */}
                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <button
                        onClick={() => setWordMastery(selectedLesson.vocab[cardIndex].ko, 'new')}
                        className="py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100"
                      >
                        Chưa thuộc
                      </button>
                      <button
                        onClick={() => setWordMastery(selectedLesson.vocab[cardIndex].ko, 'learning')}
                        className="py-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold hover:bg-amber-100"
                      >
                        Mơ hồ
                      </button>
                      <button
                        onClick={() => {
                          setWordMastery(selectedLesson.vocab[cardIndex].ko, 'mastered');
                          setCardIndex((i) => (i + 1) % selectedLesson.vocab.length);
                        }}
                        className="py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                      >
                        Đã thuộc ✓
                      </button>
                    </div>
                  </div>
                )}

                {/* Full Vocabulary List */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Toàn bộ Từ vựng Bài {selectedLesson.id} ({selectedLesson.vocab.length} từ)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {selectedLesson.vocab.map((v) => {
                      const status = currentProfile.vocabStatus[v.ko] || 'new';
                      return (
                        <div
                          key={v.ko}
                          className="p-4 rounded-2xl border border-slate-200 hover:border-indigo-300 bg-slate-50/50 flex flex-col justify-between gap-2"
                        >
                          <KoBlock ko={v.ko} rom={v.rom} vi={v.vi} showHelper={showHelper} size="lg" />
                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                            <span className="text-[11px] text-slate-500">{v.cat}</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => saveWordToNotebook({ ko: v.ko, rom: v.rom, vi: v.vi, root: v.cat })}
                                className="text-xs text-indigo-600 hover:underline font-semibold"
                              >
                                + Sổ tay
                              </button>
                              <button
                                onClick={() =>
                                  setWordMastery(v.ko, status === 'mastered' ? 'new' : 'mastered')
                                }
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  status === 'mastered'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {status === 'mastered' ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: GRAMMAR & CONJUGATION DRILL */}
            {lessonSubTab === 'grammar' && (
              <div className="space-y-6">
                <div className="space-y-4">
                  {selectedLesson.grammar.map((g, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-kr font-bold text-sm">
                          {g.pattern}
                        </span>
                        <span className="text-xs font-bold text-indigo-600">
                          [{g.rom}]
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{g.meaning}</p>
                      <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <strong>Quy tắc kết hợp:</strong> {g.rule}
                      </p>
                      <div className="space-y-2 pt-1">
                        <div className="text-xs font-bold text-slate-500 uppercase">
                          Ví dụ minh họa:
                        </div>
                        {g.examples.map((ex, i) => (
                          <div
                            key={i}
                            className="p-3.5 rounded-2xl bg-indigo-50/40 border border-indigo-100"
                          >
                            <KoBlock ko={ex.ko} rom={ex.rom} vi={ex.vi} showHelper={showHelper} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Conjugation Drill */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900">
                        Luyện chia đuôi câu & tiểu từ tự chấm (Sách bài tập)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Gõ tiếng Hàn vào ô trống và bấm "Kiểm tra đáp án".
                      </p>
                    </div>
                    <button
                      onClick={() => setConjChecked(true)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                    >
                      Kiểm tra đáp án
                    </button>
                  </div>

                  <div className="space-y-3">
                    {selectedLesson.conjugations.map((c, idx) => {
                      const val = (conjInputs[idx] || '').trim();
                      const isCorrect = val === c.answer;
                      return (
                        <div
                          key={idx}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="text-sm font-bold text-slate-900">
                              <span className="font-kr">{c.base}</span>{' '}
                              <span className="text-indigo-600">{c.target}</span>
                            </div>
                            {showHelper && (
                              <div className="text-xs text-slate-500">
                                Gợi ý nghĩa: {c.vi} ({c.rom})
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={conjInputs[idx] || ''}
                              onChange={(e) => {
                                setConjInputs((p) => ({ ...p, [idx]: e.target.value }));
                                setConjChecked(false);
                              }}
                              placeholder="Nhập tiếng Hàn..."
                              className="px-3 py-2 rounded-xl border border-slate-300 font-kr text-sm bg-white focus:outline-none focus:border-indigo-500"
                            />
                            {conjChecked && (
                              <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                                  isCorrect
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {isCorrect ? 'Đúng ✓' : `Đáp án: ${c.answer}`}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 3: LANGUAGE REACTOR INTERACTIVE DIALOGUE */}
            {lessonSubTab === 'dialogue' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <div>
                    <span className="text-xs font-bold text-indigo-600 uppercase">
                      Hội thoại tương tác kiểu Language Reactor
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Bấm vào bất kỳ từ nào trong câu để xem từ gốc, phiên âm & lưu vào sổ tay
                    </h3>
                  </div>

                  <div className="space-y-4">
                    {selectedLesson.dialogue.map((line, i) => (
                      <div
                        key={i}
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

                        {/* Clickable words */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {line.words.map((wObj, wi) => (
                            <button
                              key={wi}
                              onClick={() => {
                                setInspectedWord(wObj);
                                speakKorean(wObj.w, 0.85);
                              }}
                              className="px-2.5 py-1 rounded-xl bg-white border border-slate-300 hover:border-indigo-500 hover:bg-indigo-50 font-kr font-bold text-base text-slate-900 transition"
                            >
                              {wObj.w}
                            </button>
                          ))}
                        </div>

                        {showHelper && (
                          <div className="pt-1 space-y-0.5">
                            <p className="text-xs font-medium text-indigo-600">
                              🔤 {line.rom}
                            </p>
                            <p className="text-xs text-slate-600">🇻🇳 {line.vi}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Word Inspector Panel */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 h-fit">
                  <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    Tra từ tại chỗ
                  </h4>
                  {inspectedWord ? (
                    <div className="space-y-3 p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
                      <div className="text-2xl font-kr font-extrabold text-slate-900">
                        {inspectedWord.w}
                      </div>
                      <div className="text-xs font-bold text-indigo-700">
                        🔤 {inspectedWord.rom}
                      </div>
                      <div className="text-xs text-slate-700">
                        <strong>Cấu tạo / Từ gốc:</strong>{' '}
                        <span className="font-kr font-bold">{inspectedWord.root}</span>
                      </div>
                      <div className="text-sm font-bold text-emerald-700">
                        🇻🇳 {inspectedWord.vi}
                      </div>
                      <button
                        onClick={() =>
                          saveWordToNotebook({
                            ko: inspectedWord.w,
                            rom: inspectedWord.rom,
                            vi: inspectedWord.vi,
                            root: inspectedWord.root,
                          })
                        }
                        className="w-full py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                      >
                        + Lưu từ này vào Sổ tay
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Bấm vào bất kỳ ô từ tiếng Hàn nào ở cột bên trái để nghe phát âm riêng từng từ, xem cấu tạo ngữ pháp và lưu vào Sổ tay cá nhân.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* SUB-TAB 4: AUTO-GRADED WORKBOOK */}
            {lessonSubTab === 'workbook' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Bài tập tự chấm — Bài {selectedLesson.id}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Câu làm sai sẽ tự động lưu vào Sổ tay câu sai để ôn lại.
                    </p>
                  </div>
                  {quizSubmitted && (
                    <button
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizSubmitted(false);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Làm lại
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {selectedLesson.exercises.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="font-bold text-sm text-slate-900">
                        Câu {idx + 1}: {ex.q}
                      </div>
                      {showHelper && (
                        <div className="text-xs text-indigo-600">
                          🔤 {ex.qRom} • 🇻🇳 {ex.qVi}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ex.options.map((opt, oi) => {
                          const picked = quizAnswers[idx] === oi;
                          let style = 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300';
                          if (quizSubmitted) {
                            if (oi === ex.ans) style = 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold';
                            else if (picked) style = 'bg-rose-100 border-rose-500 text-rose-900';
                          } else if (picked) {
                            style = 'bg-indigo-600 border-indigo-600 text-white font-bold';
                          }
                          return (
                            <button
                              key={oi}
                              disabled={quizSubmitted}
                              onClick={() => setQuizAnswers((p) => ({ ...p, [idx]: oi }))}
                              className={`p-3 rounded-xl border text-left text-xs font-kr transition ${style}`}
                            >
                              {opt}{' '}
                              {showHelper && (
                                <span className="opacity-75 font-sans">
                                  ({toRomanization(opt)})
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <div className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                          <strong>Giải thích:</strong> {ex.explain}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {!quizSubmitted && (
                  <button
                    onClick={handleSubmitWorkbook}
                    className="px-6 py-3 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700"
                  >
                    Nộp bài & Chấm điểm
                  </button>
                )}
              </div>
            )}

            {/* SUB-TAB 5: WRITING WITH CHECKER */}
            {lessonSubTab === 'writing' && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div>
                  <span className="text-xs font-bold uppercase text-indigo-600">
                    Luyện viết cuối bài
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    Đề bài: {selectedLesson.writingPrompt.vi}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Từ khóa ngữ pháp gợi ý nên có:{' '}
                    {selectedLesson.writingPrompt.mustHave.map((m) => (
                      <span
                        key={m}
                        className="inline-block px-2 py-0.5 mr-1 rounded bg-indigo-50 text-indigo-700 font-kr font-bold"
                      >
                        {m}
                      </span>
                    ))}
                  </p>
                </div>

                <textarea
                  rows={4}
                  value={writingText}
                  onChange={(e) => setWritingText(e.target.value)}
                  placeholder="Gõ đoạn văn tiếng Hàn của bạn vào đây..."
                  className="w-full p-4 rounded-2xl border border-slate-300 font-kr text-base focus:outline-none focus:border-indigo-500"
                />

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleGradeWriting}
                    disabled={writingLoading}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                  >
                    {writingLoading ? 'Đang chấm bài...' : 'Chấm bài & Xem phiên âm'}
                  </button>
                  <button
                    onClick={() => speakKorean(writingText, 0.9)}
                    disabled={!writingText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" /> Nghe máy đọc bài của bạn
                  </button>
                </div>

                {writingFeedback && (
                  <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-indigo-900">
                        Điểm đánh giá: {writingFeedback.score}/100
                      </span>
                      <span className="text-xs text-emerald-700 font-bold">
                        Đã dùng từ khóa: {writingFeedback.matched.join(', ') || 'Chưa có'}
                      </span>
                    </div>
                    <div className="text-xs text-indigo-700">
                      <strong>Phiên âm Alphabet bài của bạn:</strong> {writingFeedback.rom}
                    </div>
                    {writingFeedback.missing.length > 0 && (
                      <div className="text-xs text-amber-800">
                        <strong>Gợi ý bổ sung cấu trúc:</strong>{' '}
                        {writingFeedback.missing.join(', ')}
                      </div>
                    )}
                    {writingFeedback.aiDetail && (
                      <div className="text-xs text-slate-800 whitespace-pre-line bg-white p-3.5 rounded-xl border border-indigo-100">
                        {writingFeedback.aiDetail}
                      </div>
                    )}
                  </div>
                )}

                {/* Sample Answer with Alphabet + Vietnamese */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-slate-500 uppercase">
                    Bài viết mẫu tham khảo (kèm Alphabet & Dịch nghĩa):
                  </div>
                  <KoBlock
                    ko={selectedLesson.writingPrompt.sampleKo}
                    rom={selectedLesson.writingPrompt.sampleRom}
                    vi={selectedLesson.writingPrompt.sampleVi}
                    showHelper={true}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MIRINAE SENTENCE PARSER */}
        {activeTab === 'mirinae' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase text-indigo-600">
                  Công cụ Mirinae Sentence Parser
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Phân tích cấu trúc câu tiếng Hàn từng mảnh ghép
                </h2>
                <p className="text-sm text-slate-600">
                  Nhập một câu tiếng Hàn bất kỳ để bóc tách gốc từ, tiểu từ, đuôi chia thì, phiên âm Alphabet và nghĩa tiếng Việt.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={mirinaeInput}
                  onChange={(e) => setMirinaeInput(e.target.value)}
                  placeholder="Nhập câu tiếng Hàn (VD: 저는 내일 친구하고 영화를 볼 거예요)..."
                  className="flex-1 px-4 py-3 rounded-2xl border border-slate-300 font-kr text-base focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => handleRunMirinae()}
                  className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-bold text-sm hover:bg-indigo-700 shrink-0"
                >
                  Phân tích câu
                </button>
              </div>

              {/* Quick sample sentences */}
              <div className="flex flex-wrap gap-2">
                {[
                  '저는 베트남 사람입니다.',
                  '오늘 날씨가 더워서 냉면을 먹고 싶어요.',
                  '집에서 학교까지 지하철로 30분쯤 걸려요.',
                  '할아버지께서 방에서 주무세요.',
                ].map((sample) => (
                  <button
                    key={sample}
                    onClick={() => handleRunMirinae(sample)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-xs font-kr font-medium text-slate-700 border border-slate-200"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {mirinaeResult && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
                <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1">
                  <KoBlock
                    ko={mirinaeResult.sentence}
                    rom={mirinaeResult.romanization}
                    vi={mirinaeAiNote || `Dịch từng mảnh: ${mirinaeResult.summary}`}
                    showHelper={true}
                    size="lg"
                  />
                </div>

                {mirinaeLoading && (
                  <p className="text-xs text-indigo-600 font-semibold">
                    Đang phân tích chuyên sâu bằng AI...
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {mirinaeResult.tokens.map((tok, ti) => (
                    <div
                      key={ti}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-lg font-kr font-extrabold text-slate-900">
                            {tok.word}
                          </div>
                          <div className="text-xs font-semibold text-indigo-600">
                            🔤 {tok.rom}
                          </div>
                        </div>
                        <button
                          onClick={() => speakKorean(tok.word, 0.85)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-indigo-600"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {tok.parts.map((p, pi) => (
                          <div
                            key={pi}
                            className={`p-2.5 rounded-xl border text-xs ${p.color}`}
                          >
                            <div className="font-kr font-bold text-sm">
                              {p.text}{' '}
                              <span className="font-sans font-normal opacity-80">
                                ({p.rom})
                              </span>
                            </div>
                            <div className="font-bold mt-0.5">{p.tag}</div>
                            <div className="opacity-90 mt-0.5">→ {p.mean}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: TEUIDA INTERACTIVE SPEAKING & ROLEPLAY */}
        {activeTab === 'teuida' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase text-indigo-600">
                  Luyện nói phản xạ kiểu Teuida
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Hội thoại tình huống thực tế & Thu âm chấm phát âm
                </h2>
                <p className="text-sm text-slate-600">
                  Nghe nhân vật người Hàn nói, bấm biểu tượng Micro để đọc to câu trả lời tiếng Hàn của bạn hoặc bấm chọn câu phản hồi.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {TEUIDA_SCENARIOS.map((sc, idx) => (
                  <button
                    key={sc.id}
                    onClick={() => startScenario(idx)}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      scenarioIdx === idx
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-[11px] opacity-80 font-bold">{sc.level}</div>
                    <div className="text-xs font-extrabold mt-0.5">{sc.title}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              {/* Chat Transcript */}
              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {chatHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-lg p-4 rounded-2xl border ${
                        msg.role === 'user'
                          ? 'bg-indigo-50 border-indigo-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold text-slate-500 mb-1">
                        {msg.role === 'user' ? currentProfile.name : 'Người bản xứ Hàn Quốc'}
                      </div>
                      <KoBlock ko={msg.ko} rom={msg.rom} vi={msg.vi} showHelper={showHelper} />
                    </div>
                  </div>
                ))}
              </div>

              {/* User Turn Choices + Mic Speaking */}
              {currentTurn && chatHistory[chatHistory.length - 1]?.role === 'ai' && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-700">
                    Lượt của bạn — Đọc vào Micro hoặc bấm chọn câu trả lời:
                  </div>
                  <div className="space-y-2.5">
                    {currentTurn.choices.map((ch, ci) => (
                      <div
                        key={ci}
                        className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <KoBlock ko={ch.ko} rom={ch.rom} vi={ch.vi} showHelper={showHelper} />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleMicPractice(ch.ko)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                              isListening
                                ? 'bg-rose-600 text-white animate-pulse'
                                : 'bg-white border border-slate-300 text-slate-800 hover:border-indigo-400'
                            }`}
                          >
                            <Mic className="w-4 h-4 text-rose-600" />
                            {isListening ? 'Đang nghe...' : 'Nói thử'}
                          </button>
                          <button
                            onClick={() => handleSelectRoleplayChoice(ch)}
                            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                          >
                            Gửi câu này →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {speechFeedback && (
                    <div
                      className={`p-3.5 rounded-2xl border text-xs ${
                        speechFeedback.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      {speechFeedback.said && (
                        <div className="mb-1">
                          <strong>Máy nghe được:</strong>{' '}
                          <span className="font-kr font-bold">{speechFeedback.said}</span> (
                          {speechFeedback.rom})
                        </div>
                      )}
                      <div>{speechFeedback.msg}</div>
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase text-indigo-600">
                    Online King Sejong Institute Style
                  </span>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Bài Test Đánh Giá Trình Độ Tiếng Hàn Sơ Cấp 1
                  </h2>
                  <p className="text-sm text-slate-600">
                    Kiểm tra tổng hợp Từ vựng, Ngữ pháp, Kính ngữ, Phát âm và Đọc hiểu (10 phút).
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
                    Bắt đầu làm bài Test
                  </button>
                ) : (
                  <div className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 font-extrabold text-sm">
                    Thời gian: {Math.floor(sejongSecondsLeft / 60)}:
                    {String(sejongSecondsLeft % 60).padStart(2, '0')}
                  </div>
                )}
              </div>

              {sejongStarted && (
                <div className="space-y-4 pt-3 border-t border-slate-200">
                  {SEJONG_TEST_QUESTIONS.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          Mảng: {item.skill}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-slate-900">
                        Câu {idx + 1}: {item.q}
                      </div>
                      {showHelper && (
                        <div className="text-xs text-indigo-600">
                          🔤 {item.qRom} • 🇻🇳 {item.qVi}
                        </div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.options.map((opt, oi) => {
                          const picked = sejongAnswers[idx] === oi;
                          let cls = 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300';
                          if (sejongSubmitted) {
                            if (oi === item.ans) cls = 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold';
                            else if (picked) cls = 'bg-rose-100 border-rose-500 text-rose-900';
                          } else if (picked) {
                            cls = 'bg-indigo-600 border-indigo-600 text-white font-bold';
                          }
                          return (
                            <button
                              key={oi}
                              disabled={sejongSubmitted}
                              onClick={() => setSejongAnswers((p) => ({ ...p, [idx]: oi }))}
                              className={`p-3 rounded-xl border text-left text-xs font-kr transition ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {sejongSubmitted && (
                        <div className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                          <strong>Giải thích:</strong> {item.explain}
                        </div>
                      )}
                    </div>
                  ))}

                  {!sejongSubmitted ? (
                    <button
                      onClick={handleSubmitSejong}
                      className="px-6 py-3 rounded-2xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700"
                    >
                      Nộp bài & Xếp loại trình độ
                    </button>
                  ) : (
                    <div className="p-5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2">
                      <div className="text-lg font-extrabold text-indigo-900">
                        Kết quả của {currentProfile.name}:{' '}
                        {currentProfile.sejongHistory[0]?.score}/
                        {currentProfile.sejongHistory[0]?.total} câu đúng (
                        {currentProfile.sejongHistory[0]?.pct}%)
                      </div>
                      <div className="text-sm font-bold text-emerald-700">
                        Xếp loại: {currentProfile.sejongHistory[0]?.level}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* History */}
            {currentProfile.sejongHistory.length > 0 && (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
                <h3 className="text-base font-extrabold text-slate-900">
                  Lịch sử thi của {currentProfile.name}
                </h3>
                <div className="space-y-2">
                  {currentProfile.sejongHistory.map((h, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <span>Ngày {h.date}</span>
                      <span className="font-bold text-indigo-700">
                        {h.score}/{h.total} ({h.pct}%)
                      </span>
                      <span className="font-semibold text-slate-700">{h.level}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: NOTEBOOK & MISTAKE BANK */}
        {activeTab === 'notebook' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                Sổ tay Từ vựng đã lưu ({currentProfile.savedWords.length})
              </h3>
              {currentProfile.savedWords.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Chưa có từ nào. Khi học từ vựng hoặc hội thoại, bấm "+ Sổ tay" để lưu vào đây nhé.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {currentProfile.savedWords.map((w) => (
                    <div
                      key={w.ko}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <KoBlock ko={w.ko} rom={w.rom} vi={w.vi} showHelper={true} />
                      <button
                        onClick={() => removeSavedWord(w.ko)}
                        className="text-xs text-rose-600 hover:underline font-semibold"
                      >
                        Xóa
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                Sổ tay Câu làm sai ({currentProfile.mistakeBank.length})
              </h3>
              {currentProfile.mistakeBank.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Tuyệt vời! Bạn chưa có câu làm sai nào trong Sách bài tập.
                </p>
              ) : (
                <div className="space-y-3">
                  {currentProfile.mistakeBank.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200 space-y-1.5 text-xs"
                    >
                      <div className="font-bold text-rose-800">Bài {m.lessonId}: {m.q}</div>
                      <div className="text-indigo-600">🔤 {m.qRom} • 🇻🇳 {m.qVi}</div>
                      <div className="font-bold text-emerald-700">
                        Đáp án đúng: <span className="font-kr">{m.correctAns}</span>
                      </div>
                      <div className="text-slate-600">{m.explain}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 8: CHEAT SHEET (NUMBERS & COUNTERS) */}
        {activeTab === 'cheatsheet' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
                <h3 className="text-lg font-extrabold text-slate-900">
                  Số Hán Hàn (일, 이, 삼...) — Dùng cho Ngày, Tháng, Phút, Tiền, SĐT
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {CHEAT_SHEET_DATA.sinoNumbers.map((n) => (
                    <div
                      key={n.num}
                      onClick={() => speakKorean(n.ko, 0.85)}
                      className="cursor-pointer p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-indigo-300 text-center"
                    >
                      <div className="text-xs font-bold text-slate-500">{n.num}</div>
                      <div className="text-lg font-kr font-extrabold text-slate-900">{n.ko}</div>
                      <div className="text-xs font-semibold text-indigo-600">{n.rom}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
                <h3 className="text-lg font-extrabold text-slate-900">
                  Số Thuần Hàn (하나, 둘, 셋...) — Dùng cho Giờ, Tuổi, Đếm số lượng
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {CHEAT_SHEET_DATA.nativeNumbers.map((n) => (
                    <div
                      key={n.num}
                      onClick={() => speakKorean(n.ko.split(' ')[0], 0.85)}
                      className="cursor-pointer p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-violet-300 text-center"
                    >
                      <div className="text-xs font-bold text-slate-500">{n.num}</div>
                      <div className="text-base font-kr font-extrabold text-slate-900">{n.ko}</div>
                      <div className="text-xs font-semibold text-violet-600">{n.rom}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-lg font-extrabold text-slate-900">
                Bảng Danh Từ Chỉ Đơn Vị Phổ Biến (단위 명사)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {CHEAT_SHEET_DATA.counters.map((c) => (
                  <div
                    key={c.unit}
                    onClick={() => speakKorean(c.ex.split('(')[0], 0.85)}
                    className="cursor-pointer p-4 rounded-2xl bg-indigo-50/40 border border-indigo-100 hover:border-indigo-300 space-y-1"
                  >
                    <div className="text-2xl font-kr font-extrabold text-indigo-700">
                      {c.unit} <span className="text-xs font-sans text-indigo-600">({c.rom})</span>
                    </div>
                    <div className="text-xs font-bold text-slate-800">{c.vi}</div>
                    <div className="text-xs text-slate-600 pt-1">{c.ex}</div>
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
              <h3 className="text-lg font-extrabold text-slate-900">
                Cấu hình Gemini API Key (Tùy chọn)
              </h3>
              <button
                onClick={() => setShowApiModal(false)}
                className="p-1.5 rounded-lg bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Web đã tích hợp sẵn bộ phân tích câu, phiên âm Alphabet và chấm bài tự động chạy không cần key. Nếu bạn muốn AI nhận xét sâu hơn cho bài viết và câu bất kỳ, hãy dán miễn phí Gemini API Key từ <strong>aistudio.google.com</strong> vào bên dưới:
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
