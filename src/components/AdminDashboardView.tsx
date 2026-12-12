import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminOverview, AdminUserRow, AuthUser } from '../types/cloud';
import {
  deleteAdminUser,
  fetchAdminOverview,
  fetchAdminUsers,
  formatBytes,
  resetAdminUserPassword,
  updateAdminConfig,
  updateAdminUser,
} from '../utils/cloudApi';
import { soundEngine } from '../utils/sound';

const QUOTA_PRESETS_MB = [50, 150, 300, 500, 1024];

function formatUptime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0 分';
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}天 ${hours}小时 ${mins}分`;
  if (hours > 0) return `${hours}小时 ${mins}分`;
  return `${Math.max(1, mins)} 分钟`;
}

function formatDateTime(ts: number | null): string {
  if (!ts) return '未同步';
  try {
    return new Date(ts).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '-';
  }
}

export function AdminDashboardView({
  currentUser,
  onSelfQuotaUpdated,
}: {
  currentUser: AuthUser | null;
  onSelfQuotaUpdated?: (newLimitBytes: number) => void;
}) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // User list filters
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'admin' | 'active' | 'disabled'>('all');

  // Action states & modals
  const [configBusy, setConfigBusy] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [quotaModalUser, setQuotaModalUser] = useState<AdminUserRow | null>(null);
  const [quotaInputMb, setQuotaInputMb] = useState('150');
  const [pwdModalUser, setPwdModalUser] = useState<AdminUserRow | null>(null);
  const [pwdInput, setPwdInput] = useState('');
  const [deleteModalUser, setDeleteModalUser] = useState<AdminUserRow | null>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3600);
  }, []);

  const loadAll = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ov, list] = await Promise.all([fetchAdminOverview(), fetchAdminUsers()]);
      setOverview(ov);
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载管理数据失败');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.isAdmin) {
      void loadAll(false);
    } else {
      setLoading(false);
    }
  }, [currentUser?.isAdmin, loadAll]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (filterMode === 'admin' && !u.isAdmin) return false;
      if (filterMode === 'active' && u.disabled) return false;
      if (filterMode === 'disabled' && !u.disabled) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, query, filterMode]);

  async function handleToggleRegistration() {
    if (!overview || configBusy) return;
    setConfigBusy(true);
    try {
      const nextAllow = !overview.config.allowRegistration;
      const cfg = await updateAdminConfig({ allowRegistration: nextAllow });
      setOverview((prev) => (prev ? { ...prev, config: cfg } : prev));
      soundEngine.click();
      showToast('ok', nextAllow ? '已开放新用户自由注册' : '已暂停新用户开放注册');
    } catch (err) {
      soundEngine.wrong();
      showToast('err', err instanceof Error ? err.message : '更新配置失败');
    } finally {
      setConfigBusy(false);
    }
  }

  async function handleToggleDisabled(row: AdminUserRow) {
    setRowBusyId(row.id);
    try {
      const updated = await updateAdminUser({ userId: row.id, disabled: !row.disabled });
      setUsers((prev) => prev.map((u) => (u.id === row.id ? updated : u)));
      void fetchAdminOverview().then(setOverview).catch(() => {});
      soundEngine.click();
      showToast('ok', updated.disabled ? `已停用账号 @${row.username} 并注销其会话` : `已重新启用账号 @${row.username}`);
    } catch (err) {
      soundEngine.wrong();
      showToast('err', err instanceof Error ? err.message : '操作失败');
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleToggleRole(row: AdminUserRow) {
    setRowBusyId(row.id);
    try {
      const nextRole = row.isAdmin ? 'user' : 'admin';
      const updated = await updateAdminUser({ userId: row.id, role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === row.id ? updated : u)));
      void fetchAdminOverview().then(setOverview).catch(() => {});
      soundEngine.click();
      showToast(
        'ok',
        nextRole === 'admin' ? `已将 @${row.username} 设为管理员` : `已取消 @${row.username} 的管理员权限`,
      );
    } catch (err) {
      soundEngine.wrong();
      showToast('err', err instanceof Error ? err.message : '操作失败');
    } finally {
      setRowBusyId(null);
    }
  }

  async function handleSubmitQuota(e: React.FormEvent) {
    e.preventDefault();
    if (!quotaModalUser) return;
    const mb = Number(quotaInputMb);
    if (!Number.isFinite(mb) || mb < 10 || mb > 2048) {
      showToast('err', '配额需设置在 10 MB 至 2048 MB 之间');
      return;
    }
    setModalSubmitting(true);
    try {
      const updated = await updateAdminUser({ userId: quotaModalUser.id, quotaMb: mb });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      if (currentUser && updated.id === currentUser.id) {
        onSelfQuotaUpdated?.(updated.quotaBytes);
      }
      soundEngine.correct(1);
      showToast('ok', `已将 @${updated.username} 云盘配额调整为 ${mb} MB`);
      setQuotaModalUser(null);
    } catch (err) {
      soundEngine.wrong();
      showToast('err', err instanceof Error ? err.message : '更新配额失败');
    } finally {
      setModalSubmitting(false);
    }
  }

  async function handleSubmitResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwdModalUser) return;
    if (pwdInput.length < 6 || pwdInput.length > 72) {
      showToast('err', '新密码长度需为 6–72 位');
      return;
    }
    setModalSubmitting(true);
    try {
      await resetAdminUserPassword({ userId: pwdModalUser.id, newPassword: pwdInput });
      soundEngine.correct(1);
      showToast('ok', `已重置 @${pwdModalUser.username} 的密码并刷新其登录会话`);
      setPwdInput('');
      setPwdModalUser(null);
      void loadAll(true);
    } catch (err) {
      soundEngine.wrong();
      showToast('err', err instanceof Error ? err.message : '重置密码失败');
    } finally {
      setModalSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteModalUser) return;
    setModalSubmitting(true);
    try {
      await deleteAdminUser(deleteModalUser.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteModalUser.id));
      soundEngine.click();
      showToast('ok', `已永久删除账号 @${deleteModalUser.username} 及其全部云端数据`);
      setDeleteModalUser(null);
      void fetchAdminOverview().then(setOverview).catch(() => {});
    } catch (err) {
      soundEngine.wrong();
      showToast('err', err instanceof Error ? err.message : '删除失败');
    } finally {
      setModalSubmitting(false);
    }
  }

  if (!currentUser?.isAdmin) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-500/25 text-rose-500 flex items-center justify-center mx-auto">
          <ShieldOff className="w-7 h-7" />
        </div>
        <h1 className="font-editorial text-2xl">仅管理员可访问</h1>
        <p className="text-sm text-zinc-500">
          此面板仅对管理员账号（默认 <code className="font-mono">@fallrain</code>）开放，用于查看服务器资源与管理平台用户。
        </p>
      </div>
    );
  }

  const diskPct = overview?.disk?.usedPct ?? 0;
  const memPct = overview?.server.memUsedPct ?? 0;
  const driveCapPct = overview
    ? Math.min(
        100,
        Math.round(
          (overview.stats.totalDriveBytes / Math.max(1, overview.stats.globalDriveCapBytes)) * 1000,
        ) / 10,
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Top Admin Hero Bar */}
      <div className="relative overflow-hidden rounded-3xl border border-zinc-200/90 dark:border-white/[0.09] bg-gradient-to-br from-white via-zinc-50/90 to-amber-50/35 dark:from-[#16161a] dark:via-[#141418] dark:to-[#191714] p-5 sm:p-6 shadow-md shadow-zinc-950/[0.03] dark:shadow-xl">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-400/15 dark:bg-amber-400/[0.05] blur-3xl" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-amber-400 dark:text-amber-600 flex items-center justify-center shadow-sm shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-editorial text-2xl sm:text-3xl tracking-tight leading-tight">
                  管理员控制台
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                  @{currentUser.username} · 主管理视角
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                {overview ? (
                  <>
                    主机 <span className="font-mono text-zinc-700 dark:text-zinc-200">{overview.server.hostname}</span>
                    {' · '}
                    <span className="font-mono">
                      {overview.server.platform}/{overview.server.arch}
                    </span>
                    {' · '}
                    <span className="font-mono">Node {overview.server.nodeVersion}</span>
                    {' · '}
                    更新于{' '}
                    <span className="font-mono">
                      {new Date(overview.timestamp).toLocaleTimeString('zh-CN', { hour12: false })}
                    </span>
                  </>
                ) : (
                  '实时监测服务器健康指标、磁盘/云盘用量与全站账号状态'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {overview && (
              <button
                type="button"
                onClick={() => void handleToggleRegistration()}
                disabled={configBusy}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer disabled:opacity-60 ${
                  overview.config.allowRegistration
                    ? 'bg-emerald-500/12 hover:bg-emerald-500/18 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/12 hover:bg-rose-500/18 border-rose-500/30 text-rose-700 dark:text-rose-300'
                }`}
                title="一键开启或暂停新用户自由注册（管理员账号不受影响）"
              >
                {overview.config.allowRegistration ? (
                  <Unlock className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>{overview.config.allowRegistration ? '开放自由注册：开' : '开放自由注册：关'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              刷新监控
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 ${
              toast.kind === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {toast.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              {toast.text}
            </span>
            <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 px-4 py-3 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="glass-panel rounded-3xl p-12 flex items-center justify-center gap-2.5 text-sm text-zinc-500">
          <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
          正在读取服务器状态与用户统计…
        </div>
      ) : (
        overview && (
          <>
            {/* 4 Server & Platform Telemetry KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Card 1: Users */}
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">注册用户总数</span>
                  <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold tracking-tight">
                    {overview.stats.userCount}
                  </span>
                  <span className="text-xs text-zinc-500">位账号</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500">
                  <span>
                    活跃会话 <strong className="font-mono text-emerald-600 dark:text-emerald-400">{overview.stats.activeSessionCount}</strong>
                  </span>
                  <span>
                    管理员 <strong className="font-mono text-amber-600 dark:text-amber-400">{overview.stats.adminCount}</strong>
                  </span>
                  {overview.stats.disabledCount > 0 && (
                    <span>
                      已停用 <strong className="font-mono text-rose-500">{overview.stats.disabledCount}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Card 2: Disk Space */}
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">服务器磁盘空间</span>
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                      diskPct >= 88
                        ? 'bg-rose-500/12 text-rose-500'
                        : diskPct >= 75
                          ? 'bg-amber-500/12 text-amber-500'
                          : 'bg-emerald-500/12 text-emerald-500'
                    }`}
                  >
                    <HardDrive className="w-4 h-4" />
                  </span>
                </div>
                {overview.disk ? (
                  <>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-3xl font-extrabold tracking-tight">
                        {diskPct}%
                      </span>
                      <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                        余 {formatBytes(overview.disk.availBytes)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          diskPct >= 88
                            ? 'bg-rose-500'
                            : diskPct >= 75
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${diskPct}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 flex items-center justify-between">
                      <span>
                        已用 {formatBytes(overview.disk.usedBytes)} / {formatBytes(overview.disk.totalBytes)}
                      </span>
                      <span>安全线 1.5 GB</span>
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-zinc-500 py-3">当前运行环境未暴露磁盘 statfs 统计</div>
                )}
              </div>

              {/* Card 3: RAM & Node RSS */}
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">服务器内存占用</span>
                  <span className="w-8 h-8 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <Activity className="w-4 h-4" />
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-3xl font-extrabold tracking-tight">{memPct}%</span>
                  <span className="font-mono text-xs text-zinc-500">
                    Node {formatBytes(overview.server.processRssBytes)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      memPct >= 88 ? 'bg-rose-500' : memPct >= 72 ? 'bg-amber-500' : 'bg-sky-500'
                    }`}
                    style={{ width: `${memPct}%` }}
                  />
                </div>
                <div className="text-[11px] font-mono text-zinc-500 flex items-center justify-between">
                  <span>
                    {formatBytes(overview.server.memUsedBytes)} / {formatBytes(overview.server.memTotalBytes)}
                  </span>
                  <span>余 {formatBytes(overview.server.memFreeBytes)}</span>
                </div>
              </div>

              {/* Card 4: Global Cloud Drive & Notes */}
              <div className="glass-panel rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">全站云盘与笔记</span>
                  <span className="w-8 h-8 rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                    <Database className="w-4 h-4" />
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl sm:text-3xl font-extrabold tracking-tight">
                    {formatBytes(overview.stats.totalDriveBytes)}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    / {formatBytes(overview.stats.globalDriveCapBytes)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-violet-500 transition-all"
                    style={{ width: `${Math.max(driveCapPct, overview.stats.totalDriveBytes > 0 ? 2 : 0)}%` }}
                  />
                </div>
                <div className="text-[11px] text-zinc-500 flex items-center justify-between">
                  <span>
                    云盘文件 <strong className="font-mono text-zinc-700 dark:text-zinc-200">{overview.stats.totalDriveFiles}</strong> 份
                  </span>
                  <span>
                    云端笔记 <strong className="font-mono text-zinc-700 dark:text-zinc-200">{overview.stats.totalNotes}</strong> 篇
                  </span>
                </div>
              </div>
            </div>

            {/* Server Runtime Strip */}
            <div className="glass-panel rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 text-xs">
              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                <Cpu className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="font-bold">CPU：</span>
                <span className="font-mono">{overview.server.cpuCount} 核</span>
                {overview.server.platform !== 'win32' && (
                  <span className="text-zinc-500 font-mono">
                    · 负载 {overview.server.loadAvg.join(' / ')}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                <Clock className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="font-bold">服务运行：</span>
                <span className="font-mono">{formatUptime(overview.server.processUptimeSec)}</span>
                <span className="text-zinc-400">|</span>
                <span className="text-zinc-500">
                  主机 <span className="font-mono">{formatUptime(overview.server.hostUptimeSec)}</span>
                </span>
              </div>

              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300 min-w-0">
                <Server className="w-4 h-4 text-sky-500 shrink-0" />
                <span className="font-bold shrink-0">数据目录：</span>
                <span className="font-mono text-[11px] text-zinc-500 truncate max-w-[260px] sm:max-w-[360px]" title={overview.server.dataDir}>
                  {overview.server.dataDir}
                </span>
              </div>
            </div>

            {/* Account Management Section */}
            <div className="glass-panel rounded-3xl overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-base flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-amber-500" />
                    平台账户管理
                    <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-zinc-500/12 text-zinc-600 dark:text-zinc-300">
                      {filteredUsers.length} / {users.length}
                    </span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    查看每位用户的云同步状态、笔记数与云盘用量，支持调整空间配额、重置密码、停用或删除账号
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="搜索用户名 / 昵称…"
                      className="pl-8 pr-3 py-1.5 w-48 sm:w-56 rounded-xl bg-zinc-100/90 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.09] text-xs outline-none focus:border-amber-500/50"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-zinc-900/[0.04] dark:bg-white/[0.05] border border-zinc-900/[0.07] dark:border-white/[0.07]">
                    {(
                      [
                        ['all', '全部'],
                        ['admin', '管理员'],
                        ['active', '正常'],
                        ['disabled', '已停用'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFilterMode(id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-[background-color] cursor-pointer ${
                          filterMode === id
                            ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-xs text-zinc-500">
                  没有匹配当前筛选条件的账号
                </div>
              ) : (
                <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                  {filteredUsers.map((row) => {
                    const isSelf = row.id === currentUser.id;
                    const protectedAdmin = isSelf || row.isBuiltInAdmin;
                    const drivePct = Math.min(
                      100,
                      Math.round((row.driveUsedBytes / Math.max(1, row.quotaBytes)) * 100),
                    );
                    const busy = rowBusyId === row.id;

                    return (
                      <div
                        key={row.id}
                        className={`px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-[background-color] hover:bg-zinc-500/[0.03] ${
                          row.disabled ? 'opacity-65' : ''
                        }`}
                      >
                        {/* Identity + badges */}
                        <div className="flex items-center gap-3.5 min-w-0 lg:w-[270px] shrink-0">
                          <div
                            className={`w-10 h-10 rounded-xl font-mono font-black text-sm flex items-center justify-center shrink-0 ${
                              row.isAdmin
                                ? 'bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300'
                                : 'bg-zinc-900/10 dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200'
                            }`}
                          >
                            {row.displayName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate max-w-[140px]">
                                {row.displayName}
                              </span>
                              {row.isBuiltInAdmin ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                  主管理员
                                </span>
                              ) : row.isAdmin ? (
                                <span className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                  管理员
                                </span>
                              ) : null}
                              {row.disabled && (
                                <span className="px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                                  已停用
                                </span>
                              )}
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                  当前登录
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-500 truncate mt-0.5">
                              @{row.username} · 注册 {formatDateTime(row.createdAt)}
                            </div>
                          </div>
                        </div>

                        {/* Activity & Notes */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 flex-1 min-w-0 text-[11px]">
                          <div>
                            <div className="text-zinc-400">学习数据</div>
                            <div className="font-mono font-semibold text-zinc-700 dark:text-zinc-200 mt-0.5">
                              {row.noteCount} 笔记 · {row.pythonAnswered} 题
                            </div>
                            <div className="text-[10px] text-zinc-500">
                              四级 {row.cet4Submitted} 卷 · 六级 {row.cet6Submitted} 卷
                            </div>
                          </div>

                          <div>
                            <div className="text-zinc-400">会话与同步</div>
                            <div className="font-mono font-semibold text-zinc-700 dark:text-zinc-200 mt-0.5">
                              {row.activeSessions > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  {row.activeSessions} 活跃会话
                                </span>
                              ) : (
                                <span className="text-zinc-400">离线</span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500">
                              同步 {formatDateTime(row.lastSyncedAt)}
                            </div>
                          </div>

                          <div className="col-span-2 sm:col-span-1">
                            <div className="flex items-center justify-between text-zinc-400">
                              <span>云盘 ({row.driveFileCount} 文件)</span>
                              <span className="font-mono text-zinc-600 dark:text-zinc-300">
                                {Math.round(row.quotaBytes / 1024 / 1024)} MB
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-zinc-500/15 overflow-hidden mt-1.5">
                              <div
                                className={`h-full rounded-full ${
                                  drivePct >= 85 ? 'bg-rose-500' : 'bg-amber-500'
                                }`}
                                style={{ width: `${drivePct}%` }}
                              />
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500 mt-1">
                              已用 {formatBytes(row.driveUsedBytes)} ({drivePct}%)
                            </div>
                          </div>
                        </div>

                        {/* Per-User Admin Controls */}
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setQuotaModalUser(row);
                              setQuotaInputMb(String(Math.round(row.quotaBytes / 1024 / 1024)));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-500/10 hover:bg-zinc-500/18 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                            title="调整该用户的个人云盘空间上限"
                          >
                            <SlidersHorizontal className="w-3 h-3" /> 配额
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setPwdModalUser(row);
                              setPwdInput('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-500/10 hover:bg-zinc-500/18 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
                            title="重置该用户的登录密码"
                          >
                            <KeyRound className="w-3 h-3" /> 重置密码
                          </button>

                          <button
                            type="button"
                            disabled={busy || protectedAdmin}
                            onClick={() => void handleToggleRole(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/18 text-[11px] font-semibold text-sky-700 dark:text-sky-300 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            title={
                              protectedAdmin
                                ? '不能取消当前或主管理员权限'
                                : row.isAdmin
                                  ? '取消管理员权限'
                                  : '授予管理员权限'
                            }
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {row.isAdmin ? '降普通' : '设管理'}
                          </button>

                          <button
                            type="button"
                            disabled={busy || protectedAdmin}
                            onClick={() => void handleToggleDisabled(row)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                              row.disabled
                                ? 'bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            }`}
                            title={protectedAdmin ? '不能停用当前或主管理员账号' : row.disabled ? '恢复启用账号' : '停用该账号并强制下线'}
                          >
                            <Ban className="w-3 h-3" />
                            {row.disabled ? '启用' : '停用'}
                          </button>

                          <button
                            type="button"
                            disabled={busy || protectedAdmin}
                            onClick={() => setDeleteModalUser(row)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-[11px] font-semibold text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            title={protectedAdmin ? '不能删除当前或主管理员账号' : '永久删除账号及其数据'}
                          >
                            <Trash2 className="w-3 h-3" /> 删除
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )
      )}

      {/* Modal 1: Adjust User Drive Quota */}
      <AnimatePresence>
        {quotaModalUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setQuotaModalUser(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleSubmitQuota(e)}
              className="w-full max-w-sm rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#15151a] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base">调整云盘空间配额</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    目标账号：@{quotaModalUser.username}（当前已用 {formatBytes(quotaModalUser.driveUsedBytes)}）
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuotaModalUser(null)}
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUOTA_PRESETS_MB.map((mb) => (
                  <button
                    key={mb}
                    type="button"
                    onClick={() => setQuotaInputMb(String(mb))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border cursor-pointer transition-colors ${
                      Number(quotaInputMb) === mb
                        ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-transparent'
                        : 'border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-500/10'
                    }`}
                  >
                    {mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  自定义配额（MB，范围 10 – 2048）
                </label>
                <input
                  type="number"
                  min={10}
                  max={2048}
                  value={quotaInputMb}
                  onChange={(e) => setQuotaInputMb(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] font-mono text-sm outline-none focus:border-amber-500/60"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQuotaModalUser(null)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-500/12 text-xs font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {modalSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  保存配额
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal 2: Reset User Password */}
      <AnimatePresence>
        {pwdModalUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPwdModalUser(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleSubmitResetPassword(e)}
              className="w-full max-w-sm rounded-3xl border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#15151a] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base">重置用户密码</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    账号：@{pwdModalUser.username}（重置后将自动注销其旧会话）
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPwdModalUser(null)}
                  className="p-1.5 rounded-lg hover:bg-zinc-500/15 text-zinc-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                  设置新密码（6–72 位）
                </label>
                <input
                  type="password"
                  value={pwdInput}
                  onChange={(e) => setPwdInput(e.target.value)}
                  autoFocus
                  placeholder="输入新的登录密码"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-sm outline-none focus:border-amber-500/60"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPwdModalUser(null)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-500/12 text-xs font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {modalSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  确认重置
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal 3: Delete User Confirmation */}
      <AnimatePresence>
        {deleteModalUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteModalUser(null)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-rose-500/30 bg-white dark:bg-[#15151a] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base text-rose-600 dark:text-rose-400">
                    永久删除账号 @{deleteModalUser.username}？
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                    此操作不可撤销：将同时清除该账号的 {deleteModalUser.noteCount} 篇云端笔记、刷题进度以及{' '}
                    {deleteModalUser.driveFileCount} 份云盘文件（{formatBytes(deleteModalUser.driveUsedBytes)}）。
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteModalUser(null)}
                  className="px-3.5 py-2 rounded-xl bg-zinc-500/12 text-xs font-semibold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={modalSubmitting}
                  onClick={() => void handleConfirmDelete()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {modalSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  确认永久删除
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
