import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronRight,
  Code2,
  Copy,
  GripVertical,
  Heading1,
  Heading2,
  Heading3,
  Lightbulb,
  List,
  ListOrdered,
  Minus,
  Play,
  Plus,
  Quote,
  Trash2,
  Type,
} from 'lucide-react';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { NoteBlock, NoteBlockType, NoteCalloutTone } from '../types/notes';
import { PythonCodeBlock, RichText } from '../utils/highlight';
import { createBlock, makeId, parseTextToBlocks } from '../utils/notesStorage';
import { soundEngine } from '../utils/sound';

const SLASH_COMMANDS: Array<{
  type: NoteBlockType;
  label: string;
  desc: string;
  keywords: string;
  icon: typeof Type;
}> = [
  { type: 'paragraph', label: '正文段落', desc: '普通文本，支持 Markdown 与智能粘贴', keywords: 'text p paragraph 正文', icon: Type },
  { type: 'h1', label: '一级标题', desc: '大章节标题（# + 空格）', keywords: 'h1 heading title 标题 一级', icon: Heading1 },
  { type: 'h2', label: '二级标题', desc: '小节标题（## + 空格）', keywords: 'h2 heading subtitle 标题 二级', icon: Heading2 },
  { type: 'h3', label: '三级标题', desc: '知识点小标题（### + 空格）', keywords: 'h3 heading 标题 三级', icon: Heading3 },
  { type: 'bullet', label: '无序列表', desc: '要点归纳（- + 空格）', keywords: 'bullet ul list 列表 要点', icon: List },
  { type: 'numbered', label: '编号列表', desc: '解题步骤（1. + 空格）', keywords: 'numbered ol step 步骤 编号', icon: ListOrdered },
  { type: 'todo', label: '待办清单', desc: '复习勾选任务（[] + 空格）', keywords: 'todo check task 待办 清单', icon: CheckSquare },
  { type: 'callout', label: '重点高亮框', desc: 'Notion 风格重点 / 易错提醒卡', keywords: 'callout tip warn 重点 提醒 易错', icon: Lightbulb },
  { type: 'code', label: 'Python 代码块', desc: '支持一键沙盒试跑与复制（```）', keywords: 'code python snippet 代码', icon: Code2 },
  { type: 'toggle', label: '折叠背诵卡', desc: '考前自测，点击展开答案详解', keywords: 'toggle fold recall 折叠 背诵 问答', icon: ChevronRight },
  { type: 'quote', label: '引用块', desc: '摘录原文、定理或译文（> + 空格）', keywords: 'quote cite 引用', icon: Quote },
  { type: 'divider', label: '分割线', desc: '分隔不同主题（---）', keywords: 'divider hr line 分割线', icon: Minus },
];

const CALLOUT_TONES: Array<{
  tone: NoteCalloutTone;
  label: string;
  icon: string;
  boxClass: string;
}> = [
  {
    tone: 'amber',
    label: '提醒',
    icon: '💡',
    boxClass: 'bg-amber-500/[0.08] border-amber-500/25 text-zinc-800 dark:text-zinc-100',
  },
  {
    tone: 'emerald',
    label: '要点',
    icon: '🎯',
    boxClass: 'bg-emerald-500/[0.08] border-emerald-500/25 text-zinc-800 dark:text-zinc-100',
  },
  {
    tone: 'sky',
    label: '概念',
    icon: '📘',
    boxClass: 'bg-sky-500/[0.08] border-sky-500/25 text-zinc-800 dark:text-zinc-100',
  },
  {
    tone: 'rose',
    label: '易错',
    icon: '⚠️',
    boxClass: 'bg-rose-500/[0.08] border-rose-500/25 text-zinc-800 dark:text-zinc-100',
  },
];

function AutoResizeTextarea({
  value,
  onChange,
  onKeyDown,
  onPaste,
  placeholder,
  className,
  textareaRef,
  rows = 1,
}: {
  value: string;
  onChange: (val: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  className?: string;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
  rows?: number;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 24)}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        localRef.current = el;
        textareaRef?.(el);
      }}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      placeholder={placeholder}
      className={`w-full bg-transparent outline-none resize-none overflow-hidden ${className ?? ''}`}
    />
  );
}

