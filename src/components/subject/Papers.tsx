import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronRight, History } from 'lucide-react';
import type { SubjectPaper, SubjectPaperQuestion } from '../../types/subject';
import {
  answered, autoScore, sameAnswer, summarize,
  type PaperReview, type SubjectPage, type SubjectProgress,
} from '../../utils/subjectStorage';
import { StudyInline, StudyText } from './StudyText';

interface Props {
  papers: SubjectPaper[];
  page: Extract<SubjectPage, { tab: 'papers' }>;
  navigate: (page: SubjectPage) => void;
  progress: SubjectProgress;
  setProgress: (update: (prev: SubjectProgress) => SubjectProgress) => void;
}

const collection = (paper: SubjectPaper) => paper.paperId.startsWith('collection-');
const textbook = (paper: SubjectPaper) => paper.paperId.startsWith('textbook-');
const unitOrExam = (paper: SubjectPaper) => !collection(paper) && !textbook(paper);
const title = (paper: SubjectPaper) => paper.title.replace(/^《[^》]+》\s*/, '');
const questions = (paper: SubjectPaper) => paper.sections.flatMap(s => s.questions);

function Score({ paper, review }: { paper: SubjectPaper; review: PaperReview }) {
  const { earned, pending } = summarize(paper, review);
  return <span className="font-bold tabular-nums">
    {pending > 0 ? '已得 ' : '得分 '}{earned} / {paper.totalScore} 分
    {pending > 0 && <span className="text-amber-800 dark:text-amber-300"> · 待自评 {pending} 分</span>}
  </span>;
}

export function Papers(props: Props) {
  const { page, progress, papers, navigate } = props;
  const paper = papers.find(p => p.paperId === page.paperId);
  const review = progress.history.find(h => h.id === page.reviewId && h.paperId === page.paperId);
  if (paper && (!page.reviewId || review)) {
    return <PaperView key={review?.id ?? paper.paperId} {...props} paper={paper} review={review} />;
  }

  return <>
    <header className="space-y-2">
      <h1 className="text-3xl font-editorial">试卷与题集</h1>
      <p className="yc-meta">按原题顺序练习，离开后可继续。时长仅供参考，交卷后可对照参考答案自评。</p>
    </header>
    {papers.some(unitOrExam) && <section className="space-y-3">
      <h2 className="text-lg font-bold">单元测试与真题</h2>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {papers.filter(unitOrExam).map(p => <PaperCard key={p.paperId} p={p} progress={progress} navigate={navigate} />)}
      </div>
    </section>}
    {papers.some(collection) && <section className="space-y-3">
      <h2 className="text-lg font-bold">专项题集</h2>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {papers.filter(collection).map(p => <PaperCard key={p.paperId} p={p} progress={progress} navigate={navigate} />)}
      </div>
    </section>}
    {papers.some(textbook) && <section className="space-y-3">
      <h2 className="text-lg font-bold">教材习题集（《工程流体力学》第 3 版）</h2>
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {papers.filter(textbook).map(p => <PaperCard key={p.paperId} p={p} progress={progress} navigate={navigate} />)}
      </div>
    </section>}
    <section className="yc-panel space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-bold"><History size={18} />交卷记录</h2>
      {!progress.history.length && <p className="yc-meta">交卷后，可在这里重新查看作答、解析和自评分。</p>}
      {progress.history.map(h => {
        const p = papers.find(item => item.paperId === h.paperId);
        return p && <button key={h.id} className="yc-box w-full flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer hover:bg-zinc-500/10"
          onClick={() => navigate({ tab: 'papers', paperId: p.paperId, reviewId: h.id })}>
          <span><b>{title(p)}</b><span className="block yc-meta">{new Date(h.updatedAt).toLocaleString('zh-CN')}</span></span>
          <span className="flex items-center gap-1"><Score paper={p} review={h} /><ChevronRight size={16} /></span>
        </button>;
      })}
    </section>
  </>;
}

