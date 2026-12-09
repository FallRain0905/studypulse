import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Play,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { EXAM_NOTES, EXAM_SCOPE_ITEMS } from '../data/examScope';
import { MOCK_EXAM_META } from '../data/mockExamData';
import type { ExamHistoryItem } from '../types';
import { soundEngine } from '../utils/sound';
import { MockExamPaperView } from './MockExamPaperView';
import { SpotlightCard } from './MotionPrimitives';

/**
 * 模拟考场中心。
 *
 * 只保留「2026 秋季考试前模拟」这一份独立试卷（26 题 / 100 分 / 三大题型），
 * 旧的「4~8 章」随机抽题预设卷已按期中范围下线。
 */
export function MockExamView({
  examHistory,
  onCompleteExam,
}: {
  examHistory: ExamHistoryItem[];
  onCompleteExam?: (record: {
    title: string;
    correct: number;
    total: number;
    scorePercent: number;
    durationSec: number;
    chapterBreakdown: Record<number, { total: number; correct: number }>;
  }) => void;
}) {
  const [showPaper, setShowPaper] = useState(false);

  if (showPaper) {
    return (
      <MockExamPaperView
        onBack={() => setShowPaper(false)}
        onComplete={(rec) => {
          onCompleteExam?.(rec);
          setShowPaper(false);
        }}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="glass-panel-strong rounded-3xl p-5 sm:p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-500">
            <Award className="w-4 h-4" /> 全真考场环境 · 交卷前隐藏答案
          </div>
          <h1 className="text-2xl font-extrabold">限时模拟考试中心</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            按老师《考试说明》的题型与范围组卷，交卷后自动判分并给出逐题解析。
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono bg-slate-500/10 px-4 py-2.5 rounded-xl">
          已完成模考：<strong className="text-emerald-400 text-base">{examHistory.length}</strong> 场
        </div>
      </div>

      {/* 独立模拟试卷入口 */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-br from-amber-500/[0.08] via-transparent to-emerald-500/[0.06] p-5 sm:p-6 md:p-7 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-700 dark:text-amber-300">
              <Sparkles className="w-3.5 h-3.5" /> 独立试卷 · 真题结构
            </div>
            <h2 className="font-editorial text-xl sm:text-2xl">{MOCK_EXAM_META.title}</h2>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              按考试三大题型组织：单选 {MOCK_EXAM_META.structure[0].count} 题 × 2 分 + 填空{' '}
              {MOCK_EXAM_META.structure[1].count} 题 × 10 分 + 编程{' '}
              {MOCK_EXAM_META.structure[2].count} 题 × 10 分 = {MOCK_EXAM_META.totalScore} 分。
              交卷后单选立即判分，编程题逐题运行 Python 校验输出。
            </p>
          </div>
          <button
            onClick={() => {
              setShowPaper(true);
              soundEngine.click();
            }}
            className="btn-shimmer shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-extrabold text-sm shadow-lg cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" /> 进入试卷（{MOCK_EXAM_META.durationMinutes} 分钟）
          </button>
        </div>
      </motion.div>

      {/* 考试范围：8 项考纲 */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-500" />
          <h2 className="text-base font-extrabold">考试范围（全部章节）</h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">
            {EXAM_SCOPE_ITEMS.length} 项
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {EXAM_SCOPE_ITEMS.map((item) => (
            <SpotlightCard
              key={item.no}
              glowColor="rgba(217, 155, 38, 0.12)"
              className="p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <span className="shrink-0 w-6 h-6 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 font-mono font-extrabold text-xs flex items-center justify-center mt-0.5">
                  {item.no}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="font-extrabold text-sm">{item.title}</div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {item.detail}
                  </p>
                  {item.chapters.length > 0 && (
                    <div className="text-[11px] font-mono text-zinc-500">
                      对应章节：第 {item.chapters.join('、')} 章
                    </div>
                  )}
                  {item.excluded && (
                    <div className="text-[11px] text-rose-600 dark:text-rose-300 leading-relaxed">
                      不考：{item.excluded}
                    </div>
                  )}
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* 考试注意事项 */}
      <section className="glass-panel rounded-3xl p-5 space-y-2.5">
        <h3 className="text-sm font-extrabold">考试注意事项</h3>
        <ul className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300">
          {EXAM_NOTES.map((n, i) => (
            <li key={i} className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
      </section>

      {examHistory.length > 0 && (
        <div className="glass-panel rounded-3xl p-6 space-y-3">
          <h3 className="font-bold text-sm">历史模考成绩单</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {examHistory.map((h) => (
              <div
                key={h.id}
                className="p-4 rounded-2xl bg-slate-500/8 border border-slate-500/12 flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-sm">{h.title}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    答对 {h.correct}/{h.total} · 用时 {Math.floor(h.durationSec / 60)}分
                    {h.durationSec % 60}秒
                  </div>
                </div>
                <div
                  className={`font-mono text-2xl font-extrabold ${
                    h.scorePercent >= 80
                      ? 'text-emerald-400'
                      : h.scorePercent >= 60
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }`}
                >
                  {h.scorePercent}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