export function NoteBlockEditor({
  blocks,
  readOnly,
  onChange,
  onRunCode,
}: {
  blocks: NoteBlock[];
  readOnly: boolean;
  onChange: (nextBlocks: NoteBlock[]) => void;
  onRunCode?: (title: string, code: string) => void;
}) {
  const [slashMenu, setSlashMenu] = useState<{
    blockId: string;
    query: string;
    selectedIdx: number;
  } | null>(null);
  const [actionMenuBlockId, setActionMenuBlockId] = useState<string | null>(null);
  const [dragBlockId, setDragBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);

  const inputRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());

  useEffect(() => {
    if (!pendingFocusId) return;
    const el = inputRefs.current.get(pendingFocusId);
    if (el) {
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
      setPendingFocusId(null);
    }
  }, [pendingFocusId, blocks]);

  // Close menus on outside click
  useEffect(() => {
    if (!slashMenu && !actionMenuBlockId) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-note-popover="true"]')) return;
      setSlashMenu(null);
      setActionMenuBlockId(null);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [slashMenu, actionMenuBlockId]);

  const filteredSlash = useMemo(() => {
    if (!slashMenu) return [];
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.desc.toLowerCase().includes(q) ||
        c.keywords.toLowerCase().includes(q),
    );
  }, [slashMenu]);

  function updateBlock(id: string, patch: Partial<NoteBlock>) {
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  function insertBlocksAfter(afterId: string, newBlocks: NoteBlock[], focusId?: string) {
    const idx = blocks.findIndex((b) => b.id === afterId);
    const next = [...blocks];
    const insertPos = idx === -1 ? next.length : idx + 1;
    next.splice(insertPos, 0, ...newBlocks);
    onChange(next);
    if (focusId) setPendingFocusId(focusId);
  }

  function removeBlock(id: string) {
    if (blocks.length <= 1) {
      onChange([createBlock('paragraph', '')]);
      return;
    }
    const idx = blocks.findIndex((b) => b.id === id);
    const prevBlock = idx > 0 ? blocks[idx - 1] : blocks[idx + 1];
    onChange(blocks.filter((b) => b.id !== id));
    if (prevBlock) setPendingFocusId(prevBlock.id);
  }

  function duplicateBlock(id: string) {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const copy: NoteBlock = { ...blocks[idx], id: makeId('blk') };
    const next = [...blocks];
    next.splice(idx + 1, 0, copy);
    onChange(next);
    setActionMenuBlockId(null);
    setPendingFocusId(copy.id);
  }

  function moveBlock(id: string, delta: -1 | 1) {
    const idx = blocks.findIndex((b) => b.id === id);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(idx, 1);
    next.splice(targetIdx, 0, item);
    onChange(next);
    setActionMenuBlockId(null);
  }

  function reorderByDrag(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    const fromIdx = blocks.findIndex((b) => b.id === sourceId);
    const toIdx = blocks.findIndex((b) => b.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const next = [...blocks];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onChange(next);
  }

  function convertBlockType(blockId: string, nextType: NoteBlockType, stripLeadingSlash = false) {
    const target = blocks.find((b) => b.id === blockId);
    if (!target) return;
    const cleanContent = stripLeadingSlash
      ? target.content.replace(/^\/[^\s]*\s?/, '')
      : target.content;
    const defaults = createBlock(nextType, cleanContent);
    const merged: NoteBlock = {
      ...defaults,
      id: target.id,
      content: nextType === 'divider' ? '' : cleanContent,
    };

    if (nextType === 'divider') {
      const follow = createBlock('paragraph', '');
      const idx = blocks.findIndex((b) => b.id === blockId);
      const next = blocks.map((b) => (b.id === blockId ? merged : b));
      next.splice(idx + 1, 0, follow);
      onChange(next);
      setPendingFocusId(follow.id);
    } else {
      onChange(blocks.map((b) => (b.id === blockId ? merged : b)));
      setPendingFocusId(target.id);
    }
    setSlashMenu(null);
    setActionMenuBlockId(null);
    soundEngine.click();
  }

  /** Markdown live auto-conversion + slash menu detection */
  function handleTextChange(block: NoteBlock, nextVal: string) {
    // Slash menu trigger when typing '/' at start of a block
    if (block.type !== 'code' && nextVal.startsWith('/')) {
      const query = nextVal.slice(1);
      if (!query.includes(' ') && !query.includes('\n')) {
        setSlashMenu({ blockId: block.id, query, selectedIdx: 0 });
      } else {
        setSlashMenu(null);
      }
    } else if (slashMenu?.blockId === block.id) {
      setSlashMenu(null);
    }

    // Markdown prefix auto-shortcuts on paragraph blocks
    if (block.type === 'paragraph') {
      if (nextVal === '# ') return updateBlock(block.id, { type: 'h1', content: '' });
      if (nextVal === '## ') return updateBlock(block.id, { type: 'h2', content: '' });
      if (nextVal === '### ') return updateBlock(block.id, { type: 'h3', content: '' });
      if (nextVal === '- ' || nextVal === '* ') return updateBlock(block.id, { type: 'bullet', content: '' });
      if (nextVal === '1. ') return updateBlock(block.id, { type: 'numbered', content: '' });
      if (nextVal === '[] ' || nextVal === '[ ] ') {
        return updateBlock(block.id, { type: 'todo', content: '', checked: false });
      }
      if (nextVal === '> ') return updateBlock(block.id, { type: 'quote', content: '' });
      if (nextVal === '```') return updateBlock(block.id, { type: 'code', content: '', language: 'python' });
      if (nextVal === '---') return convertBlockType(block.id, 'divider', false);
    }

    updateBlock(block.id, { content: nextVal });
  }

  function handleBlockKeyDown(block: NoteBlock, idx: number, e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Slash menu keyboard navigation
    if (slashMenu?.blockId === block.id && filteredSlash.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashMenu((prev) =>
          prev ? { ...prev, selectedIdx: (prev.selectedIdx + 1) % filteredSlash.length } : null,
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashMenu((prev) =>
          prev
            ? {
                ...prev,
                selectedIdx: (prev.selectedIdx - 1 + filteredSlash.length) % filteredSlash.length,
              }
            : null,
        );
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const picked = filteredSlash[slashMenu.selectedIdx] ?? filteredSlash[0];
        if (picked) convertBlockType(block.id, picked.type, true);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashMenu(null);
        return;
      }
    }

    // Code block allows normal Enter & Tab indentation
    if (block.type === 'code') {
      if (e.key === 'Tab') {
        e.preventDefault();
        const el = e.currentTarget;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const nextVal = `${block.content.slice(0, start)}    ${block.content.slice(end)}`;
        updateBlock(block.id, { content: nextVal });
        requestAnimationFrame(() => {
          el.setSelectionRange(start + 4, start + 4);
        });
      }
      return;
    }

    // Enter creates next block (Shift+Enter inserts soft newline inside block)
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      // Empty list/todo/quote -> revert to plain paragraph like Notion
      if (
        !block.content.trim() &&
        (block.type === 'bullet' ||
          block.type === 'numbered' ||
          block.type === 'todo' ||
          block.type === 'quote')
      ) {
        updateBlock(block.id, { type: 'paragraph' });
        return;
      }

      const el = e.currentTarget;
      const cursor = el.selectionStart;
      const before = block.content.slice(0, cursor);
      const after = block.content.slice(cursor);
      const nextType: NoteBlockType =
        block.type === 'bullet' || block.type === 'numbered' || block.type === 'todo'
          ? block.type
          : 'paragraph';

      const newBlk = createBlock(nextType, after);
      const next = blocks.map((b) => (b.id === block.id ? { ...b, content: before } : b));
      next.splice(idx + 1, 0, newBlk);
      onChange(next);
      setPendingFocusId(newBlk.id);
      return;
    }

    // Backspace on empty block deletes block or reverts heading/list to paragraph
    if (e.key === 'Backspace' && block.content === '') {
      if (block.type !== 'paragraph') {
        e.preventDefault();
        updateBlock(block.id, { type: 'paragraph' });
        return;
      }
      if (blocks.length > 1) {
        e.preventDefault();
        removeBlock(block.id);
      }
      return;
    }

    // ArrowUp / ArrowDown across adjacent blocks
    if (e.key === 'ArrowUp' && e.currentTarget.selectionStart === 0 && idx > 0) {
      const prev = blocks[idx - 1];
      if (prev.type !== 'divider') {
        e.preventDefault();
        setPendingFocusId(prev.id);
      }
    } else if (
      e.key === 'ArrowDown' &&
      e.currentTarget.selectionEnd === block.content.length &&
      idx < blocks.length - 1
    ) {
      const next = blocks[idx + 1];
      if (next.type !== 'divider') {
        e.preventDefault();
        setPendingFocusId(next.id);
      }
    }
  }

  /** Smart paste: multi-line or structured text automatically turns into Notion blocks! */
  function handleSmartPaste(block: NoteBlock, idx: number, e: React.ClipboardEvent<HTMLTextAreaElement>) {
    if (block.type === 'code') return;
    const text = e.clipboardData.getData('text/plain');
    if (!text) return;

    const looksStructured =
      text.includes('\n') ||
      /^#{1,3}\s+/.test(text.trim()) ||
      /^```/.test(text.trim()) ||
      /^(?:易错|注意|核心|提示)[：:]/.test(text.trim());
    if (!looksStructured) return;

    const parsed = parseTextToBlocks(text);
    if (parsed.length === 0) return;

    e.preventDefault();
    const next = [...blocks];
    if (!block.content.trim() && block.type === 'paragraph') {
      next.splice(idx, 1, ...parsed);
    } else {
      next.splice(idx + 1, 0, ...parsed);
    }
    onChange(next);
    setPendingFocusId(parsed[parsed.length - 1].id);
    soundEngine.click();
  }

  async function copyCode(id: string, code: string) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const area = document.createElement('textarea');
      area.value = code;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopiedCodeId(id);
    soundEngine.click();
    window.setTimeout(() => setCopiedCodeId((cur) => (cur === id ? null : cur)), 1500);
  }

  // Compute consecutive numbered list indices
  const numberedRanks = useMemo(() => {
    const map = new Map<string, number>();
    let n = 0;
    for (const b of blocks) {
      if (b.type === 'numbered') {
        n += 1;
        map.set(b.id, n);
      } else {
        n = 0;
      }
    }
    return map;
  }, [blocks]);

  return (
    <div className="space-y-1.5">
      {blocks.map((block, idx) => {
        const isSlashOpen = !readOnly && slashMenu?.blockId === block.id;
        const isActionOpen = !readOnly && actionMenuBlockId === block.id;
        const isDragOver = dragOverBlockId === block.id && dragBlockId !== block.id;

        const calloutStyle =
          CALLOUT_TONES.find((t) => t.tone === (block.tone || 'amber')) ?? CALLOUT_TONES[0];

        return (
          <div
            key={block.id}
            id={
              block.type === 'h1' || block.type === 'h2' || block.type === 'h3'
                ? `note-blk-${block.id}`
                : undefined
            }
            onDragOver={(e) => {
              if (!dragBlockId || readOnly) return;
              e.preventDefault();
              setDragOverBlockId(block.id);
            }}
            onDragLeave={() => {
              if (dragOverBlockId === block.id) setDragOverBlockId(null);
            }}
            onDrop={(e) => {
              if (!dragBlockId || readOnly) return;
              e.preventDefault();
              reorderByDrag(dragBlockId, block.id);
              setDragBlockId(null);
              setDragOverBlockId(null);
            }}
            className={`group relative flex items-start gap-1 rounded-xl transition-colors scroll-mt-24 ${
              isDragOver ? 'border-t-2 border-amber-500 pt-1' : ''
            }`}
          >
            {/* Left Notion Gutter (+ Add / ⋮⋮ Drag & Block Menu) */}
            {!readOnly && (
              <div className="flex items-center gap-0.5 pt-1 pr-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 select-none">
                <button
                  type="button"
                  onClick={() => {
                    const nb = createBlock('paragraph', '');
                    insertBlocksAfter(block.id, [nb], nb.id);
                    setSlashMenu({ blockId: nb.id, query: '', selectedIdx: 0 });
                  }}
                  title="在下方插入新块"
                  className="w-5 h-5 rounded-md hover:bg-zinc-500/15 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <div className="relative" data-note-popover="true">
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      setDragBlockId(block.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDragBlockId(null);
                      setDragOverBlockId(null);
                    }}
                    onClick={() => {
                      setActionMenuBlockId((cur) => (cur === block.id ? null : block.id));
                      setSlashMenu(null);
                    }}
                    title="点击切换块类型/操作，或按住拖拽排序"
                    className="w-5 h-5 rounded-md hover:bg-zinc-500/15 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 flex items-center justify-center cursor-grab active:cursor-grabbing"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>

                  {isActionOpen && (
                    <div
                      data-note-popover="true"
                      className="absolute left-0 top-full mt-1 z-30 w-52 rounded-2xl border border-zinc-200 dark:border-white/[0.12] bg-[#fcfbf8] dark:bg-[#17171c] shadow-2xl p-1.5 space-y-1 text-xs"
                    >
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        转换为
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {SLASH_COMMANDS.slice(0, 10).map((cmd) => (
                          <button
                            key={cmd.type}
                            type="button"
                            onClick={() => convertBlockType(block.id, cmd.type)}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer text-left ${
                              block.type === cmd.type
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold'
                                : 'hover:bg-zinc-500/12 text-zinc-700 dark:text-zinc-200'
                            }`}
                          >
                            <cmd.icon className="w-3 h-3 shrink-0" />
                            <span className="truncate">{cmd.label}</span>
                          </button>
                        ))}
                      </div>
                      <div className="h-px bg-zinc-500/15 my-1" />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveBlock(block.id, -1)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg hover:bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" /> 上移
                        </button>
                        <button
                          type="button"
                          disabled={idx === blocks.length - 1}
                          onClick={() => moveBlock(block.id, 1)}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg hover:bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" /> 下移
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => duplicateBlock(block.id)}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-zinc-500/12 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> 复制此块
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionMenuBlockId(null);
                          removeBlock(block.id);
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-rose-500/14 text-rose-600 dark:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> 删除此块
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Main Block Surface */}
            <div className="flex-1 min-w-0 relative">
              {block.type === 'divider' && (
                <div className="py-3 flex items-center">
                  <div className="w-full h-px bg-zinc-300/80 dark:bg-white/[0.1]" />
                </div>
              )}

              {block.type === 'h1' &&
                (readOnly ? (
                  <h1 className="font-editorial text-2xl sm:text-[26px] text-zinc-900 dark:text-zinc-100 pt-3 pb-1 leading-snug">
                    <RichText text={block.content} />
                  </h1>
                ) : (
                  <AutoResizeTextarea
                    value={block.content}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                    onPaste={(e) => handleSmartPaste(block, idx, e)}
                    placeholder="一级标题"
                    textareaRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    className="font-editorial text-2xl sm:text-[26px] text-zinc-900 dark:text-zinc-100 pt-3 pb-1 leading-snug placeholder:text-zinc-400/60"
                  />
                ))}

              {block.type === 'h2' &&
                (readOnly ? (
                  <h2 className="font-editorial text-xl text-zinc-900 dark:text-zinc-100 pt-2.5 pb-0.5 leading-snug border-b border-zinc-200/70 dark:border-white/[0.06]">
                    <RichText text={block.content} />
                  </h2>
                ) : (
                  <AutoResizeTextarea
                    value={block.content}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                    onPaste={(e) => handleSmartPaste(block, idx, e)}
                    placeholder="二级标题"
                    textareaRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    className="font-editorial text-xl text-zinc-900 dark:text-zinc-100 pt-2.5 pb-1 leading-snug border-b border-zinc-200/60 dark:border-white/[0.06] placeholder:text-zinc-400/60"
                  />
                ))}

              {block.type === 'h3' &&
                (readOnly ? (
                  <h3 className="font-bold text-base text-zinc-900 dark:text-zinc-100 pt-2 leading-snug">
                    <RichText text={block.content} />
                  </h3>
                ) : (
                  <AutoResizeTextarea
                    value={block.content}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                    onPaste={(e) => handleSmartPaste(block, idx, e)}
                    placeholder="三级标题"
                    textareaRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    className="font-bold text-base text-zinc-900 dark:text-zinc-100 pt-2 leading-snug placeholder:text-zinc-400/60"
                  />
                ))}

              {block.type === 'paragraph' &&
                (readOnly ? (
                  block.content.trim() ? (
                    <p className="font-prose-zh text-[15px] text-zinc-700 dark:text-zinc-200 whitespace-pre-line py-0.5">
                      <RichText text={block.content} />
                    </p>
                  ) : (
                    <div className="h-2" />
                  )
                ) : (
                  <AutoResizeTextarea
                    value={block.content}
                    onChange={(v) => handleTextChange(block, v)}
                    onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                    onPaste={(e) => handleSmartPaste(block, idx, e)}
                    placeholder={
                      idx === blocks.length - 1
                        ? "输入正文，输入 '/' 呼出块菜单，或直接 Ctrl+V 智能粘贴教案 / 代码..."
                        : "输入内容，或输入 '/' 切换块类型..."
                    }
                    textareaRef={(el) => {
                      if (el) inputRefs.current.set(block.id, el);
                      else inputRefs.current.delete(block.id);
                    }}
                    className="font-prose-zh text-[15px] text-zinc-800 dark:text-zinc-200 py-0.5 placeholder:text-zinc-400/55"
                  />
                ))}

              {block.type === 'bullet' && (
                <div className="flex items-start gap-2.5 pl-1 py-0.5">
                  <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-zinc-500 dark:bg-zinc-400 shrink-0" />
                  {readOnly ? (
                    <div className="font-prose-zh text-[15px] text-zinc-700 dark:text-zinc-200 flex-1 whitespace-pre-line">
                      <RichText text={block.content} />
                    </div>
                  ) : (
                    <AutoResizeTextarea
                      value={block.content}
                      onChange={(v) => handleTextChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                      onPaste={(e) => handleSmartPaste(block, idx, e)}
                      placeholder="列表要点..."
                      textareaRef={(el) => {
                        if (el) inputRefs.current.set(block.id, el);
                        else inputRefs.current.delete(block.id);
                      }}
                      className="font-prose-zh text-[15px] text-zinc-800 dark:text-zinc-200 flex-1 placeholder:text-zinc-400/55"
                    />
                  )}
                </div>
              )}

              {block.type === 'numbered' && (
                <div className="flex items-start gap-2 pl-1 py-0.5">
                  <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400 mt-1.5 min-w-[1.35rem] select-none">
                    {numberedRanks.get(block.id) ?? 1}.
                  </span>
                  {readOnly ? (
                    <div className="font-prose-zh text-[15px] text-zinc-700 dark:text-zinc-200 flex-1 whitespace-pre-line">
                      <RichText text={block.content} />
                    </div>
                  ) : (
                    <AutoResizeTextarea
                      value={block.content}
                      onChange={(v) => handleTextChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                      onPaste={(e) => handleSmartPaste(block, idx, e)}
                      placeholder="步骤内容..."
                      textareaRef={(el) => {
                        if (el) inputRefs.current.set(block.id, el);
                        else inputRefs.current.delete(block.id);
                      }}
                      className="font-prose-zh text-[15px] text-zinc-800 dark:text-zinc-200 flex-1 placeholder:text-zinc-400/55"
                    />
                  )}
                </div>
              )}

              {block.type === 'todo' && (
                <div className="flex items-start gap-2.5 pl-1 py-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      updateBlock(block.id, { checked: !block.checked });
                      soundEngine.click();
                    }}
                    className={`mt-1.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      block.checked
                        ? 'bg-emerald-500 border-emerald-500 text-zinc-950'
                        : 'border-zinc-400 dark:border-zinc-500 hover:border-amber-500'
                    }`}
                  >
                    {block.checked && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  {readOnly ? (
                    <div
                      className={`font-prose-zh text-[15px] flex-1 whitespace-pre-line ${
                        block.checked
                          ? 'line-through text-zinc-400 dark:text-zinc-500'
                          : 'text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      <RichText text={block.content} />
                    </div>
                  ) : (
                    <AutoResizeTextarea
                      value={block.content}
                      onChange={(v) => handleTextChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                      onPaste={(e) => handleSmartPaste(block, idx, e)}
                      placeholder="待办复习项..."
                      textareaRef={(el) => {
                        if (el) inputRefs.current.set(block.id, el);
                        else inputRefs.current.delete(block.id);
                      }}
                      className={`font-prose-zh text-[15px] flex-1 placeholder:text-zinc-400/55 ${
                        block.checked
                          ? 'line-through text-zinc-400 dark:text-zinc-500'
                          : 'text-zinc-800 dark:text-zinc-200'
                      }`}
                    />
                  )}
                </div>
              )}

              {block.type === 'quote' && (
                <div className="my-1 pl-4 py-1 border-l-[3px] border-amber-500/70 bg-zinc-500/[0.04] rounded-r-xl pr-3">
                  {readOnly ? (
                    <div className="font-reading text-[15.5px] leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-line">
                      <RichText text={block.content} />
                    </div>
                  ) : (
                    <AutoResizeTextarea
                      value={block.content}
                      onChange={(v) => handleTextChange(block, v)}
                      onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                      onPaste={(e) => handleSmartPaste(block, idx, e)}
                      placeholder="输入引用、原文摘录或定理..."
                      textareaRef={(el) => {
                        if (el) inputRefs.current.set(block.id, el);
                        else inputRefs.current.delete(block.id);
                      }}
                      className="font-reading text-[15.5px] leading-relaxed text-zinc-700 dark:text-zinc-300 placeholder:text-zinc-400/55"
                    />
                  )}
                </div>
              )}

              {block.type === 'callout' && (
                <div
                  className={`my-1.5 rounded-2xl border p-3.5 flex items-start gap-3 ${calloutStyle.boxClass}`}
                >
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      if (readOnly) return;
                      const curIdx = CALLOUT_TONES.findIndex((t) => t.tone === calloutStyle.tone);
                      const nextTone = CALLOUT_TONES[(curIdx + 1) % CALLOUT_TONES.length];
                      updateBlock(block.id, { tone: nextTone.tone, icon: nextTone.icon });
                      soundEngine.click();
                    }}
                    title={readOnly ? undefined : '点击切换提示框颜色（提醒/要点/概念/易错）'}
                    className={`text-base leading-none mt-0.5 shrink-0 select-none ${
                      readOnly ? '' : 'cursor-pointer hover:scale-110 transition-transform'
                    }`}
                  >
                    {block.icon || calloutStyle.icon}
                  </button>
                  <div className="flex-1 min-w-0">
                    {readOnly ? (
                      <div className="font-prose-zh text-[14.5px] whitespace-pre-line">
                        <RichText text={block.content} />
                      </div>
                    ) : (
                      <AutoResizeTextarea
                        value={block.content}
                        onChange={(v) => handleTextChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                        onPaste={(e) => handleSmartPaste(block, idx, e)}
                        placeholder="写下高频考点、考场易错点或核心结论..."
                        textareaRef={(el) => {
                          if (el) inputRefs.current.set(block.id, el);
                          else inputRefs.current.delete(block.id);
                        }}
                        className="font-prose-zh text-[14.5px] placeholder:text-zinc-400/60"
                      />
                    )}
                  </div>
                </div>
              )}

              {block.type === 'toggle' && (
                <div className="my-1.5 rounded-2xl border border-zinc-200/85 dark:border-white/[0.09] bg-zinc-500/[0.035] p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateBlock(block.id, { expanded: !block.expanded });
                        soundEngine.click();
                      }}
                      className="mt-1 p-0.5 rounded hover:bg-zinc-500/15 text-zinc-500 cursor-pointer shrink-0"
                      title={block.expanded ? '收起详解' : '展开详解'}
                    >
                      <ChevronRight
                        className={`w-4 h-4 transition-transform ${block.expanded ? 'rotate-90 text-amber-500' : ''}`}
                      />
                    </button>
                    {readOnly ? (
                      <button
                        type="button"
                        onClick={() => updateBlock(block.id, { expanded: !block.expanded })}
                        className="text-left font-semibold text-[15px] text-zinc-900 dark:text-zinc-100 flex-1 cursor-pointer"
                      >
                        <RichText text={block.content || '折叠背诵卡'} />
                      </button>
                    ) : (
                      <AutoResizeTextarea
                        value={block.content}
                        onChange={(v) => handleTextChange(block, v)}
                        onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                        placeholder="输入提问 / 背诵标题（点击左侧箭头可折叠答案）..."
                        textareaRef={(el) => {
                          if (el) inputRefs.current.set(block.id, el);
                          else inputRefs.current.delete(block.id);
                        }}
                        className="font-semibold text-[15px] text-zinc-900 dark:text-zinc-100 flex-1 placeholder:text-zinc-400/60"
                      />
                    )}
                  </div>

                  {block.expanded && (
                    <div className="pl-6 pt-1 border-t border-zinc-500/12">
                      {readOnly ? (
                        <div className="font-prose-zh text-[14.5px] text-zinc-600 dark:text-zinc-300 whitespace-pre-line">
                          <RichText text={block.details || '（暂无展开内容）'} />
                        </div>
                      ) : (
                        <AutoResizeTextarea
                          value={block.details ?? ''}
                          onChange={(v) => updateBlock(block.id, { details: v })}
                          placeholder="在这里写下折叠答案、推导过程或详细解析..."
                          className="font-prose-zh text-[14.5px] text-zinc-600 dark:text-zinc-300 placeholder:text-zinc-400/55"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              {block.type === 'code' && (
                <div className="my-2 rounded-2xl border border-zinc-200/90 dark:border-white/[0.09] bg-zinc-50 dark:bg-[#101014] overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-zinc-200/80 dark:border-white/[0.07] bg-zinc-100/80 dark:bg-white/[0.03] text-[11px]">
                    <div className="flex items-center gap-2">
                      <Code2 className="w-3.5 h-3.5 text-emerald-500" />
                      {readOnly ? (
                        <span className="font-mono font-semibold text-zinc-500 uppercase">
                          {block.language || 'python'}
                        </span>
                      ) : (
                        <select
                          aria-label="代码块语言"
                          value={block.language || 'python'}
                          onChange={(e) =>
                            updateBlock(block.id, {
                              language: e.target.value as NoteBlock['language'],
                            })
                          }
                          className="bg-transparent font-mono font-semibold text-zinc-600 dark:text-zinc-300 outline-none cursor-pointer"
                        >
                          <option value="python" className="bg-white dark:bg-[#18181c]">Python</option>
                          <option value="text" className="bg-white dark:bg-[#18181c]">Plain Text</option>
                          <option value="bash" className="bg-white dark:bg-[#18181c]">Bash</option>
                          <option value="sql" className="bg-white dark:bg-[#18181c]">SQL</option>
                          <option value="math" className="bg-white dark:bg-[#18181c]">公式/伪代码</option>
                        </select>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(block.language || 'python') === 'python' && onRunCode && block.content.trim() && (
                        <button
                          type="button"
                          onClick={() => onRunCode('笔记代码试跑', block.content)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 font-bold text-[10px] cursor-pointer"
                        >
                          <Play className="w-2.5 h-2.5 fill-current text-emerald-400 dark:text-emerald-600" />
                          试跑
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void copyCode(block.id, block.content)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-zinc-500/15 text-zinc-500 dark:text-zinc-300 font-semibold text-[10px] cursor-pointer"
                      >
                        {copiedCodeId === block.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedCodeId === block.id ? '已复制' : '复制'}
                      </button>
                    </div>
                  </div>
                  {readOnly && (block.language || 'python') === 'python' ? (
                    <div className="p-2">
                      <PythonCodeBlock code={block.content} compact />
                    </div>
                  ) : (
                    <div className="p-3">
                      <AutoResizeTextarea
                        value={block.content}
                        onChange={(v) => updateBlock(block.id, { content: v })}
                        onKeyDown={(e) => handleBlockKeyDown(block, idx, e)}
                        placeholder="# 在此输入或粘贴 Python 代码（Tab 自动 4 空格缩进）..."
                        rows={2}
                        textareaRef={(el) => {
                          if (el) inputRefs.current.set(block.id, el);
                          else inputRefs.current.delete(block.id);
                        }}
                        className="font-mono text-[13px] leading-6 text-zinc-800 dark:text-emerald-200/95 placeholder:text-zinc-400/55"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Floating Notion Slash Command Palette */}
              {isSlashOpen && (
                <div
                  data-note-popover="true"
                  className="absolute left-0 top-full mt-1 z-30 w-72 max-h-72 overflow-y-auto rounded-2xl border border-zinc-200 dark:border-white/[0.12] bg-[#fcfbf8] dark:bg-[#17171c] shadow-2xl p-1.5 space-y-0.5"
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    插入块 · 输入关键词筛选
                  </div>
                  {filteredSlash.length === 0 ? (
                    <div className="px-2.5 py-3 text-xs text-zinc-400 text-center">
                      无匹配块类型
                    </div>
                  ) : (
                    filteredSlash.map((cmd, cIdx) => (
                      <button
                        key={cmd.type}
                        type="button"
                        onClick={() => convertBlockType(block.id, cmd.type, true)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                          cIdx === slashMenu.selectedIdx
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                            : 'hover:bg-zinc-500/10 text-zinc-700 dark:text-zinc-200'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.07] flex items-center justify-center shrink-0">
                          <cmd.icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-bold leading-tight">{cmd.label}</span>
                          <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {cmd.desc}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Quick Bottom Insert Strip in Edit Mode */}
      {!readOnly && (
        <div className="pt-4 flex flex-wrap items-center gap-1.5 pl-12 opacity-75 hover:opacity-100 transition-opacity">
          {(
            [
              { type: 'paragraph' as const, label: '+ 段落' },
              { type: 'h2' as const, label: '+ 标题' },
              { type: 'bullet' as const, label: '+ 列表' },
              { type: 'callout' as const, label: '+ 重点框' },
              { type: 'code' as const, label: '+ Python 代码' },
              { type: 'toggle' as const, label: '+ 背诵折叠卡' },
              { type: 'todo' as const, label: '+ 待办' },
            ]
          ).map((btn) => (
            <button
              key={btn.type}
              type="button"
              onClick={() => {
                const nb = createBlock(btn.type, '');
                onChange([...blocks, nb]);
                setPendingFocusId(nb.id);
                soundEngine.click();
              }}
              className="px-2.5 py-1 rounded-lg bg-zinc-500/[0.08] hover:bg-zinc-500/16 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
