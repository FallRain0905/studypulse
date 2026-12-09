import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  FileText,
  Languages,
  PenTool,
  RotateCcw,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CET6_ERROR_SPOTS,
  CET6_PASSAGE_TASKS,
  CET6_PHRASE_TASKS,
  CET6_SENTENCE_TASKS,
  CET6_TRANSLATION_PATTERNS,
  CET6_TRANSLATION_STRUCTURES,
  CET6_TRANSLATION_TEST_META,
  CET6_TRANSLATION_VOCAB,
  CET6_VOCAB_QUIZ,
  CET6_WRITING_BODY_TEMPLATES,
  CET6_WRITING_GENERAL,
  CET6_WRITING_OVERVIEW,
  CET6_WRITING_TASK_TYPES,
  CET6_WRITING_TOPICS,
} from '../../data/cet6WritingData';
import { soundEngine } from '../../utils/sound';
import { SpotlightCard } from '../MotionPrimitives';

type SubTab = 'writing' | 'translation' | 'test';

const WRITING_TABS = [
  { id: 'writing' as const, label: '写作指南', icon: PenTool },
  { id: 'translation' as const, label: '翻译高频', icon: Languages },
  { id: 'test' as const, label: '综合测试', icon: FileText },
];

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" title={`出现频率 ${n}/5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`w-3 h-3 ${i < n ? 'fill-amber-400 text-amber-400' : 'text-zinc-400/40'}`}
        />
      ))}
    </span>
  );
}