function PaperCard({ p, progress, navigate }: { p: SubjectPaper; progress: SubjectProgress; navigate: Props['navigate'] }) {
  const draft = progress.drafts[p.paperId];
  const qs = questions(p);
  const completed = draft ? qs.filter(q => answered(q, draft.answers[q.id])).length : 0;
  const last = progress.history.find(h => h.paperId === p.paperId);
  const action = draft ? '继续作答' : last ? '再做一次' : '开始作答';
  return <article className="yc-panel flex flex-col gap-3">
    <h3 className="font-bold text-base">{title(p)}</h3>
    <div className="flex gap-2 flex-wrap items-center">
      <span className="yc-tag">{(collection(p) || textbook(p)) && '推定 '}{p.totalScore} 分</span>
      <span className="yc-meta">{qs.length} 题 · 建议 {p.durationMinutes} 分钟</span>
    </div>
    <p className="yc-meta grow">{p.sections.map(s => `${s.name} ${s.questions.length}`).join('　')}</p>
    {draft && <p>已答 {completed} / {qs.length} 题</p>}
    {last && <div className="yc-meta">上次 <Score paper={p} review={last} /></div>}
    <button className="yc-btn primary" aria-label={`${action} · ${title(p)}`}
      onClick={() => navigate({ tab: 'papers', paperId: p.paperId })}>
      {action} <ArrowRight size={15} />
    </button>
  </article>;
}

