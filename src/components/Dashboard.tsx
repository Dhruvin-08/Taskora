import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  LayoutList,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskDTO,
  type TaskPriority,
  type TaskSort,
  type TaskStats,
  type TaskStatus,
  type UserProfileDTO,
} from '../shared/validation';
import {
  ApiError,
  createTask,
  deleteTask,
  fetchTasks,
  updateProfile,
  updateTask,
  type CreateTaskInput,
} from '../lib/api';
import { formatDueDate, getInitials } from '../lib/date';
import { Logo } from './Logo';
import { TaskModal } from './TaskModal';
import { AccountModal } from './AccountModal';
import { HoldToDeleteButton } from './HoldToDeleteButton';
import type { ToastType } from './Toast';

const HERO_BANNER_SRC = '/src/assets/images/banner_workspace_hero_1798553383849.jpg';

type NavView = 'all' | 'pending' | 'in_progress' | 'completed' | 'due_soon';

interface DashboardProps {
  profile: UserProfileDTO;
  onProfileChange: (next: UserProfileDTO) => void;
  onLogout: () => Promise<void>;
  onUnauthorized: () => void;
  onNotify: (type: ToastType, message: string) => void;
}

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  high: 'text-red-700 font-semibold',
  medium: 'text-amber-700 font-medium',
  low: 'text-stone-500',
};