export function Cet6WritingHubView({ level }: { level: 'cet4' | 'cet6' }) {
  const [subTab, setSubTab] = useState<SubTab>('writing');
  const [openTypes, setOpenTypes] = useState<Record<string, boolean>>({});
  const [openStructures, setOpenStructures] = useState<Record<string, boolean>>({});
  const [openPatterns, setOpenPatterns] = useState<Record<string, boolean>>({});
  const [revealedPassages, setRevealedPassages] = useState<Record<string, boolean>>({});

  // 综合测试作答状态
  const [vocabPicked, setVocabPicked] = useState<Record<string, string>>({});
  const [phraseInput, setPhraseInput] = useState<Record<string, string>>({});
  const [revealedPhrases, setRevealedPhrases] = useState<Record<string, boolean>>({});
  const [revealedTestSentences, setRevealedTestSentences] = useState<Record<string, boolean>>({});
  const [revealedErrors, setRevealedErrors] = useState<Record<string, boolean>>({});

  const vocabCorrect = useMemo(
    () => CET6_VOCAB_QUIZ.filter((q) => vocabPicked[q.id] === q.answer).length,
    [vocabPicked]
  );
  const vocabAnswered = Object.keys(vocabPicked).length;

  const resetTest = () => {
    setVocabPicked({});
    setPhraseInput({});
    setRevealedPhrases({});
    setRevealedTestSentences({});
    setRevealedPassages({});
    setRevealedErrors({});
    soundEngine.click();
  };

  if (level === 'cet4') {
    return (
      <div className="glass-panel-strong rounded-3xl p-8 text-center space-y-3 border border-amber-500/25">
        <Languages className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-lg font-extrabold">写作与翻译专栏仅面向六级</h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          四级侧请继续使用「真题库」中的翻译汇编与写作真题进行练习。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-12">
      {/* 专栏头部 */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-200/90 dark:border-white/[0.08] bg-gradient-to-br from-white via-zinc-50/90 to-amber-50/45 dark:from-[#16161a] dark:via-[#141418] dark:to-[#191714] text-zinc-900 dark:text-zinc-100 p-5 sm:p-6 md:p-8 shadow-lg shadow-zinc-950/[0.04] dark:shadow-2xl">
        <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-amber-300/18 dark:bg-amber-300/[0.05] blur-3xl" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/[0.05] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/[0.09] text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
            CET-6 写作与翻译专栏 · 7 类题型 · 8 大话题 · 3 大篇章结构
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl leading-[1.24]">
            六级主观题<span className="text-amber-600 dark:text-amber-300"> 写作模板 + 翻译高频</span>
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-3xl">
            {CET6_WRITING_OVERVIEW.summary}
          </p>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
            资料来源：{CET6_WRITING_OVERVIEW.title}（{CET6_WRITING_OVERVIEW.author}）·《四六级翻译 · 高频表达》·
            《六级翻译综合测试（一）》
          </div>
        </div>
      </section>

      {/* 子标签 */}
      <div className="glass-panel rounded-2xl p-2 flex flex-wrap items-center gap-1.5">
        {WRITING_TABS.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setSubTab(t.id);
                soundEngine.click();
              }}
              className={`relative px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'text-white dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="cet6-writing-subtab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-zinc-900 dark:bg-zinc-100 shadow-sm"
                />
              )}
              <t.icon className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================== 写作 ===================== */}
      {subTab === 'writing' && (
        <div className="space-y-6">
          {/* 题型分类 */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <PenTool className="w-4 h-4 text-amber-500" /> 一、7 类常见题型与开头模板
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {CET6_WRITING_TASK_TYPES.map((t) => {
                const open = openTypes[t.id] ?? t.frequency >= 5;
                return (
                  <SpotlightCard
                    key={t.id}
                    glowColor="rgba(217, 155, 38, 0.14)"
                    className="p-4 sm:p-5 space-y-3"
                  >
                    <button
                      onClick={() => {
                        setOpenTypes((prev) => ({ ...prev, [t.id]: !open }));
                        soundEngine.click();
                      }}
                      className="w-full flex items-start justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm">{t.name}</span>
                          <Stars n={t.frequency} />
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.feature}</p>
                      </div>
                      {open ? (
                        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                      )}
                    </button>

                    {open && (
                      <div className="space-y-2 pt-2 border-t border-zinc-500/12">
                        {t.openings.map((o, i) => (
                          <div
                            key={i}
                            className="rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 p-3 space-y-1"
                          >
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                              模板 {i + 1}
                            </div>
                            <p className="font-reading text-[14px] leading-[1.7] text-zinc-800 dark:text-zinc-100">
                              {o.en}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">{o.zh}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </SpotlightCard>
                );
              })}
            </div>
          </section>

          {/* 话题分类 */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-500" /> 二、8 大常考话题与高分素材句
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {CET6_WRITING_TOPICS.map((topic) => (
                <div
                  key={topic.id}
                  className="glass-panel-strong rounded-2xl p-4 sm:p-5 space-y-3 border border-zinc-200/80 dark:border-white/[0.08]"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-extrabold text-sm">{topic.category}</span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {topic.share}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    高频子话题：{topic.subtopics}
                  </p>
                  <div className="space-y-2">
                    {topic.sentences.map((s, i) => (
                      <div
                        key={i}
                        className="rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 p-3 space-y-1"
                      >
                        <p className="font-reading text-[14px] leading-[1.7] text-zinc-800 dark:text-zinc-100">
                          {s.en}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{s.zh}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 分题型高分模板句 */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-500" /> 三、分题型高分模板句（开头 / 论证 / 结尾）
            </h2>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              {CET6_WRITING_BODY_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="glass-panel-strong rounded-2xl p-4 sm:p-5 space-y-3 border border-zinc-200/80 dark:border-white/[0.08]"
                >
                  <div className="font-extrabold text-sm text-amber-600 dark:text-amber-300">
                    {tpl.name}
                  </div>
                  <div className="space-y-2">
                    {tpl.sentences.map((s, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-900/[0.06] dark:bg-white/[0.08] text-zinc-600 dark:text-zinc-300 mt-1">
                          {s.role}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-reading text-[14px] leading-[1.7] text-zinc-800 dark:text-zinc-100">
                            {s.en}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">{s.zh}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 通用过渡与收尾 */}
          <section className="glass-panel rounded-3xl p-4 sm:p-6 space-y-3">
            <h2 className="text-base font-extrabold">四、通用过渡与收尾万能句</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                CET6_WRITING_GENERAL.opening,
                CET6_WRITING_GENERAL.transitions,
                CET6_WRITING_GENERAL.reasoning,
                CET6_WRITING_GENERAL.closing,
              ].map((g) => (
                <div
                  key={g.label}
                  className="rounded-2xl bg-zinc-500/[0.06] border border-zinc-500/12 p-3.5 space-y-1"
                >
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    {g.label}
                  </div>
                  <p className="font-reading text-[14px] leading-[1.7] text-zinc-800 dark:text-zinc-100">
                    {g.en}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{g.zh}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 备考提示 */}
          <section className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-3 border border-rose-500/25">
            <h2 className="text-base font-extrabold flex items-center gap-2 text-rose-600 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4" /> 五、备考提示（高频失分点自查）
            </h2>
            <ul className="space-y-2 text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-200 leading-relaxed">
              {CET6_WRITING_OVERVIEW.examTips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* ===================== 翻译 ===================== */}
      {subTab === 'translation' && (
        <div className="space-y-6">
          {/* 高频话题词 */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <Languages className="w-4 h-4 text-amber-500" /> 一、必备话题词、词组
            </h2>
            <div className="space-y-4">
              {CET6_TRANSLATION_VOCAB.map((v) => (
                <div
                  key={v.id}
                  className="glass-panel-strong rounded-2xl p-4 sm:p-5 space-y-3 border border-zinc-200/80 dark:border-white/[0.08]"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      高频话题
                    </span>
                    <span className="font-extrabold text-sm">{v.topic}</span>
                    <span className="ml-auto text-[11px] font-mono text-zinc-500">
                      {v.pairs.length} 组
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                    {v.pairs.map((p, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 text-xs"
                      >
                        <span className="text-zinc-700 dark:text-zinc-300 shrink-0">{p.zh}</span>
                        <span className="font-reading text-[13px] text-zinc-900 dark:text-amber-200 text-right">
                          {p.en}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 高频句式 */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sky-500" /> 二、高频句式（真题原句对照）
            </h2>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
              {CET6_TRANSLATION_PATTERNS.map((p) => {
                const open = openPatterns[p.id] ?? true;
                return (
                  <div
                    key={p.id}
                    className="glass-panel-strong rounded-2xl p-4 sm:p-5 space-y-3 border border-zinc-200/80 dark:border-white/[0.08]"
                  >
                    <button
                      onClick={() => {
                        setOpenPatterns((prev) => ({ ...prev, [p.id]: !open }));
                        soundEngine.click();
                      }}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="font-extrabold text-sm text-amber-600 dark:text-amber-300">
                        {p.pattern}
                      </span>
                      {open ? (
                        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                      )}
                    </button>
                    {open && (
                      <div className="space-y-2.5 pt-2 border-t border-zinc-500/12">
                        {p.examples.map((ex, i) => (
                          <div
                            key={i}
                            className="rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 p-3 space-y-1.5"
                          >
                            <p className="text-xs text-zinc-600 dark:text-zinc-300">{ex.zh}</p>
                            <p className="font-reading text-[14px] leading-[1.7] text-zinc-900 dark:text-emerald-200">
                              {ex.en}
                            </p>
                            <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-500/12 text-zinc-500">
                              {ex.source}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 常见篇章结构 */}
          <section className="space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-500" /> 三、常见篇章结构模板
            </h2>
            <div className="space-y-3.5">
              {CET6_TRANSLATION_STRUCTURES.map((s) => {
                const open = openStructures[s.id] ?? true;
                return (
                  <div
                    key={s.id}
                    className="glass-panel-strong rounded-2xl p-4 sm:p-5 space-y-3 border border-zinc-200/80 dark:border-white/[0.08]"
                  >
                    <button
                      onClick={() => {
                        setOpenStructures((prev) => ({ ...prev, [s.id]: !open }));
                        soundEngine.click();
                      }}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="font-extrabold text-sm">{s.name}</span>
                      {open ? (
                        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                      )}
                    </button>

                    {open && (
                      <div className="space-y-3 pt-2 border-t border-zinc-500/12">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <div className="rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 p-3 space-y-1">
                            <div className="text-[10px] font-bold uppercase text-zinc-500">
                              中文骨架
                            </div>
                            <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                              {s.zhTemplate}
                            </p>
                          </div>
                          <div className="rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 p-3 space-y-1">
                            <div className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                              英文模板
                            </div>
                            <p className="font-reading text-[13px] leading-relaxed text-zinc-900 dark:text-emerald-200 whitespace-pre-line">
                              {s.enTemplate}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-[11px] font-bold text-zinc-500">代表考题</div>
                          {s.examples.map((ex, i) => (
                            <div
                              key={i}
                              className="rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 p-3 space-y-1.5"
                            >
                              <p className="text-xs text-zinc-600 dark:text-zinc-300">{ex.zh}</p>
                              <p className="font-reading text-[14px] leading-[1.7] text-zinc-900 dark:text-emerald-200">
                                {ex.en}
                              </p>
                              <span className="inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-500/12 text-zinc-500">
                                {ex.source}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ===================== 综合测试 ===================== */}
      {subTab === 'test' && (
        <div className="space-y-6">
          {/* 测试说明 */}
          <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold">{CET6_TRANSLATION_TEST_META.title}</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  满分 {CET6_TRANSLATION_TEST_META.totalScore} 分 · 建议按各部分时长限时完成
                </p>
              </div>
              <button
                onClick={resetTest}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-500/12 hover:bg-zinc-500/20 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 重置作答
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {CET6_TRANSLATION_TEST_META.sections.map((s) => (
                <span
                  key={s.name}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-500/10 text-zinc-600 dark:text-zinc-300"
                >
                  {s.name} · {s.score} 分 / {s.minutes} 分钟
                </span>
              ))}
            </div>
          </section>

          {/* 一、高频词汇速记 */}
          <section className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4 border border-zinc-200/80 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold">
                一、高频词汇速记（20 分 · 10 分钟）
              </h3>
              <span className="text-xs font-mono text-zinc-500">
                正确 {vocabCorrect} / 已答 {vocabAnswered} / 共 {CET6_VOCAB_QUIZ.length}
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {CET6_VOCAB_QUIZ.map((q, idx) => {
                const picked = vocabPicked[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08]">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-sm">{q.zh}</span>
                      {picked && (
                        <span className="ml-auto">
                          {picked === q.answer ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-500" />
                          )}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {q.options.map((opt) => {
                        const isPicked = picked === opt;
                        const isAnswer = opt === q.answer;
                        let cls =
                          'border-zinc-500/18 bg-zinc-500/[0.04] hover:border-amber-400/60 text-zinc-700 dark:text-zinc-200';
                        if (picked) {
                          if (isAnswer) cls = 'border-emerald-500/70 bg-emerald-500/14 text-emerald-700 dark:text-emerald-300 font-bold';
                          else if (isPicked) cls = 'border-rose-500/70 bg-rose-500/14 text-rose-600 dark:text-rose-300';
                          else cls = 'border-zinc-500/10 opacity-55 text-zinc-500';
                        }
                        return (
                          <button
                            key={opt}
                            onClick={() => {
                              if (picked) return;
                              setVocabPicked((prev) => ({ ...prev, [q.id]: opt }));
                              soundEngine.click();
                            }}
                            className={`text-left px-2.5 py-2 rounded-xl border font-reading text-[13px] transition-all ${
                              picked ? 'cursor-default' : 'cursor-pointer'
                            } ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 二、短语搭配填空 */}
          <section className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4 border border-zinc-200/80 dark:border-white/[0.08]">
            <h3 className="text-sm font-extrabold">二、短语搭配填空（20 分 · 10 分钟）</h3>
            <div className="space-y-3.5">
              {CET6_PHRASE_TASKS.map((t, idx) => {
                const shown = revealedPhrases[t.id] ?? false;
                return (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08] shrink-0">
                        {idx + 1}
                      </span>
                      <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200">{t.zh}</p>
                    </div>
                    <p className="font-reading text-[14px] leading-[1.8] text-zinc-900 dark:text-zinc-100">
                      {t.sentence}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={phraseInput[t.id] ?? ''}
                        onChange={(e) =>
                          setPhraseInput((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="按空位顺序填写，用分号 ; 分隔"
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#111114] border border-zinc-300 dark:border-white/[0.1] text-xs outline-none focus:border-amber-500/60"
                      />
                      <button
                        onClick={() => {
                          setRevealedPhrases((prev) => ({ ...prev, [t.id]: !shown }));
                          soundEngine.click();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-500/12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> {shown ? '隐藏答案' : '看答案'}
                      </button>
                    </div>
                    {shown && (
                      <div className="text-xs text-emerald-600 dark:text-emerald-300 font-reading">
                        答案：{t.answers.join(' ; ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 三、句式结构翻译 */}
          <section className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4 border border-zinc-200/80 dark:border-white/[0.08]">
            <h3 className="text-sm font-extrabold">三、句式结构翻译（30 分 · 15 分钟）</h3>
            <div className="space-y-3.5">
              {CET6_SENTENCE_TASKS.map((t, idx) => {
                const shown = revealedTestSentences[t.id] ?? false;
                return (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-3.5 space-y-2.5"
                  >
                    <div className="text-[11px] font-bold text-amber-600 dark:text-amber-300 whitespace-pre-line">
                      {t.template}
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08] shrink-0">
                        {idx + 1}
                      </span>
                      <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-200">{t.zh}</p>
                    </div>
                    <button
                      onClick={() => {
                        setRevealedTestSentences((prev) => ({ ...prev, [t.id]: !shown }));
                        soundEngine.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-500/12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" /> {shown ? '隐藏参考译文' : '看参考译文'}
                    </button>
                    {shown && (
                      <p className="font-reading text-[14px] leading-[1.75] text-emerald-700 dark:text-emerald-300 pt-1 border-t border-zinc-500/12">
                        {t.reference}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 四、综合翻译实战 */}
          <section className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4 border border-zinc-200/80 dark:border-white/[0.08]">
            <h3 className="text-sm font-extrabold">四、综合翻译实战（30 分 · 20 分钟）</h3>
            <div className="space-y-4">
              {CET6_PASSAGE_TASKS.map((t) => {
                const shown = revealedPassages[t.id] ?? false;
                return (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-4 space-y-3"
                  >
                    <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {t.kind}
                    </span>
                    <p className="text-sm leading-[1.9] text-zinc-800 dark:text-zinc-200">{t.zh}</p>
                    <button
                      onClick={() => {
                        setRevealedPassages((prev) => ({ ...prev, [t.id]: !shown }));
                        soundEngine.click();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-500/12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" /> {shown ? '隐藏参考译文' : '看参考译文与采分点'}
                    </button>
                    {shown && (
                      <div className="space-y-3 pt-2 border-t border-zinc-500/12">
                        <p className="font-reading text-[14.5px] leading-[1.8] text-emerald-700 dark:text-emerald-300">
                          {t.reference}
                        </p>
                        <div className="rounded-xl bg-amber-500/[0.08] border border-amber-500/20 p-3 space-y-1.5">
                          <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            采分点
                          </div>
                          <ul className="space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                            {t.keyPoints.map((kp, i) => (
                              <li key={i}>• {kp}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 五、易错点辨析 */}
          <section className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4 border border-rose-500/25">
            <h3 className="text-sm font-extrabold flex items-center gap-2 text-rose-600 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4" /> 五、易错点辨析（10 分 · 5 分钟）
            </h3>
            <div className="space-y-3">
              {CET6_ERROR_SPOTS.map((e, idx) => {
                const shown = revealedErrors[e.id] ?? false;
                return (
                  <div
                    key={e.id}
                    className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-3.5 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08] shrink-0">
                        {idx + 1}
                      </span>
                      <p className="font-reading text-[14px] leading-[1.7] text-rose-600 dark:text-rose-300 line-through decoration-rose-500/60">
                        {e.wrong}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setRevealedErrors((prev) => ({ ...prev, [e.id]: !shown }));
                        soundEngine.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-500/12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" /> {shown ? '隐藏改错' : '看改错'}
                    </button>
                    {shown && (
                      <div className="space-y-1 pt-1.5 border-t border-zinc-500/12">
                        <p className="text-xs text-amber-700 dark:text-amber-300">{e.analysis}</p>
                        <p className="font-reading text-[14px] leading-[1.7] text-emerald-700 dark:text-emerald-300">
                          {e.right}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="rounded-xl bg-amber-500/[0.08] border border-amber-500/20 p-3 text-xs text-zinc-700 dark:text-zinc-300">
              <strong className="text-amber-700 dark:text-amber-300">课后作业：</strong>
              {CET6_TRANSLATION_TEST_META.homework}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