function PaperView({ paper, review, progress, setProgress, navigate }: Props & { paper: SubjectPaper; review?: PaperReview }) {
  const [confirming, setConfirming] = useState(false);
  const { paperId } = paper;
  const qs = questions(paper);
  const draft = progress.drafts[paperId];
  const answers = (review ?? draft)?.answers ?? {};
  const missing = qs.filter(q => !answered(q, answers[q.id]));
  const [resume] = useState(review ? undefined : draft?.questionId);
  const back = () => navigate({ tab: 'papers' });

  function jump(id: string) {
    const target = document.getElementById(id);
    target?.scrollIntoView({ block: 'start' });
    target?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!resume) return;
    const frame = requestAnimationFrame(() => jump(resume));
    return () => cancelAnimationFrame(frame);
  }, [resume]);

  function update(questionId: string, values: string[]) {
    const updatedAt = Date.now();
    setProgress(prev => ({ ...prev, drafts: { ...prev.drafts, [paperId]: {
      answers: { ...prev.drafts[paperId]?.answers, [questionId]: values }, questionId, updatedAt,
    } } }));
  }

  function submit(updatedAt: number) {
    const record: PaperReview = {
      id: `${paperId}-${updatedAt}`, paperId, title: title(paper), updatedAt,
      answers, questionId: draft?.questionId ?? qs[0].id, scores: {},
    };
    setProgress(prev => {
      const drafts = { ...prev.drafts };
      delete drafts[paperId];
      return { ...prev, drafts, history: [record, ...prev.history].slice(0, 20) };
    });
    navigate({ tab: 'papers', paperId, reviewId: record.id });
  }

  function setScore(id: string, value: string) {
    if (!review) return;
    const scores = { ...review.scores };
    if (value === '') delete scores[id];
    else scores[id] = Number(value);
    setProgress(prev => ({ ...prev, history: prev.history.map(h => h.id === review.id ? { ...h, scores } : h) }));
  }

  return <>
    <header className="space-y-3">
      <button className="yc-btn" onClick={back}><ArrowLeft size={16} />返回试卷与题集</button>
      <h1 className="font-editorial text-2xl">{title(paper)}{review && ' · 复盘'}</h1>
      <p>{qs.length} 题 · {(collection(paper) || textbook(paper)) && '推定满分 '}{paper.totalScore} 分 · 建议 {paper.durationMinutes} 分钟</p>
      <div className="yc-meta space-y-1">
        <p>{review ? '填空按文字匹配给分，同义答案可手动核分。主观题请对照解析自评。' : '交卷前可反复修改，退出后从最后编辑的题目继续。'}</p>
        {paper.notes?.map((note, i) => <p key={i}><StudyInline text={note} /></p>)}
      </div>
      {review && <div className="yc-box emphasis text-lg" aria-live="polite"><Score paper={paper} review={review} /></div>}
    </header>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_15rem] items-start">
      <aside className="yc-panel lg:col-start-2 lg:row-start-1 lg:sticky lg:top-20 space-y-3">
        <h2 className="font-bold">{review ? '复盘导航' : `已答 ${qs.length - missing.length} / ${qs.length} 题`}</h2>
        {review && <Score paper={paper} review={review} />}
        <div className="grid grid-cols-7 lg:grid-cols-5 gap-1.5">
          {qs.map((q, i) => {
            const pending = review && q.type === 'subjective' && review.scores[q.id] === undefined;
            const done = answered(q, answers[q.id]);
            return <button key={q.id} className={`yc-number ${pending ? 'pending' : done ? 'done' : ''}`}
              aria-label={`第 ${i + 1} 题，${pending ? '待自评' : done ? '已答' : '未答'}`} onClick={() => jump(q.id)}>{i + 1}</button>;
          })}
        </div>
        <p className="yc-meta">绿色为已答{review && '，琥珀色为待自评'}。点题号跳转。</p>
        <button className="yc-btn primary w-full" onClick={review ? back : () => setConfirming(true)}>{review ? '完成复盘' : '交卷'}</button>
      </aside>
      <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-1">
        {paper.sections.map(s => <section className="space-y-3" key={s.id}>
          <h2 className="text-lg font-bold">{s.no}、{s.name} <span className="yc-meta">共 {s.total} 分</span></h2>
          {s.questions.map(q => {
            const n = qs.indexOf(q) + 1;
            const values = answers[q.id] ?? [];
            const points = q.score ?? s.each;
            return <article key={q.id} id={q.id} tabIndex={-1} className="yc-panel scroll-mt-20 space-y-4 focus:outline-2 focus:outline-amber-500/60">
              <div className="flex gap-2 items-center"><b>第 {n} 题</b><span className="yc-tag">{points} 分</span>
                {!review && answered(q, values) && <span className="ml-auto text-xs flex gap-1 items-center text-emerald-700 dark:text-emerald-300"><Check size={14} />已答</span>}
              </div>
              <StudyText text={q.stem} />
              {q.images && q.images.length > 0 && <div className="flex flex-wrap gap-3 items-start">
                {q.images.map((img, idx) => (
                  <figure key={idx} className="rounded-xl bg-white p-3 border border-zinc-200 dark:border-zinc-700/80 max-w-full">
                    <img
                      src={`${import.meta.env.BASE_URL}${img.src}`}
                      alt={img.caption || `第 ${n} 题插图`}
                      loading="lazy"
                      className="block max-w-full max-h-72 w-auto h-auto object-contain"
                    />
                  </figure>
                ))}
              </div>}
              {review ? <ReviewAnswer q={q} n={n} values={values} points={points} manual={review.scores[q.id]} onScore={value => setScore(q.id, value)} />
                : <Answer q={q} n={n} values={values} change={next => update(q.id, next)} />}
            </article>;
          })}
        </section>)}
        <div className="flex flex-wrap justify-between gap-2">
          <button className="yc-btn" onClick={back}>返回试卷与题集</button>
          <button className="yc-btn primary" onClick={review ? () => window.scrollTo(0, 0) : () => setConfirming(true)}>{review ? '回到成绩报告' : '检查并交卷'}</button>
        </div>
      </div>
    </div>
    {confirming && <ConfirmSubmit missing={missing.length} cancel={() => setConfirming(false)} submit={() => submit(Date.now())} />}
  </>;
}