const STATUS_SELECT_CLASS: Record<TaskStatus, string> = {
  pending: 'border-[#E2E2DC] bg-white text-stone-700',
  in_progress: 'border-amber-200 bg-amber-50/70 text-amber-800',
  completed: 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function getTodayLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function Dashboard({
  profile,
  onProfileChange,
  onLogout,
  onUnauthorized,
  onNotify,
}: DashboardProps) {
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [stats, setStats] = useState<TaskStats>({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
  });

  const [navView, setNavView] = useState<NavView>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [sortBy, setSortBy] = useState<TaskSort>('newest');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingTaskIds, setUpdatingTaskIds] = useState<Set<string>>(() => new Set());
  const [deletingTaskIds, setDeletingTaskIds] = useState<Set<string>>(() => new Set());

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [taskModalState, setTaskModalState] = useState<
    | { open: false }
    | { open: true; mode: 'create'; task: null }
    | { open: true; mode: 'edit'; task: TaskDTO }
  >({ open: false });
  const [accountOpen, setAccountOpen] = useState(false);

  const hasLoadedOnceRef = useRef(false);
  const requestIdRef = useRef(0);
  const lastHintToastRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const activeStatus: TaskStatus | 'all' =
    navView === 'pending' || navView === 'in_progress' || navView === 'completed'
      ? navView
      : 'all';
  const isDueSoon = navView === 'due_soon';

  const loadData = useCallback(
    async (opts?: { silent?: boolean }) => {
      const currentReqId = ++requestIdRef.current;
      if (!hasLoadedOnceRef.current && !opts?.silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setLoadError(null);

      try {
        const result = await fetchTasks({
          search: debouncedSearch || undefined,
          status: activeStatus,
          priority: priorityFilter,
          dueSoon: isDueSoon,
          sort: sortBy,
        });
        if (currentReqId !== requestIdRef.current) return;
        setTasks(result.tasks);
        setStats(result.stats);
        hasLoadedOnceRef.current = true;
      } catch (err) {
        if (currentReqId !== requestIdRef.current) return;
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized();
          return;
        }
        const message = err instanceof Error ? err.message : 'Unable to load tasks right now.';
        setLoadError(message);
      } finally {
        if (currentReqId === requestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [activeStatus, debouncedSearch, isDueSoon, onUnauthorized, priorityFilter, sortBy],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const completionPct = useMemo(() => {
    if (stats.total === 0) return 0;
    return Math.round((stats.completed / stats.total) * 100);
  }, [stats.completed, stats.total]);

  const firstName = useMemo(() => {
    const trimmed = profile.fullName.trim();
    if (!trimmed) return 'there';
    return trimmed.split(/\s+/)[0];
  }, [profile.fullName]);

  const openCount = stats.pending + stats.inProgress;

  const hasActiveFilters =
    navView !== 'all' || debouncedSearch.length > 0 || priorityFilter !== 'all';

  const clearFilters = () => {
    setNavView('all');
    setSearchInput('');
    setDebouncedSearch('');
    setPriorityFilter('all');
  };

  const viewTitle = useMemo(() => {
    switch (navView) {
      case 'pending':
        return 'Pending';
      case 'in_progress':
        return 'In Progress';
      case 'completed':
        return 'Completed';
      case 'due_soon':
        return 'Due Soon';
      default:
        return 'Workspace';
    }
  }, [navView]);

  const handleSaveTask = async (input: CreateTaskInput) => {
    try {
      if (taskModalState.open && taskModalState.mode === 'edit' && taskModalState.task) {
        await updateTask(taskModalState.task.id, input);
        setTaskModalState({ open: false });
        onNotify('success', 'Task saved.');
        await loadData({ silent: true });
      } else {
        await createTask(input);
        setTaskModalState({ open: false });
        const statusMismatch = activeStatus !== 'all' && input.status !== activeStatus;
        const priorityMismatch = priorityFilter !== 'all' && input.priority !== priorityFilter;
        const searchMismatch =
          debouncedSearch.length > 0 &&
          !input.title.toLowerCase().includes(debouncedSearch.toLowerCase()) &&
          !input.description.toLowerCase().includes(debouncedSearch.toLowerCase());
        if (statusMismatch || priorityMismatch || searchMismatch || navView === 'due_soon') {
          setNavView('all');
          setPriorityFilter('all');
          setSearchInput('');
          setDebouncedSearch('');
          onNotify('success', 'Task added and shown in All Tasks.');
        } else {
          onNotify('success', 'Task added.');
          await loadData({ silent: true });
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setTaskModalState({ open: false });
        onUnauthorized();
        return;
      }
      throw err;
    }
  };

  const handleStatusChange = async (task: TaskDTO, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;

    setUpdatingTaskIds((prev) => {
      const next = new Set(prev);
      next.add(task.id);
      return next;
    });

    try {
      await updateTask(task.id, { status: nextStatus });
      onNotify('success', `Moved to ${STATUS_LABELS[nextStatus]}.`);
      await loadData({ silent: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Failed to update task status.');
    } finally {
      setUpdatingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const handleDeleteTask = async (task: TaskDTO) => {
    setDeletingTaskIds((prev) => {
      const next = new Set(prev);
      next.add(task.id);
      return next;
    });

    try {
      await deleteTask(task.id);
      if (taskModalState.open && taskModalState.task?.id === task.id) {
        setTaskModalState({ open: false });
      }
      onNotify('success', `Deleted "${task.title}".`);
      await loadData({ silent: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setTaskModalState({ open: false });
        onUnauthorized();
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to delete task.';
      onNotify('error', message);
      throw err;
    } finally {
      setDeletingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const handleHoldHint = useCallback(() => {
    const now = Date.now();
    if (now - lastHintToastRef.current > 2400) {
      lastHintToastRef.current = now;
      onNotify('info', 'Press and hold delete for 3 seconds to remove a task.');
    }
  }, [onNotify]);

  const handleSaveProfileName = async (fullName: string) => {
    try {
      const updated = await updateProfile(fullName);
      onProfileChange(updated);
      onNotify('success', 'Profile updated.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      throw err;
    }
  };

  const navItems: Array<{
    id: NavView;
    label: string;
    icon: typeof LayoutList;
    count?: number;
  }> = [
    { id: 'all', label: 'All Tasks', icon: LayoutList, count: stats.total },
    { id: 'pending', label: 'Pending', icon: Circle, count: stats.pending },
    { id: 'in_progress', label: 'In Progress', icon: Clock, count: stats.inProgress },
    { id: 'completed', label: 'Completed', icon: CheckCircle2, count: stats.completed },
    { id: 'due_soon', label: 'Due Soon', icon: CalendarClock },
  ];

  const selectNav = (id: NavView) => {
    setNavView(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E5E5DF] px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-7">
          <Logo />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Task views" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = navView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectNav(item.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F2F2ED] text-[#171715]'
                    : 'text-stone-600 hover:bg-[#F7F7F4] hover:text-[#171715]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-[#171715]' : 'text-stone-400'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-[#171715] font-medium' : 'text-stone-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3">
        {/* Compact sidebar editorial note */}
        <div className="rounded-xl border border-[#ECECE6] bg-[#FAFAF8] p-3.5 text-xs leading-relaxed text-stone-600">
          <p className="font-display font-semibold text-[#171715] text-[13px]">
            Delete safeguard
          </p>
          <p className="mt-1 text-stone-500">
            Hold any delete button for <span className="font-mono text-[#171715]">3.0s</span> to
            confirm removal.
          </p>
        </div>

        <div className="border-t border-[#ECECE6] pt-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setAccountOpen(true);
            }}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-600 hover:bg-[#F7F7F4] hover:text-[#171715] transition-colors whitespace-nowrap"
          >
            <Settings className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
            <span>Account</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-stone-600 hover:bg-red-50 hover:text-red-700 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F6F3] text-[#171715] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-[#171715]/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-64 max-w-[82vw] h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5E5DF] bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E2DC] text-stone-700 hover:bg-stone-50 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display text-lg font-semibold tracking-tight text-[#171715] truncate">
              {viewTitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTaskModalState({ open: true, mode: 'create', task: null })}
              className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-[#171715] px-3.5 sm:px-4 text-sm font-semibold text-white hover:bg-[#2C2C28] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>New Task</span>
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              aria-label="Account profile"
              className="inline-flex h-9.5 items-center gap-2 rounded-lg border border-[#E2E2DC] bg-white px-2.5 sm:px-3 text-sm text-stone-700 hover:bg-[#FAFAF8] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#171715] font-display text-[11px] font-semibold text-white shrink-0">
                {getInitials(profile.fullName)}
              </span>
              <span className="hidden sm:inline max-w-[140px] truncate font-medium">
                {profile.fullName}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void onLogout()}
              aria-label="Log out"
              title="Log out"
              className="hidden sm:inline-flex h-9.5 w-9.5 items-center justify-center rounded-lg border border-[#E2E2DC] bg-white text-stone-600 hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 max-w-6xl w-full mx-auto space-y-5">
          {/* Editorial Workspace Banner */}
          <section
            aria-label="Workspace overview banner"
            className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-stone-800 to-stone-900 border border-[#E5E5DF]"
          >
            <img
              src={HERO_BANNER_SRC}
              alt="Sunlit desk workspace with linen notebook and brass pen"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-[center_62%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#171715]/88 via-[#171715]/62 to-[#171715]/18"
            />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5 px-6 py-6 sm:px-8 sm:py-7 text-white">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-white/75">{getTodayLabel()}</p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-tight [text-wrap:balance]">
                  {getGreeting()}, {firstName}.
                </h1>
                <p className="mt-2 text-sm text-white/85 leading-relaxed">
                  {isLoading
                    ? 'Loading your workspace...'
                    : stats.total === 0
                      ? 'A fresh page — add your first task to start building momentum.'
                      : openCount === 0
                        ? `Every single task is wrapped up. ${stats.completed} completed so far.`
                        : `${openCount} ${openCount === 1 ? 'task' : 'tasks'} open · ${stats.inProgress} in progress · ${completionPct}% complete`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setTaskModalState({ open: true, mode: 'create', task: null })}
                className="self-start sm:self-end inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#171715] hover:bg-stone-100 transition-colors whitespace-nowrap shrink-0 shadow-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add a task</span>
              </button>
            </div>
          </section>

          {/* Statistics Cards */}
          <section aria-label="Task statistics">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {(
                [
                  { id: 'all' as NavView, label: 'Total Tasks', value: stats.total, valueClass: 'text-[#171715]' },
                  { id: 'pending' as NavView, label: 'Pending', value: stats.pending, valueClass: 'text-stone-700' },
                  { id: 'in_progress' as NavView, label: 'In Progress', value: stats.inProgress, valueClass: 'text-amber-700' },
                  { id: 'completed' as NavView, label: 'Completed', value: stats.completed, valueClass: 'text-emerald-700' },
                ] as const
              ).map((stat) => {
                const isActive = navView === stat.id;
                return (
                  <button
                    key={stat.id}
                    type="button"
                    onClick={() => setNavView(stat.id)}
                    className={`text-left rounded-2xl border bg-white p-4 sm:p-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715] ${
                      isActive
                        ? 'border-[#171715]'
                        : 'border-[#E5E5DF] hover:border-stone-400'
                    }`}
                  >
                    <p className="text-xs sm:text-[13px] font-medium text-stone-500">
                      {stat.label}
                    </p>
                    <p
                      className={`mt-2 font-display text-3xl sm:text-[34px] font-bold tabular-nums leading-none tracking-[-0.03em] ${stat.valueClass}`}
                    >
                      {isLoading ? '—' : stat.value}
                    </p>
                  </button>
                );
              })}
            </div>

            {stats.total > 0 && (
              <div className="mt-3.5 flex items-center gap-3 text-xs text-stone-500">
                <div
                  className="h-1.5 flex-1 rounded-full bg-[#E5E5DF] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={completionPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Task completion progress"
                >
                  <div
                    className="h-full bg-[#171715] transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${completionPct / 100})` }}
                  />
                </div>
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {stats.completed}/{stats.total} done · {completionPct}%
                </span>
              </div>
            )}
          </section>

          {/* Task Workspace */}
          <section className="rounded-2xl border border-[#E5E5DF] bg-white overflow-hidden">
            {/* Search & Filter Toolbar */}
            <div className="border-b border-[#ECECE6] p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="relative flex-1">
                  <Search
                    className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search by title or note..."
                    aria-label="Search tasks"
                    className="w-full h-10 rounded-xl border border-[#E2E2DC] bg-[#FAFAF8] pl-9 pr-3 text-sm text-[#171715] placeholder:text-stone-400 focus:bg-white focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
                    aria-label="Filter by priority"
                    className="h-10 rounded-xl border border-[#E2E2DC] bg-white px-3 text-sm text-stone-700 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                  >
                    <option value="all">All priorities</option>
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]} priority
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as TaskSort)}
                    aria-label="Sort tasks"
                    className="h-10 rounded-xl border border-[#E2E2DC] bg-white px-3 text-sm text-stone-700 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
                  >
                    <option value="newest">Newest first</option>
                    <option value="due_asc">Due soonest</option>
                    <option value="priority_desc">Highest priority</option>
                    <option value="updated_desc">Recently updated</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => void loadData({ silent: true })}
                    disabled={isRefreshing}
                    aria-label="Refresh tasks"
                    title="Refresh tasks"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E2DC] bg-white text-stone-600 hover:bg-[#FAFAF8] transition-colors disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter tasks by status"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F2F2ED] p-1 overflow-x-auto max-w-full"
                >
                  {(
                    [
                      { id: 'all' as NavView, label: 'All' },
                      { id: 'pending' as NavView, label: 'Pending' },
                      { id: 'in_progress' as NavView, label: 'In Progress' },
                      { id: 'completed' as NavView, label: 'Completed' },
                    ] as const
                  ).map((tab) => {
                    const active = navView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setNavView(tab.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-white text-[#171715] shadow-xs'
                            : 'text-stone-600 hover:text-[#171715]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-semibold text-stone-600 hover:text-[#171715] underline underline-offset-4 whitespace-nowrap"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {/* Error State */}
            {loadError && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-700"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{loadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex h-8 items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap self-start sm:self-auto"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Loading Skeleton */}
            {isLoading && (
              <div className="divide-y divide-[#F0F0EA]" aria-label="Loading tasks">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center gap-4 px-5 py-4 animate-pulse">
                    <div className="h-5 w-5 rounded-full bg-stone-200 shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="h-4 w-2/5 rounded bg-stone-200" />
                      <div className="h-3 w-3/5 rounded bg-stone-100" />
                    </div>
                    <div className="hidden md:block h-8 w-28 rounded-lg bg-stone-100 shrink-0" />
                    <div className="hidden sm:block h-4 w-16 rounded bg-stone-100 shrink-0" />
                    <div className="hidden sm:block h-4 w-24 rounded bg-stone-100 shrink-0" />
                    <div className="h-8 w-20 rounded-lg bg-stone-100 shrink-0" />
                  </div>
                ))}
              </div>
            )}

            {/* Empty State */}
            {!isLoading && !loadError && tasks.length === 0 && (
              <div className="px-6 py-16 text-center">
                <p className="font-display text-xl font-semibold text-[#171715]">
                  {hasActiveFilters ? 'Nothing matches those filters.' : 'Your desk is clear.'}
                </p>
                <p className="mt-1.5 text-sm text-stone-500 max-w-sm mx-auto leading-relaxed">
                  {hasActiveFilters
                    ? 'Try clearing your search or switching back to All Tasks.'
                    : 'Jot down your first task to start tracking priorities and deadlines.'}
                </p>
                <div className="mt-6 flex items-center justify-center gap-3">
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="inline-flex h-10 items-center justify-center rounded-xl border border-[#D8D8D0] bg-white px-4 text-sm font-semibold text-stone-700 hover:bg-[#FAFAF8] transition-colors"
                    >
                      Show All Tasks
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTaskModalState({ open: true, mode: 'create', task: null })}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#171715] px-4 text-sm font-semibold text-white hover:bg-[#2C2C28] transition-colors"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Create First Task</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Populated Task List */}
            {!isLoading && tasks.length > 0 && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="hidden md:table-header-group border-b border-[#ECECE6] bg-[#FAFAF8] text-xs font-medium text-stone-500">
                      <tr>
                        <th scope="col" className="py-2.5 pl-5 pr-2 w-10">
                          <span className="sr-only">Complete</span>
                        </th>
                        <th scope="col" className="py-2.5 px-3">
                          Task
                        </th>
                        <th scope="col" className="py-2.5 px-3 w-36">
                          Status
                        </th>
                        <th scope="col" className="py-2.5 px-3 w-24">
                          Priority
                        </th>
                        <th scope="col" className="py-2.5 px-3 w-40">
                          Due date
                        </th>
                        <th scope="col" className="py-2.5 pl-3 pr-5 w-36 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0EA]">
                      {tasks.map((task) => {
                        const isCompleted = task.status === 'completed';
                        const isUpdating = updatingTaskIds.has(task.id);
                        const isDeletingRow = deletingTaskIds.has(task.id);
                        const due = formatDueDate(task.dueDate);
                        const dueClass = isCompleted
                          ? 'text-stone-400'
                          : due.state === 'overdue'
                            ? 'text-red-700 font-medium'
                            : due.state === 'today'
                              ? 'text-amber-700 font-medium'
                              : due.state === 'none'
                                ? 'text-stone-400'
                                : 'text-stone-600';

                        return (
                          <tr
                            key={task.id}
                            className="group hover:bg-[#FAFAF7] transition-colors flex flex-col md:table-row px-4 py-3.5 md:p-0 gap-2.5 md:gap-0"
                          >
                            <td className="md:py-3.5 md:pl-5 md:pr-2 align-top md:align-middle flex md:table-cell items-start gap-3">
                              <button
                                type="button"
                                disabled={isUpdating || isDeletingRow}
                                onClick={() =>
                                  void handleStatusChange(
                                    task,
                                    isCompleted ? 'pending' : 'completed',
                                  )
                                }
                                aria-label={
                                  isCompleted
                                    ? `Mark "${task.title}" as pending`
                                    : `Mark "${task.title}" as completed`
                                }
                                className={`mt-0.5 md:mt-0 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715] ${
                                  isCompleted
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-stone-300 bg-white text-transparent hover:border-[#171715]'
                                }`}
                              >
                                <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                              </button>

                              <div className="md:hidden min-w-0 flex-1">
                                <p
                                  className={`text-sm font-semibold leading-snug break-words ${
                                    isCompleted ? 'line-through text-stone-400' : 'text-[#171715]'
                                  }`}
                                >
                                  {task.title}
                                </p>
                                {task.description && (
                                  <p className="mt-1 text-xs text-stone-500 line-clamp-2 break-words">
                                    {task.description}
                                  </p>
                                )}
                              </div>
                            </td>

                            <td className="hidden md:table-cell py-3.5 px-3 align-middle max-w-md">
                              <p
                                className={`text-sm font-semibold leading-snug break-words ${
                                  isCompleted ? 'line-through text-stone-400' : 'text-[#171715]'
                                }`}
                              >
                                {task.title}
                              </p>
                              {task.description && (
                                <p className="mt-0.5 text-xs text-stone-500 line-clamp-1 break-words">
                                  {task.description}
                                </p>
                              )}
                            </td>

                            <td className="md:py-3.5 md:px-3 align-middle pl-8 md:pl-3 flex flex-wrap items-center gap-x-3 gap-y-2 md:table-cell">
                              <select
                                value={task.status}
                                disabled={isUpdating || isDeletingRow}
                                onChange={(e) =>
                                  void handleStatusChange(task, e.target.value as TaskStatus)
                                }
                                aria-label={`Change status for "${task.title}"`}
                                className={`h-8 rounded-lg border px-2 text-xs font-semibold transition-colors disabled:opacity-60 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10 ${STATUS_SELECT_CLASS[task.status]}`}
                              >
                                {TASK_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {STATUS_LABELS[s]}
                                  </option>
                                ))}
                              </select>

                              <span className={`md:hidden text-xs ${PRIORITY_TEXT_CLASS[task.priority]}`}>
                                {PRIORITY_LABELS[task.priority]}
                              </span>
                              <span className="md:hidden text-stone-300" aria-hidden="true">
                                ·
                              </span>
                              <span className={`md:hidden text-xs font-mono tabular-nums ${dueClass}`}>
                                {due.label}
                              </span>
                            </td>

                            <td className="hidden md:table-cell py-3.5 px-3 align-middle whitespace-nowrap">
                              <span className={`text-xs ${PRIORITY_TEXT_CLASS[task.priority]}`}>
                                {PRIORITY_LABELS[task.priority]}
                              </span>
                            </td>

                            <td className="hidden md:table-cell py-3.5 px-3 align-middle whitespace-nowrap">
                              <span className={`text-xs font-mono tabular-nums ${dueClass}`}>
                                {due.label}
                              </span>
                            </td>

                            <td className="md:py-3.5 md:pl-3 md:pr-5 align-middle pl-8 md:pl-3 flex md:table-cell items-center justify-end md:text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeletingRow}
                                  onClick={() =>
                                    setTaskModalState({ open: true, mode: 'edit', task })
                                  }
                                  aria-label={`Edit "${task.title}"`}
                                  title="Edit task"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-[#171715] transition-colors disabled:opacity-50"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>

                                <HoldToDeleteButton
                                  variant="row"
                                  durationMs={3000}
                                  disabled={isUpdating}
                                  isDeleting={isDeletingRow}
                                  ariaLabel={`Hold for 3 seconds to delete "${task.title}"`}
                                  onHint={handleHoldHint}
                                  onConfirm={() => handleDeleteTask(task)}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Quiet bottom tip banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECECE6] bg-[#FAFAF8] px-5 py-2.5 text-xs text-stone-500">
                  <span>
                    Showing <span className="font-mono tabular-nums text-[#171715] font-medium">{tasks.length}</span>{' '}
                    {tasks.length === 1 ? 'task' : 'tasks'}
                  </span>
                  <span>Press &amp; hold any delete button for 3 seconds to remove a task</span>
                </div>
              </>
            )}
          </section>
        </main>
      </div>

      {/* Create / Edit Task Modal */}
      {taskModalState.open && (
        <TaskModal
          mode={taskModalState.mode}
          initialTask={taskModalState.task}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          onClose={() => setTaskModalState({ open: false })}
        />
      )}

      {/* Account Profile Modal */}
      {accountOpen && (
        <AccountModal
          profile={profile}
          onSaveName={handleSaveProfileName}
          onLogout={onLogout}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </div>
  );
}
