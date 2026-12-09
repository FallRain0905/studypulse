import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Eye,
  FileCode2,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  MOCK_EXAM_LABS,
  MOCK_EXAM_MCQ,
  MOCK_EXAM_META,
} from '../data/mockExamData';
import type { CodingLab, McqQuestion, OptionKey } from '../types';
import { normalizeOutput, runPythonCode } from '../utils/pythonRunner';
import { PythonCodeBlock, RichText } from '../utils/highlight';
import { soundEngine } from '../utils/sound';
import { ProgressRing, SpotlightCard } from './MotionPrimitives';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

type SectionId = 'mcq' | 'fill' | 'coding';
type Stage = 'intro' | 'running' | 'grading' | 'result';

/** 6 道编程题的判分结果 */
interface LabGrade {
  labId: string;
  passed: boolean;
  /** 满分 10；填空题按空数折算 */
  score: number;
  maxScore: number;
  stdout: string;
  stderr: string;
  reason: string;
}

const FILL_LABS = MOCK_EXAM_LABS.filter((l) => l.type === 'fill-blank');
const CODING_LABS = MOCK_EXAM_LABS.filter((l) => l.type === 'coding');

const SECTIONS: Array<{
  id: SectionId;
  examTypeNo: string;
  name: string;
  count: number;
  each: number;
  total: number;
}> = [
  { id: 'mcq', examTypeNo: '①', name: '单选题', count: MOCK_EXAM_MCQ.length, each: 2, total: 40 },
  { id: 'fill', examTypeNo: '③', name: '程序片段填空题', count: FILL_LABS.length, each: 10, total: 30 },
  { id: 'coding', examTypeNo: '②', name: '编程题', count: CODING_LABS.length, each: 10, total: 30 },
];

/** 把填空题模板按学生作答拼接成可执行代码 */
function stitchLab(lab: CodingLab, blankVals: Record<string, string>): string {
  if (lab.type !== 'fill-blank' || !lab.templateCode) return lab.starterCode;
  let result = lab.templateCode;
  for (const slot of lab.blanks ?? []) {
    result = result.replace(`{{${slot.id}}}`, blankVals[slot.id] ?? '');
  }
  return result;
}