function ConfirmSubmit({ missing, cancel, submit }: { missing: number; cancel: () => void; submit: () => void }) {
  return <dialog aria-labelledby="subject-submit-title" ref={node => { if (node && !node.open) node.showModal(); }} onCancel={cancel}
    className="yc-panel m-auto w-[min(90vw,24rem)] space-y-4 backdrop:bg-black/50">
    <h2 id="subject-submit-title" className="text-lg font-bold">确认交卷？</h2>
    <p>{missing ? `还有 ${missing} 题未答或未填完。` : '所有题目已作答。'}交卷后将锁定本次答案，进入复盘和自评。</p>
    <div className="flex gap-3 justify-end"><button className="yc-btn" onClick={cancel}>继续检查</button><button className="yc-btn primary" onClick={submit}>确认交卷</button></div>
  </dialog>;
}

interface AnswerProps { q: SubjectPaperQuestion; n: number; values: string[] }
function Answer({ q, n, values, change }: AnswerProps & { change: (next: string[]) => void }) {
  if (q.type === 'subjective') return <textarea rows={4} aria-label={`第 ${n} 题作答`} value={values[0] ?? ''}
    placeholder="写下答案、演算步骤或作图要点，也可在纸上完成后对照自评。" onChange={e => change([e.target.value])} />;
  if (q.type === 'fill-blank') return <div className="grid sm:grid-cols-2 gap-3">
    {q.blanks?.map((_, i) => <label key={i} className="flex gap-2 items-center">
      <span className="yc-meta shrink-0">空 {i + 1}</span>
      <input aria-label={`第 ${n} 题第 ${i + 1} 空`} autoComplete="off" value={values[i] ?? ''} onChange={e => {
        const next = q.blanks!.map((_, j) => j === i ? e.target.value : values[j] ?? '');
        change(next);
      }} />
    </label>)}
  </div>;
  const choices = q.type === 'true-false' ? { T: '正确', F: '错误' } : q.options ?? {};
  return <div className="flex gap-2 flex-wrap">{Object.entries(choices).map(([key, label]) => (
    <button key={key} aria-label={`第 ${n} 题选 ${key}`} aria-pressed={values[0] === key} className="yc-btn text-left" onClick={() => change([key])}><span>{key} · <StudyInline text={label} /></span></button>
  ))}</div>;
}

function ReviewAnswer({ q, n, values, points, manual, onScore }: AnswerProps & { points: number; manual?: number; onScore: (value: string) => void }) {
  const auto = autoScore(q, points, values);
  const score = manual ?? auto;
  return <div className="space-y-3">
    {q.blanks ? q.blanks.map((key, i) => (
      <div key={i} className="yc-box">
        <b>空 {i + 1} · {sameAnswer(values[i] ?? '', key) ? '匹配' : '未匹配'}</b>
        <div className="whitespace-pre-wrap">你的答案　{values[i]?.trim() || '未答'}</div>
        <StudyText text={`参考答案　${key}`} />
      </div>
    )) : <>
      <div className="yc-box whitespace-pre-wrap"><b>你的答案</b>　{values[0]?.trim() || '未答'}</div>
      <StudyText text={`**参考答案**　${q.referenceAnswer ?? q.answer}`} />
    </>}
    <StudyText text={`**解析**　${q.explanation}`} />
    <p className="yc-meta">{q.source}</p>
    <div className="flex items-center flex-wrap gap-3">
      <b>{score === undefined ? '待自评' : `${manual !== undefined ? '自评' : '自动判分'} ${score} / ${points} 分`}</b>
      {(q.type === 'subjective' || q.type === 'fill-blank') && <label className="flex gap-2 items-center">
        {q.type === 'subjective' ? '自评得分' : '手动核分'}
        <select className="max-w-40" aria-label={`第 ${n} 题核分`} value={manual ?? ''} onChange={e => onScore(e.target.value)}>
          <option value="">{auto === undefined ? '暂未评分' : `按匹配结果 ${auto} 分`}</option>
          {Array.from({ length: points + 1 }, (_, i) => <option value={i} key={i}>{i} 分</option>)}
        </select>
      </label>}
    </div>
  </div>;
}
