import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Cloud,
  HardDrive,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import type { AuthUser, CloudSyncStatus, DriveQuota } from '../types/cloud';
import {
  changePassword,
  formatBytes,
  loginAccount,
  logoutAccount,
  registerAccount,
} from '../utils/cloudApi';
import { soundEngine } from '../utils/sound';

export function AuthModal({
  open,
  user,
  quota,
  syncStatus,
  lastSyncedAt,
  onClose,
  onAuthSuccess,
  onLogoutSuccess,
  onManualSync,
  onOpenAdmin,
}: {
  open: boolean;
  user: AuthUser | null;
  quota: DriveQuota;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  onClose: () => void;
  onAuthSuccess: (user: AuthUser, quota: DriveQuota, isNewRegistration: boolean) => Promise<void>;
  onLogoutSuccess: () => void;
  onManualSync: () => Promise<void>;
  onOpenAdmin?: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Change password state (when logged in)
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  async function handleSubmitAuth(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const uname = username.trim();
    if (!uname) {
      setError('请输入用户名');
      return;
    }
    if (password.length < 6) {
      setError('密码至少 6 位');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await registerAccount({
              username: uname,
              password,
              displayName: displayName.trim() || undefined,
            })
          : await loginAccount({ username: uname, password });
      soundEngine.correct(1);
      await onAuthSuccess(res.user, res.quota, mode === 'register');
      setPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
      soundEngine.wrong();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPwdMsg(null);
    if (newPassword.length < 6) {
      setError('新密码至少 6 位');
      return;
    }
    setSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg('密码修改成功');
      setPwdOpen(false);
      soundEngine.correct(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : '修改失败');
      soundEngine.wrong();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setSubmitting(true);
    try {
      await logoutAccount();
      onLogoutSuccess();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  const usedPct = Math.min(100, Math.round((quota.usedBytes / Math.max(1, quota.limitBytes)) * 100));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#15151a] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                  <Cloud className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h2 className="font-editorial text-lg leading-tight">
                    {user ? '云端账号与同步' : 'StudyPulse 云同步账号'}
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    {user
                      ? '笔记、刷题进度与学习云盘跨设备自动漫游'
                      : '防清缓存丢失 · 赠 150 MB 个人学习资料云盘'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user ? (
              /* Logged-in Account Overview */
              <div className="p-6 space-y-4">
                <div className="rounded-2xl bg-zinc-500/[0.05] border border-zinc-500/12 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-mono font-black text-base flex items-center justify-center shrink-0">
                      {user.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm truncate">{user.displayName}</span>
                        {user.isAdmin && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/18 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold shrink-0">
                            管理员
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-zinc-500 truncate">@{user.username}</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {syncStatus === 'syncing' ? '同步中…' : '云端已连'}
                  </span>
                </div>

                {/* Quota card */}
                <div className="rounded-2xl bg-zinc-500/[0.04] border border-zinc-500/12 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200">
                      <HardDrive className="w-3.5 h-3.5 text-amber-500" />
                      个人学习云盘空间
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {formatBytes(quota.usedBytes)} / {formatBytes(quota.limitBytes)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-500/15 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        usedPct >= 85 ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                      style={{ width: `${usedPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>
                      已存 {quota.fileCount}/{quota.maxFiles} 个文件 · 单文件上限{' '}
                      {formatBytes(quota.maxFileBytes)}
                    </span>
                    {lastSyncedAt && (
                      <span className="font-mono">
                        最近同步 {new Date(lastSyncedAt).toLocaleTimeString('zh-CN', { hour12: false })}
                      </span>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                    {error}
                  </div>
                )}
                {pwdMsg && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                    {pwdMsg}
                  </div>
                )}

                {pwdOpen && (
                  <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-2.5 pt-1">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="输入当前密码"
                      className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-amber-500/50"
                      required
                    />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="输入新密码（至少 6 位）"
                      className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-xs outline-none focus:border-amber-500/50"
                      required
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPwdOpen(false)}
                        className="px-3 py-1.5 rounded-xl bg-zinc-500/12 text-xs font-semibold cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-3.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                      >
                        确认修改
                      </button>
                    </div>
                  </form>
                )}

                {user.isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAdmin();
                      onClose();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/22 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-extrabold cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    进入管理员控制台（服务器监控 & 账户管理）
                  </button>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void onManualSync()}
                    disabled={syncStatus === 'syncing'}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                    立即云端同步
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPwdOpen((v) => !v);
                      setError(null);
                      setPwdMsg(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-zinc-500/10 hover:bg-zinc-500/18 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> 改密码
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={submitting}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> 退出
                  </button>
                </div>
              </div>
            ) : (
              /* Login / Register Form */
              <form onSubmit={(e) => void handleSubmitAuth(e)} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-900/[0.05] dark:bg-white/[0.05]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      mode === 'register'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" /> 免费注册
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      mode === 'login'
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" /> 账号登录
                  </button>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                      用户名
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoFocus
                      placeholder="2–24 位中文、字母或数字（如 fallrain）"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-sm outline-none focus:border-amber-500/60"
                      required
                    />
                  </div>

                  {mode === 'register' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                        显示昵称（选填）
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="留空则默认使用用户名"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-sm outline-none focus:border-amber-500/60"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                      密码
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="至少 6 位字符"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-sm outline-none focus:border-amber-500/60"
                      required
                    />
                  </div>

                  {mode === 'register' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                        确认密码
                      </label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="再次输入密码"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-sm outline-none focus:border-amber-500/60"
                        required
                      />
                    </div>
                  )}
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                    {error}
                  </div>
                )}

                <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/20 p-3 text-[11.5px] text-zinc-600 dark:text-zinc-300 flex items-start gap-2 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {mode === 'register'
                      ? '注册后自动把你当前浏览器里已有的笔记、错题和刷题进度无损同步到云端，并开通 150 MB 个人学习云盘。'
                      : '登录后自动合并本机与云端笔记和学习进度，跨设备随时续学不丢数据。'}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-extrabold shadow-md inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'register' ? '立即注册并开启云同步' : '登录并同步我的数据'}
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