export function MockExamPaperView({
  onBack,
  onComplete,
}: {
  onBack: () => void;
  /** 交卷后把成绩写入历史记录 */
  onComplete?: (record: {
    title: string;
    correct: number;
    total: number;
    scorePercent: number;
    durationSec: number;
    chapterBreakdown: Record<number, { total: number; correct: number }>;
  }) => void;
}) {
  const [stage, setStage] = useState<Stage>('intro');
  const [section, setSection] = useState<SectionId>('mcq');
  const [mcqIdx, setMcqIdx] = useState(0);
  const [labIdx, setLabIdx] = useState(0);

  const [mcqAnswers, setMcqAnswers] = useState<Record<number, OptionKey>>({});
  const [labCode, setLabCode] = useState<Record<string, string>>({});
  const [labBlanks, setLabBlanks] = useState<Record<string, Record<string, string>>>({});
  const [grades, setGrades] = useState<Record<string, LabGrade>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const [remainingSec, setRemainingSec] = useState(MOCK_EXAM_META.durationMinutes * 60);

  // 初始化编程题作答状态
  useEffect(() => {
    const code: Record<string, string> = {};
    const blanks: Record<string, Record<string, string>> = {};
    for (const lab of MOCK_EXAM_LABS) {
      code[lab.id] = lab.starterCode;
      if (lab.type === 'fill-blank') {
        blanks[lab.id] = {};
        for (const slot of lab.blanks ?? []) blanks[lab.id][slot.id] = '';
      }
    }
    setLabCode(code);
    setLabBlanks(blanks);
  }, []);

  const answeredMcq = Object.keys(mcqAnswers).length;
  const labs = section === 'fill' ? FILL_LABS : CODING_LABS;
  const currentLab = labs[labIdx] ?? labs[0];

  const answeredLabCount = useMemo(() => {
    let n = 0;
    for (const lab of MOCK_EXAM_LABS) {
      if (lab.type === 'fill-blank') {
        const vals = labBlanks[lab.id] ?? {};
        if (Object.values(vals).some((v) => v.trim())) n += 1;
      } else if ((labCode[lab.id] ?? '').trim() && labCode[lab.id] !== lab.starterCode) {
        n += 1;
      }
    }
    return n;
  }, [labCode, labBlanks]);

  // 倒计时
  useEffect(() => {
    if (stage !== 'running') return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage === 'running' && remainingSec === 0) {
      void handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, remainingSec]);

  function startExam() {
    setMcqAnswers({});
    setGrades({});
    setRevealed({});
    setMcqIdx(0);
    setLabIdx(0);
    setSection('mcq');
    setRemainingSec(MOCK_EXAM_META.durationMinutes * 60);
    setStage('running');
    soundEngine.click();
  }

  /** 交卷：单选直接判，6 道编程题逐题跑 Python */
  async function handleSubmit() {
    setStage('grading');
    soundEngine.click();

    const result: Record<string, LabGrade> = {};
    for (const lab of MOCK_EXAM_LABS) {
      const executable =
        lab.type === 'fill-blank' ? stitchLab(lab, labBlanks[lab.id] ?? {}) : labCode[lab.id] ?? '';
      try {
        const res = await runPythonCode({
          code: executable,
          stdin: lab.defaultStdin ?? '',
          files: lab.virtualFiles ?? {},
          readOutputFile: lab.expectedOutputFile,
        });

        const actualRaw = lab.expectedOutputFile ? (res.outputFileContent ?? '') : res.stdout;
        let passed: boolean;
        let reason: string;

        if (!res.ok) {
          passed = false;
          reason = res.stderr ? '运行报错' : '运行失败';
        } else if (lab.expectedOutputFile) {
          // 文件题：只要求成功生成目标文件且内容非空
          passed = (res.outputFileContent ?? '').trim().length > 0;
          reason = passed ? '已生成目标文件' : `未生成 ${lab.expectedOutputFile}`;
        } else {
          passed = normalizeOutput(actualRaw) === normalizeOutput(lab.expectedOutput);
          reason = passed ? '输出与样例一致' : '输出与样例不一致';
        }

        result[lab.id] = {
          labId: lab.id,
          passed,
          score: passed ? 10 : 0,
          maxScore: 10,
          stdout: res.stdout,
          stderr: res.stderr,
          reason,
        };
      } catch (err) {
        result[lab.id] = {
          labId: lab.id,
          passed: false,
          score: 0,
          maxScore: 10,
          stdout: '',
          stderr: err instanceof Error ? err.message : String(err),
          reason: '判题异常',
        };
      }
    }

    setGrades(result);
    setStage('result');

    const mcqScore = MOCK_EXAM_MCQ.reduce(
      (sum, q) => sum + (mcqAnswers[q.id] === q.answer ? 2 : 0),
      0
    );
    const labScore = Object.values(result).reduce((s, g) => s + g.score, 0);
    const total = mcqScore + labScore;

    // 写入历史：按章节统计单选正确率，便于回看薄弱章节
    const chapterBreakdown: Record<number, { total: number; correct: number }> = {};
    for (const q of MOCK_EXAM_MCQ) {
      if (!chapterBreakdown[q.chapter]) chapterBreakdown[q.chapter] = { total: 0, correct: 0 };
      chapterBreakdown[q.chapter].total += 1;
      if (mcqAnswers[q.id] === q.answer) chapterBreakdown[q.chapter].correct += 1;
    }
    onComplete?.({
      title: MOCK_EXAM_META.title,
      correct: mcqScore + labScore,
      total: MOCK_EXAM_META.totalScore,
      scorePercent: total,
      durationSec: Math.max(1, MOCK_EXAM_META.durationMinutes * 60 - remainingSec),
      chapterBreakdown,
    });

    if (total >= 80) {
      soundEngine.fanfare();
      confetti({
        particleCount: 95,
        spread: 85,
        origin: { y: 0.6 },
        colors: ['#10b981', '#06b6d4', '#f59e0b', '#a855f7'],
      });
    }
  }

  const mcqScore = useMemo(
    () => MOCK_EXAM_MCQ.reduce((s, q) => s + (mcqAnswers[q.id] === q.answer ? 2 : 0), 0),
    [mcqAnswers]
  );
  const labScore = useMemo(
    () => Object.values(grades).reduce((s, g) => s + g.score, 0),
    [grades]
  );
  const totalScore = mcqScore + labScore;

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const urgent = remainingSec <= 300;

  /* ============================== 考试说明 ============================== */
  if (stage === 'intro') {
    return (
      <div className="space-y-5 pb-12">
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-500/12 hover:bg-zinc-500/20 text-xs font-semibold cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> 返回模考中心
          </button>
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-zinc-200/90 dark:border-white/[0.08] bg-gradient-to-br from-white via-zinc-50/90 to-amber-50/45 dark:from-[#16161a] dark:via-[#141418] dark:to-[#191714] text-zinc-900 dark:text-zinc-100 p-5 sm:p-6 md:p-8 shadow-lg space-y-4">
          <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-amber-300/18 dark:bg-amber-300/[0.05] blur-3xl" />
          <div className="relative z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-500/30 text-xs font-bold text-amber-700 dark:text-amber-300">
              <Award className="w-3.5 h-3.5" /> 独立试卷 · 满分 {MOCK_EXAM_META.totalScore} 分 · 限时{' '}
              {MOCK_EXAM_META.durationMinutes} 分钟
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl leading-[1.24]">
              {MOCK_EXAM_META.title}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              这是一份完整的模拟试卷，按老师《考试说明》的三大题型组织，交卷后自动判分并给出逐题解析。
            </p>
            <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              {MOCK_EXAM_META.notes.map((n, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 试卷结构 */}
        <section className="space-y-3">
          <h2 className="text-base font-extrabold">试卷结构（对应考试三大题型）</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SECTIONS.map((s) => (
              <SpotlightCard
                key={s.id}
                glowColor="rgba(217, 155, 38, 0.14)"
                className="p-5 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 font-mono font-extrabold text-sm flex items-center justify-center">
                    {s.examTypeNo}
                  </span>
                  <span className="font-extrabold text-sm">{s.name}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono px-3 py-2 rounded-xl bg-zinc-500/10">
                  <span>{s.count} 题 × {s.each} 分</span>
                  <span className="font-extrabold text-amber-600 dark:text-amber-300">
                    {s.total} 分
                  </span>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-5 space-y-3">
          <h2 className="text-base font-extrabold">知识点分布（从真题反推考点权重）</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {MOCK_EXAM_META.knowledgeDistribution.map((k) => (
              <div
                key={k.topic}
                className="flex items-start justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-500/[0.06] border border-zinc-500/12 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-zinc-800 dark:text-zinc-100">{k.topic}</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">{k.items}</div>
                </div>
                <span className="shrink-0 font-mono font-extrabold px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {k.count} 题
                </span>
              </div>
            ))}
          </div>
        </section>

        <button
          onClick={startExam}
          className="btn-shimmer w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-extrabold text-sm shadow-lg cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" /> 开始考试（{MOCK_EXAM_META.durationMinutes} 分钟）
        </button>
      </div>
    );
  }

  /* ============================== 判分中 ============================== */
  if (stage === 'grading') {
    return (
      <div className="glass-panel-strong rounded-3xl p-12 text-center space-y-4">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin mx-auto" />
        <h2 className="text-lg font-extrabold">正在判分…</h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          单选题直接判分；6 道编程题正在逐题运行 Python 校验输出，请稍候。
        </p>
      </div>
    );
  }

  /* ============================== 成绩报告 ============================== */
  if (stage === 'result') {
    const passed = totalScore >= 60;
    return (
      <div className="space-y-6 pb-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel-strong rounded-3xl p-5 sm:p-6 md:p-8 flex flex-col lg:flex-row items-center justify-between gap-5 sm:gap-6"
        >
          <div className="flex items-center gap-6">
            <ProgressRing
              percent={totalScore}
              size={112}
              strokeWidth={10}
              color={totalScore >= 80 ? '#10b981' : passed ? '#d99b26' : '#f43f5e'}
              label={`${totalScore}分`}
            />
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-300">
                <Sparkles className="w-3.5 h-3.5" /> {MOCK_EXAM_META.title} · 成绩报告
              </div>
              <h2 className="text-2xl font-extrabold">
                {totalScore} / {MOCK_EXAM_META.totalScore} 分
              </h2>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {passed ? '已达 60 分及格线' : '未达 60 分，建议对照解析查漏补缺'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={startExam}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-bold text-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> 重考
            </button>
            <button
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl bg-zinc-500/12 hover:bg-zinc-500/20 text-sm font-semibold cursor-pointer"
            >
              返回
            </button>
          </div>
        </motion.div>

        {/* 分题型得分 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SECTIONS.map((s) => {
            const got =
              s.id === 'mcq'
                ? mcqScore
                : Object.values(grades)
                    .filter((g) =>
                      (s.id === 'fill' ? FILL_LABS : CODING_LABS).some((l) => l.id === g.labId)
                    )
                    .reduce((sum, g) => sum + g.score, 0);
            const pct = Math.round((got / s.total) * 100);
            return (
              <div
                key={s.id}
                className="glass-panel rounded-2xl p-5 space-y-2.5 border border-zinc-200/80 dark:border-white/[0.08]"
              >
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-300 font-mono font-extrabold text-xs flex items-center justify-center">
                    {s.examTypeNo}
                  </span>
                  <span className="font-bold text-sm">{s.name}</span>
                </div>
                <div className="text-2xl font-extrabold font-mono">
                  {got}
                  <span className="text-xs font-normal text-zinc-500"> / {s.total} 分</span>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full ${
                      pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* 易错点速记 */}
        <div className="glass-panel rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> 易错点速记（从本卷反推）
          </h3>
          <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
            {MOCK_EXAM_META.pitfalls.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-mono text-amber-500 shrink-0">{i + 1}.</span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* 单选解析 */}
        <div className="space-y-3">
          <h3 className="text-base font-extrabold">① 单选题解析（{MOCK_EXAM_MCQ.length} 题）</h3>
          {MOCK_EXAM_MCQ.map((q, idx) => {
            const picked = mcqAnswers[q.id];
            const ok = picked === q.answer;
            return (
              <div
                key={q.id}
                className={`glass-panel rounded-2xl p-5 border space-y-3 ${
                  ok ? 'border-emerald-500/25' : 'border-rose-500/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-zinc-500">
                    第 {idx + 1} 题 · 第 {q.chapter} 章 · {q.section}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      ok ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    {ok ? '正确 +2 分' : `你的答案：${picked ?? '未答'} ｜ 正确答案：${q.answer}`}
                  </span>
                </div>
                <div className="font-semibold text-sm">
                  <RichText text={q.stem} />
                </div>
                {q.code && <PythonCodeBlock code={q.code} compact />}
                <div className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-500/10 rounded-xl p-3">
                  <strong className="text-emerald-600 dark:text-emerald-300">解析：</strong>
                  <RichText text={q.explanation} />
                </div>
              </div>
            );
          })}
        </div>

        {/* 编程题解析 */}
        <div className="space-y-3">
          <h3 className="text-base font-extrabold">②③ 填空与编程题解析（6 题）</h3>
          {MOCK_EXAM_LABS.map((lab) => {
            const g = grades[lab.id];
            const show = revealed[lab.id];
            return (
              <div
                key={lab.id}
                className={`glass-panel rounded-2xl p-5 border space-y-3 ${
                  g?.passed ? 'border-emerald-500/25' : 'border-rose-500/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold">
                    {lab.type === 'fill-blank' ? '③ 填空' : '② 编程'} · {lab.title}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      g?.passed ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {g?.passed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    {g ? `${g.reason} · ${g.score}/${g.maxScore} 分` : '未判分'}
                  </span>
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-300">{lab.description}</p>

                {g && !g.passed && g.stderr && (
                  <pre className="text-[11px] p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 whitespace-pre-wrap overflow-x-auto">
                    {g.stderr.slice(0, 800)}
                  </pre>
                )}
                {g && g.stdout && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-zinc-500">你的程序输出</div>
                    <pre className="text-[11px] p-3 rounded-xl bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap overflow-x-auto">
                      {g.stdout.slice(0, 800)}
                    </pre>
                  </div>
                )}

                <button
                  onClick={() => setRevealed((prev) => ({ ...prev, [lab.id]: !show }))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-500/12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                >
                  <Eye className="w-3 h-3" /> {show ? '收起参考答案' : '看参考答案与解析'}
                </button>

                {show && (
                  <div className="space-y-2.5 pt-2 border-t border-zinc-500/12">
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                      参考答案
                    </div>
                    <PythonCodeBlock code={lab.referenceAnswer} compact />
                    <div className="text-[11px] font-bold text-zinc-500">期望输出</div>
                    <pre className="text-[11px] p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap overflow-x-auto">
                      {lab.expectedOutput || `（生成文件 ${lab.expectedOutputFile}）`}
                    </pre>
                    <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                      {lab.explanation.map((e, i) => (
                        <li key={i}>• {e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ============================== 答题中 ============================== */
  const currentQ: McqQuestion | undefined = MOCK_EXAM_MCQ[mcqIdx];

  return (
    <div className="space-y-4 pb-12">
      {/* 顶部状态栏 */}
      <div className="glass-panel-strong rounded-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 md:sticky md:top-20 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-extrabold text-sm truncate">{MOCK_EXAM_META.title}</span>
          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-zinc-500/12 text-zinc-500 shrink-0">
            单选 {answeredMcq}/{MOCK_EXAM_MCQ.length} · 编程 {answeredLabCount}/{MOCK_EXAM_LABS.length}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 font-mono text-sm font-extrabold px-3.5 py-1.5 rounded-xl border ${
              urgent
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-500 animate-pulse'
                : 'bg-zinc-900/[0.06] dark:bg-white/[0.07] border-zinc-300 dark:border-white/[0.12]'
            }`}
          >
            <Clock className="w-4 h-4" />
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <button
            onClick={() => void handleSubmit()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs shadow-sm cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> 交卷判分
          </button>
        </div>
      </div>

      {/* 题型分区切换 */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => {
              setSection(s.id);
              setLabIdx(0);
              soundEngine.click();
            }}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              section === s.id
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                : 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/18'
            }`}
          >
            <span>{s.examTypeNo}</span>
            <span>{s.name}</span>
            <span className="font-mono text-[10px] opacity-75">{s.total} 分</span>
          </button>
        ))}
      </div>

      {/* ① 单选题 */}
      {section === 'mcq' && currentQ && (
        <div className="space-y-4">
          <div className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-bold px-2.5 py-1 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08]">
                第 {mcqIdx + 1} / {MOCK_EXAM_MCQ.length} 题 · 2 分 · 第 {currentQ.chapter} 章
              </span>
              <span className="text-zinc-500">{currentQ.section}</span>
            </div>

            <h2 className="text-base sm:text-lg font-bold leading-relaxed">
              <RichText text={currentQ.stem} />
            </h2>
            {currentQ.code && <PythonCodeBlock code={currentQ.code} />}

            <div className="space-y-2.5">
              {OPTION_KEYS.map((key) => {
                const selected = mcqAnswers[currentQ.id] === key;
                return (
                  <button
                    key={key}
                    onClick={() => {
                      setMcqAnswers((prev) => ({ ...prev, [currentQ.id]: key }));
                      soundEngine.click();
                    }}
                    className={`w-full text-left flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      selected
                        ? 'border-amber-500/70 bg-amber-500/10 shadow-sm'
                        : 'border-zinc-500/18 bg-zinc-500/[0.04] hover:border-zinc-400/50 dark:hover:border-white/25'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-xl font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                        selected
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-500/15 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {key}
                    </span>
                    <span className="text-sm font-medium">
                      <RichText text={currentQ.options[key]} />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-zinc-500/15">
              <button
                onClick={() => setMcqIdx((i) => Math.max(0, i - 1))}
                disabled={mcqIdx === 0}
                className="px-4 py-2 rounded-xl bg-zinc-500/12 disabled:opacity-35 text-sm font-semibold cursor-pointer"
              >
                ← 上一题
              </button>
              {mcqIdx < MOCK_EXAM_MCQ.length - 1 ? (
                <button
                  onClick={() => setMcqIdx((i) => i + 1)}
                  className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-sm font-bold cursor-pointer"
                >
                  下一题 <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => {
                    setSection('fill');
                    setLabIdx(0);
                  }}
                  className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold cursor-pointer"
                >
                  去做填空题 <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* 答题卡 */}
          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3">
            <h3 className="font-bold text-sm">单选题答题卡</h3>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
              {MOCK_EXAM_MCQ.map((q, idx) => {
                const done = Boolean(mcqAnswers[q.id]);
                return (
                  <button
                    key={q.id}
                    onClick={() => setMcqIdx(idx)}
                    className={`h-9 rounded-xl font-mono text-xs font-bold border cursor-pointer transition-all ${
                      idx === mcqIdx ? 'ring-2 ring-amber-400 scale-105' : ''
                    } ${
                      done
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500'
                        : 'bg-zinc-500/10 border-transparent text-zinc-500'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ②③ 填空 / 编程题 */}
      {section !== 'mcq' && currentLab && (
        <div className="space-y-4">
          <div className="glass-panel-strong rounded-3xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-bold px-2.5 py-1 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08]">
                第 {labIdx + 1} / {labs.length} 题 · 10 分
              </span>
              <span className="text-amber-600 dark:text-amber-300 font-bold">
                {currentLab.type === 'fill-blank' ? '③ 程序片段填空' : '② 编程题'}
              </span>
            </div>

            <h2 className="text-base sm:text-lg font-extrabold">{currentLab.title}</h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {currentLab.description}
            </p>

            <div className="rounded-2xl bg-amber-500/[0.08] border border-amber-500/20 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">作答要求</div>
              <ul className="space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                {currentLab.requirements.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </div>

            {currentLab.sampleOutputDesc && (
              <div className="text-xs text-zinc-500">
                期望输出：{currentLab.sampleOutputDesc}
              </div>
            )}

            {/* 填空题：逐空填写 */}
            {currentLab.type === 'fill-blank' ? (
              <div className="space-y-3">
                <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5" /> 完整代码模板（空位用下方输入框填写）
                </div>
                <PythonCodeBlock code={currentLab.templateCode ?? ''} />
                <div className="space-y-2.5">
                  {(currentLab.blanks ?? []).map((slot) => (
                    <div key={slot.id} className="space-y-1">
                      <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-200">
                        {slot.label}
                      </label>
                      <div className="text-[11px] text-amber-600 dark:text-amber-300">
                        {slot.indentHint}
                      </div>
                      {slot.multiline ? (
                        <textarea
                          value={labBlanks[currentLab.id]?.[slot.id] ?? ''}
                          onChange={(e) =>
                            setLabBlanks((prev) => ({
                              ...prev,
                              [currentLab.id]: {
                                ...(prev[currentLab.id] ?? {}),
                                [slot.id]: e.target.value,
                              },
                            }))
                          }
                          rows={4}
                          spellCheck={false}
                          placeholder={slot.placeholder}
                          className="w-full rounded-xl bg-white dark:bg-[#111114] text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-white/[0.1] p-3 font-mono text-xs leading-5 outline-none focus:border-amber-500/60"
                        />
                      ) : (
                        <input
                          value={labBlanks[currentLab.id]?.[slot.id] ?? ''}
                          onChange={(e) =>
                            setLabBlanks((prev) => ({
                              ...prev,
                              [currentLab.id]: {
                                ...(prev[currentLab.id] ?? {}),
                                [slot.id]: e.target.value,
                              },
                            }))
                          }
                          spellCheck={false}
                          placeholder={slot.placeholder}
                          className="w-full rounded-xl bg-white dark:bg-[#111114] text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-white/[0.1] px-3 py-2 font-mono text-xs outline-none focus:border-amber-500/60"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5" /> 在下方编写完整代码
                </div>
                <textarea
                  value={labCode[currentLab.id] ?? ''}
                  onChange={(e) =>
                    setLabCode((prev) => ({ ...prev, [currentLab.id]: e.target.value }))
                  }
                  spellCheck={false}
                  rows={14}
                  className="w-full rounded-2xl bg-white dark:bg-[#111114] text-zinc-800 dark:text-zinc-100 border border-zinc-300 dark:border-white/[0.1] p-4 font-mono text-[13px] leading-6 outline-none focus:border-amber-500/60 resize-y"
                />
                {currentLab.virtualFiles && (
                  <div className="text-[11px] text-zinc-500">
                    已预置文件：
                    {Object.keys(currentLab.virtualFiles).join('、')}
                    {currentLab.defaultStdin ? ' · 已预置标准输入' : ''}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-zinc-500/15">
              <button
                onClick={() => setLabIdx((i) => Math.max(0, i - 1))}
                disabled={labIdx === 0}
                className="px-4 py-2 rounded-xl bg-zinc-500/12 disabled:opacity-35 text-sm font-semibold cursor-pointer"
              >
                ← 上一题
              </button>
              {labIdx < labs.length - 1 ? (
                <button
                  onClick={() => setLabIdx((i) => i + 1)}
                  className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-sm font-bold cursor-pointer"
                >
                  下一题 <ChevronRight className="w-4 h-4" />
                </button>
              ) : section === 'fill' ? (
                <button
                  onClick={() => {
                    setSection('coding');
                    setLabIdx(0);
                  }}
                  className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold cursor-pointer"
                >
                  去做编程题 <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => void handleSubmit()}
                  className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> 交卷判分
                </button>
              )}
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-3">
            <h3 className="font-bold text-sm">
              {section === 'fill' ? '填空题答题卡' : '编程题答题卡'}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {labs.map((l, idx) => {
                const filled =
                  l.type === 'fill-blank'
                    ? Object.values(labBlanks[l.id] ?? {}).some((v) => v.trim())
                    : (labCode[l.id] ?? '').trim() !== '' && labCode[l.id] !== l.starterCode;
                return (
                  <button
                    key={l.id}
                    onClick={() => setLabIdx(idx)}
                    className={`h-9 rounded-xl font-mono text-xs font-bold border cursor-pointer transition-all ${
                      idx === labIdx ? 'ring-2 ring-amber-400 scale-105' : ''
                    } ${
                      filled
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500'
                        : 'bg-zinc-500/10 border-transparent text-zinc-500'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
        <HelpCircle className="w-3.5 h-3.5" /> 交卷后单选立即判分，编程题逐题运行 Python 校验输出。
      </div>
    </div>
  );
}
