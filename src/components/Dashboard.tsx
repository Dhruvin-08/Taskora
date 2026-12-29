import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  LayoutGrid,
  LayoutList,
  List,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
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
import { formatDueDate } from '../lib/date';
import { Logo } from './Logo';
import { PullLampToggle } from './PullLampToggle';
import {
  EditorialAvatar,
  readStoredAvatarId,
  writeStoredAvatarId,
  type AvatarId,
} from './EditorialAvatar';
import { AnimatedNumber } from './AnimatedNumber';
import { TaskModal } from './TaskModal';
import { AccountModal } from './AccountModal';
import { HoldToDeleteButton } from './HoldToDeleteButton';
import type { ToastType } from './Toast';

type NavView = 'all' | 'pending' | 'in_progress' | 'completed' | 'due_soon';
type TaskLayout = 'index' | 'cards';

interface DashboardProps {
  profile: UserProfileDTO;
  onProfileChange: (next: UserProfileDTO) => void;
  onLogout: () => Promise<void>;
  onUnauthorized: () => void;
  onNotify: (type: ToastType, message: string) => void;
}

const PRIORITY_DOT_CLASS: Record<TaskPriority, string> = {
  high: 'bg-[#B42318] dark:bg-[#E55A52]',
  medium: 'bg-[#9A5B13] dark:bg-[#DFA046]',
  low: 'bg-[#B6B3A8] dark:bg-[#5B5A53]',
};

const PRIORITY_TEXT_CLASS: Record<TaskPriority, string> = {
  high: 'text-[#991B1B] dark:text-[#F49A95]',
  medium: 'text-[#8C4E0E] dark:text-[#E5B465]',
  low: 'text-[#75726A] dark:text-[#8E8D86]',
};

const NEXT_PRIORITY: Record<TaskPriority, TaskPriority> = {
  low: 'medium',
  medium: 'high',
  high: 'low',
};

const STATUS_SELECT_CLASS: Record<TaskStatus, string> = {
  pending:
    'border-[#DDDAD1] bg-transparent text-[#4B4942] hover:border-[#141413]/40 dark:border-[#2A2A27] dark:text-[#C5C4BC] dark:hover:border-[#F2F1EC]/40',
  in_progress:
    'border-[#9A5B13]/30 bg-[#9A5B13]/[0.06] text-[#8C4E0E] hover:border-[#9A5B13]/55 dark:border-[#DFA046]/35 dark:bg-[#DFA046]/[0.09] dark:text-[#EBC078]',
  completed:
    'border-[#141413]/15 bg-[#141413]/[0.045] text-[#45433D] hover:border-[#141413]/35 dark:border-[#F2F1EC]/18 dark:bg-[#F2F1EC]/[0.07] dark:text-[#CECDC6]',
};

const RADIAL_SIZE = 96;
const RADIAL_STROKE = 5;
const RADIAL_RADIUS = (RADIAL_SIZE - RADIAL_STROKE * 2) / 2;
const RADIAL_CIRCUMFERENCE = 2 * Math.PI * RADIAL_RADIUS;

const LAYOUT_KEY = 'taskflow-layout';

function readInitialLayout(): TaskLayout {
  if (typeof window === 'undefined') return 'index';
  try {
    return window.localStorage.getItem(LAYOUT_KEY) === 'cards' ? 'cards' : 'index';
  } catch {
    return 'index';
  }
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function getEditorialDate(): { weekday: string; monthDay: string; year: string } {
  const now = new Date();
  return {
    weekday: now.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase(),
    monthDay: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase(),
    year: String(now.getFullYear()),
  };
}

function handlePointerMoveSheen(event: ReactPointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  event.currentTarget.style.setProperty('--mx', `${x}px`);
  event.currentTarget.style.setProperty('--my', `${y}px`);
}

function EmptyDeskArtwork({
  mode,
}: {
  mode: 'filtered' | 'all' | 'pending' | 'in_progress' | 'completed' | 'due_soon';
}) {
  return (
    <div className="animate-empty-float mx-auto mb-6 flex h-24 w-24 items-center justify-center">
      <svg
        width="96"
        height="96"
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="text-[#C8C5BC] dark:text-[#33332F]"
      >
        {/* Subtle miniature hanging lamp motif */}
        <line x1="48" y1="6" x2="48" y2="18" stroke="currentColor" strokeWidth="1.2" />
        <path
          d="M36 25C36 19.8 41.4 16 48 16C54.6 16 60 19.8 60 25H36Z"
          className="stroke-[#141413]/45 dark:stroke-[#F2F1EC]/35 fill-transparent"
          strokeWidth="1.3"
        />
        <circle
          cx="48"
          cy="25.5"
          r="2.2"
          className="fill-[#DFA046]/80 dark:fill-[#F5C975]"
        />
        {/* Warm faint light cone */}
        <path
          d="M39 27L24 58H72L57 27"
          className="fill-[#DFA046]/[0.06] dark:fill-[#F5C975]/[0.06]"
        />

        {/* Editorial drafting sheet */}
        <rect
          x="20"
          y="40"
          width="56"
          height="42"
          rx="8"
          className="fill-[#F5F4F0] stroke-current dark:fill-[#0C0C0B]"
          strokeWidth="1.3"
        />
        <line
          x1="30"
          y1="54"
          x2="66"
          y2="54"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <line
          x1="30"
          y1="63"
          x2="56"
          y2="63"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <line
          x1="30"
          y1="72"
          x2="44"
          y2="72"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {mode === 'filtered' ? (
          <>
            <circle
              cx="65"
              cy="69"
              r="9"
              className="fill-[#F5F4F0] stroke-[#141413] dark:fill-[#080808] dark:stroke-[#F2F1EC]"
              strokeWidth="1.6"
            />
            <line
              x1="71.5"
              y1="75.5"
              x2="78"
              y2="82"
              className="stroke-[#141413] dark:stroke-[#F2F1EC]"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        ) : mode === 'due_soon' ? (
          <>
            <circle
              cx="65"
              cy="69"
              r="9"
              className="fill-[#F5F4F0] stroke-[#B42318] dark:fill-[#080808] dark:stroke-[#E55A52]"
              strokeWidth="1.6"
            />
            <path
              d="M65 64V69.2L68.5 71.2"
              className="stroke-[#B42318] dark:stroke-[#E55A52]"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : mode === 'in_progress' ? (
          <>
            <circle
              cx="65"
              cy="69"
              r="9"
              className="fill-[#F5F4F0] stroke-[#9A5B13] dark:fill-[#080808] dark:stroke-[#DFA046]"
              strokeWidth="1.6"
              strokeDasharray="34 22"
            />
            <circle
              cx="65"
              cy="69"
              r="2.4"
              className="fill-[#9A5B13] dark:fill-[#DFA046]"
            />
          </>
        ) : (
          <>
            <circle
              cx="65"
              cy="69"
              r="9"
              className="fill-[#141413] dark:fill-[#F2F1EC]"
            />
            <path
              d="M61.2 69.2L63.8 71.8L69 66.4"
              className="stroke-[#F5F4F0] dark:stroke-[#080808]"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
      </svg>
    </div>
  );
}

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];

function CompletionCelebration() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span className="animate-complete-ring absolute inset-0 rounded-full border border-[#141413] dark:border-[#F2F1EC]" />
      {SPARK_ANGLES.map((angle) => (
        <span
          key={angle}
          style={{ ['--spark-angle' as string]: `${angle}deg` }}
          className="animate-spark-out absolute h-1.5 w-[1.5px] rounded-full bg-[#141413] dark:bg-[#F2F1EC]"
        />
      ))}
    </span>
  );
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
  const [taskLayout, setTaskLayout] = useState<TaskLayout>(readInitialLayout);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [sortBy, setSortBy] = useState<TaskSort>('newest');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingTaskIds, setUpdatingTaskIds] = useState<Set<string>>(() => new Set());
  const [deletingTaskIds, setDeletingTaskIds] = useState<Set<string>>(() => new Set());
  const [exitingTaskIds, setExitingTaskIds] = useState<Set<string>>(() => new Set());
  const [pulsingTaskIds, setPulsingTaskIds] = useState<Set<string>>(() => new Set());
  const [priorityPopIds, setPriorityPopIds] = useState<Set<string>>(() => new Set());
  const [avatarId, setAvatarId] = useState<AvatarId>(() =>
    readStoredAvatarId(profile.id, profile.email || profile.fullName),
  );

  useEffect(() => {
    setAvatarId(readStoredAvatarId(profile.id, profile.email || profile.fullName));
  }, [profile.email, profile.fullName, profile.id]);

  const handleAvatarChange = useCallback(
    (next: AvatarId) => {
      setAvatarId(next);
      writeStoredAvatarId(profile.id, next);
    },
    [profile.id],
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [taskModalState, setTaskModalState] = useState<
    | { open: false }
    | { open: true; mode: 'create'; task: null }
    | { open: true; mode: 'edit'; task: TaskDTO }
  >({ open: false });
  const [accountOpen, setAccountOpen] = useState(false);

  const hasLoadedOnceRef = useRef(false);
  const requestIdRef = useRef(0);
  const lastHintToastRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const drawerTimerRef = useRef<number | null>(null);

  const openMobileMenu = useCallback(() => {
    if (drawerTimerRef.current !== null) {
      window.clearTimeout(drawerTimerRef.current);
      drawerTimerRef.current = null;
    }
    setDrawerMounted(true);
    setMobileMenuOpen(true);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
    if (drawerTimerRef.current !== null) {
      window.clearTimeout(drawerTimerRef.current);
    }
    drawerTimerRef.current = window.setTimeout(() => {
      setDrawerMounted(false);
      drawerTimerRef.current = null;
    }, 230);
  }, []);

  useEffect(() => {
    return () => {
      if (drawerTimerRef.current !== null) {
        window.clearTimeout(drawerTimerRef.current);
      }
    };
  }, []);

  // Sliding tab underline measurement
  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [tabIndicator, setTabIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(LAYOUT_KEY, taskLayout);
    } catch {
      // ignore storage errors
    }
  }, [taskLayout]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Global desktop shortcuts: N -> new task, / -> search, Escape -> close drawer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && mobileMenuOpen) {
        closeMobileMenu();
        return;
      }

      if (taskModalState.open || accountOpen) return;

      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditable || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        setTaskModalState({ open: true, mode: 'create', task: null });
      } else if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [accountOpen, closeMobileMenu, mobileMenuOpen, taskModalState.open]);

  const measureIndicators = useCallback(() => {
    const activeTabEl = tabButtonRefs.current[navView];
    const tabContainerEl = tabsContainerRef.current;
    if (activeTabEl && tabContainerEl) {
      const containerRect = tabContainerEl.getBoundingClientRect();
      const btnRect = activeTabEl.getBoundingClientRect();
      setTabIndicator({
        left: btnRect.left - containerRect.left + tabContainerEl.scrollLeft,
        width: btnRect.width,
        ready: true,
      });
    }
  }, [navView]);

  useLayoutEffect(() => {
    measureIndicators();
  }, [measureIndicators, stats]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicators);
    return () => window.removeEventListener('resize', measureIndicators);
  }, [measureIndicators]);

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

  const radialOffset = RADIAL_CIRCUMFERENCE * (1 - completionPct / 100);

  const firstName = useMemo(() => {
    const trimmed = profile.fullName.trim();
    if (!trimmed) return 'there';
    return trimmed.split(/\s+/)[0];
  }, [profile.fullName]);

  const editorialDate = useMemo(() => getEditorialDate(), []);
  const openCount = stats.pending + stats.inProgress;

  const hasActiveFilters =
    navView !== 'all' || debouncedSearch.length > 0 || priorityFilter !== 'all';

  const clearFilters = () => {
    setNavView('all');
    setSearchInput('');
    setDebouncedSearch('');
    setPriorityFilter('all');
  };

  const viewSubtitle = useMemo(() => {
    switch (navView) {
      case 'pending':
        return 'Queued tasks awaiting your next block of focus.';
      case 'in_progress':
        return 'Work actively underway across your desk.';
      case 'completed':
        return 'Everything you have finished and signed off.';
      case 'due_soon':
        return 'Deadlines arriving soon or already overdue.';
      default:
        if (isLoading) return 'Gathering your latest tasks...';
        if (stats.total === 0) return 'An open slate. Add your first task to begin.';
        if (openCount === 0) return `Clear desk — all ${stats.completed} tasks are complete.`;
        return `${openCount} open ${openCount === 1 ? 'task' : 'tasks'}, with ${stats.inProgress} actively in motion.`;
    }
  }, [isLoading, navView, openCount, stats.completed, stats.inProgress, stats.total]);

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
          onNotify('success', 'Task added to All Tasks.');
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

    if (nextStatus === 'completed') {
      setPulsingTaskIds((prev) => {
        const next = new Set(prev);
        next.add(task.id);
        return next;
      });
      window.setTimeout(() => {
        setPulsingTaskIds((prev) => {
          const next = new Set(prev);
          next.delete(task.id);
          return next;
        });
      }, 500);
    }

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

  const handleCyclePriority = async (task: TaskDTO) => {
    const nextPriority = NEXT_PRIORITY[task.priority];

    setPriorityPopIds((prev) => {
      const next = new Set(prev);
      next.add(task.id);
      return next;
    });
    window.setTimeout(() => {
      setPriorityPopIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }, 320);

    setUpdatingTaskIds((prev) => {
      const next = new Set(prev);
      next.add(task.id);
      return next;
    });

    try {
      await updateTask(task.id, { priority: nextPriority });
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? { ...item, priority: nextPriority } : item)),
      );
      onNotify('success', `Priority set to ${PRIORITY_LABELS[nextPriority]}.`);
      await loadData({ silent: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Failed to update priority.');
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

    const isFromModal = taskModalState.open && taskModalState.task?.id === task.id;

    try {
      await deleteTask(task.id);
      if (isFromModal) {
        setTaskModalState({ open: false });
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      setExitingTaskIds((prev) => {
        const next = new Set(prev);
        next.add(task.id);
        return next;
      });

      if (!prefersReduced) {
        await new Promise((resolve) => window.setTimeout(resolve, 330));
      }

      setTasks((prev) => prev.filter((item) => item.id !== task.id));
      onNotify('success', `Removed "${task.title}".`);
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
      setExitingTaskIds((prev) => {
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
      onNotify('info', 'Press and hold the delete ring for 3 seconds to remove a task.');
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
    shortLabel: string;
    icon: typeof LayoutList;
    count?: number;
  }> = [
    { id: 'all', label: 'All Tasks', shortLabel: 'All', icon: LayoutList, count: stats.total },
    { id: 'pending', label: 'Pending', shortLabel: 'Pending', icon: Circle, count: stats.pending },
    {
      id: 'in_progress',
      label: 'In Progress',
      shortLabel: 'In Progress',
      icon: Clock,
      count: stats.inProgress,
    },
    {
      id: 'completed',
      label: 'Completed',
      shortLabel: 'Completed',
      icon: CheckCircle2,
      count: stats.completed,
    },
    { id: 'due_soon', label: 'Due Soon', shortLabel: 'Due Soon', icon: CalendarClock },
  ];

  const ledgerStats = [
    {
      id: 'pending' as NavView,
      label: 'Pending',
      value: stats.pending,
      dotClass: 'bg-[#A6A397] dark:bg-[#6E6D66]',
      barClass: 'bg-[#141413]/45 dark:bg-[#F2F1EC]/40',
      valueClass: 'text-[#3F3D37] dark:text-[#CFCFC7]',
    },
    {
      id: 'in_progress' as NavView,
      label: 'In Progress',
      value: stats.inProgress,
      dotClass: 'bg-[#9A5B13] dark:bg-[#DFA046]',
      barClass: 'bg-[#9A5B13] dark:bg-[#DFA046]',
      valueClass: 'text-[#8C4E0E] dark:text-[#EBBF75]',
    },
    {
      id: 'completed' as NavView,
      label: 'Completed',
      value: stats.completed,
      dotClass: 'bg-[#141413] dark:bg-[#F2F1EC]',
      barClass: 'bg-[#141413] dark:bg-[#F2F1EC]',
      valueClass: 'text-[#141413] dark:text-[#F2F1EC]',
    },
  ];

  const selectNav = (id: NavView) => {
    setNavView(id);
    if (mobileMenuOpen) closeMobileMenu();
  };

  const renderSidebar = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#EFEEE9] border-r border-[#DFDDD5] px-4 py-6 transition-colors duration-200 dark:bg-[#0C0C0B] dark:border-[#1E1E1C]">
      <div className="flex items-center justify-between px-2">
        <Logo />
        {isMobile && (
          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close navigation"
            className="btn-spring group relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#DFDDD5] text-[#57554E] hover:border-[#141413] hover:text-[#141413] cursor-pointer dark:border-[#2A2A27] dark:text-[#A5A49D] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
          >
            <span
              aria-hidden="true"
              className="absolute h-[1.5px] w-3.5 rounded-full bg-current rotate-45 transition-transform duration-200 group-hover:rotate-[135deg]"
            />
            <span
              aria-hidden="true"
              className="absolute h-[1.5px] w-3.5 rounded-full bg-current -rotate-45 transition-transform duration-200 group-hover:rotate-45"
            />
          </button>
        )}
      </div>

      {/* Single Minimal Profile Button */}
      <button
        type="button"
        onClick={() => {
          if (mobileMenuOpen) closeMobileMenu();
          setAccountOpen(true);
        }}
        aria-label={`Open profile for ${profile.fullName}`}
        className="btn-spring group w-full flex items-center gap-3 rounded-2xl border border-[#DFDDD5] bg-[#F5F4F0]/90 p-3 text-left shadow-xs hover:border-[#141413]/35 hover:bg-white cursor-pointer dark:border-[#242421] dark:bg-[#121210] dark:hover:border-[#F2F1EC]/30 dark:hover:bg-[#181816]"
      >
        <EditorialAvatar avatarId={avatarId} size={46} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold leading-snug text-[#141413] dark:text-[#F2F1EC]">
            {profile.fullName}
          </p>
          <p className="mt-0.5 truncate text-[11.5px] leading-snug text-[#6E6B63] dark:text-[#8E8D86]">
            {profile.email}
          </p>
        </div>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-[#9A978E] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[#141413] dark:text-[#66655F] dark:group-hover:text-[#F2F1EC]"
          aria-hidden="true"
        />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#141413] dark:bg-[#080808] dark:text-[#F2F1EC] flex transition-colors duration-200">
      {/* Desktop Minimal Profile Rail */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {renderSidebar(false)}
      </aside>

      {/* Mobile Slide-In / Slide-Out Profile Drawer */}
      {drawerMounted && (
        <div
          className={`fixed inset-0 z-40 flex lg:hidden bg-[#080808]/55 dark:bg-black/80 backdrop-blur-[3px] ${
            mobileMenuOpen ? 'animate-backdrop-enter' : 'animate-backdrop-exit pointer-events-none'
          }`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeMobileMenu();
          }}
        >
          <div
            className={`w-[288px] max-w-[85vw] h-full shadow-2xl ${
              mobileMenuOpen ? 'animate-drawer-enter' : 'animate-drawer-exit'
            }`}
          >
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Open Editorial Canvas */}
      <div className="relative flex-1 min-w-0 flex flex-col">
        {/* Desktop Hanging Pull-Cord Lamp anchored directly from top edge */}
        <div className="hidden lg:block absolute top-0 right-6 xl:right-12 z-30">
          <PullLampToggle variant="pendant" />
        </div>

        {/* Clean Minimal Mobile Header — New button vertically centered independently of lamp cord */}
        <header className="lg:hidden sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#DFDDD5] bg-[#F5F4F0]/92 backdrop-blur-md px-4 dark:border-[#1E1E1C] dark:bg-[#080808]/92 overflow-visible">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={openMobileMenu}
              aria-label="Open profile menu"
              className="btn-spring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DFDDD5] text-[#141413] hover:bg-[#E6E4DC]/60 cursor-pointer dark:border-[#262624] dark:text-[#F2F1EC] dark:hover:bg-[#191917]"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <Logo />
          </div>

          <div className="flex h-14 items-center gap-2 shrink-0">
            <div className="relative h-14 w-12 shrink-0">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30">
                <PullLampToggle variant="compact" />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTaskModalState({ open: true, mode: 'create', task: null })}
              aria-label="Create new task"
              className="btn-spring inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#141413] px-3.5 text-xs font-semibold text-[#F5F4F0] whitespace-nowrap shrink-0 cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>New</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 lg:pr-28 xl:pr-24 pt-7 pb-16 sm:pt-10 lg:pt-14">
          {/* ==============================================================
              OPEN EDITORIAL MASTHEAD + ASYMMETRIC RADIAL PRODUCTIVITY LEDGER
             ============================================================== */}
          <section
            aria-label="Workspace overview"
            className="animate-masthead-enter grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 pb-8 lg:pb-10"
          >
            {/* Left 7 cols — Expressive Typographic Introduction (No Stock Card!) */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.1em] text-[#7D7A71] dark:text-[#787770]">
                  <span>{editorialDate.weekday}</span>
                  <span aria-hidden="true" className="text-[#C8C5BC] dark:text-[#33332F]">
                    /
                  </span>
                  <span>{editorialDate.monthDay}</span>
                  <span aria-hidden="true" className="text-[#C8C5BC] dark:text-[#33332F]">
                    /
                  </span>
                  <span className="tabular-nums">{editorialDate.year}</span>
                </div>

                <h1 className="mt-4 sm:mt-5 font-editorial text-[46px] sm:text-[62px] lg:text-[72px] font-normal tracking-[-0.025em] leading-[0.95] text-[#141413] dark:text-[#F2F1EC] [text-wrap:balance]">
                  {getGreeting()},{' '}
                  <span className="italic text-[#4A4841] dark:text-[#CECDC6]">{firstName}.</span>
                </h1>

                <p className="mt-4 sm:mt-5 max-w-md text-[15px] leading-relaxed text-[#5E5B53] dark:text-[#989790]">
                  {viewSubtitle}
                </p>
              </div>

              <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTaskModalState({ open: true, mode: 'create', task: null })}
                  className="btn-spring group inline-flex h-11 items-center gap-2.5 rounded-full bg-[#141413] pl-4.5 pr-3.5 text-sm font-semibold text-[#F5F4F0] hover:bg-[#2A2A27] hover:shadow-md whitespace-nowrap shrink-0 cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808] dark:hover:bg-[#E1E0D9]"
                >
                  <Plus
                    className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:rotate-90"
                    aria-hidden="true"
                  />
                  <span>New task</span>
                  <kbd className="hidden sm:inline-flex items-center justify-center h-5 min-w-[20px] rounded bg-white/15 px-1.5 font-mono text-[10px] font-medium text-[#F5F4F0]/90 dark:bg-black/12 dark:text-[#080808]/80">
                    N
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => void loadData({ silent: true })}
                  disabled={isRefreshing}
                  aria-label="Sync tasks"
                  title="Sync tasks"
                  className="btn-spring inline-flex h-11 items-center gap-2 rounded-full border border-[#DFDDD5] bg-transparent px-4 text-xs font-medium text-[#5E5B53] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-[#262624] dark:text-[#989790] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Right 5 cols — Unified Asymmetric Radial Progress & Status Ledger */}
            <div className="lg:col-span-5 lg:border-l border-t lg:border-t-0 border-[#DFDDD5] dark:border-[#1E1E1C] pt-7 lg:pt-1 lg:pl-10 flex flex-col justify-between gap-6">
              {/* Top: Radial Completion Ring + Monumental Total */}
              <button
                type="button"
                onClick={() => setNavView('all')}
                className={`group flex items-center justify-between gap-5 text-left rounded-2xl p-2 -m-2 transition-all duration-200 hover:bg-white/60 hover:-translate-y-0.5 hover:shadow-xs dark:hover:bg-[#121210] cursor-pointer ${
                  navView === 'all' ? 'opacity-100' : 'opacity-85 hover:opacity-100'
                }`}
                aria-label="Show all tasks"
              >
                <div className="flex items-center gap-5">
                  <div
                    className="relative shrink-0 flex items-center justify-center"
                    style={{ width: RADIAL_SIZE, height: RADIAL_SIZE }}
                  >
                    <svg
                      width={RADIAL_SIZE}
                      height={RADIAL_SIZE}
                      viewBox={`0 0 ${RADIAL_SIZE} ${RADIAL_SIZE}`}
                      className="-rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx={RADIAL_SIZE / 2}
                        cy={RADIAL_SIZE / 2}
                        r={RADIAL_RADIUS}
                        fill="none"
                        strokeWidth={RADIAL_STROKE}
                        className="stroke-[#E3E1D8] dark:stroke-[#1E1E1C]"
                      />
                      <circle
                        cx={RADIAL_SIZE / 2}
                        cy={RADIAL_SIZE / 2}
                        r={RADIAL_RADIUS}
                        fill="none"
                        strokeWidth={RADIAL_STROKE}
                        strokeLinecap="round"
                        strokeDasharray={RADIAL_CIRCUMFERENCE}
                        strokeDashoffset={isLoading ? RADIAL_CIRCUMFERENCE : radialOffset}
                        className="stroke-[#141413] dark:stroke-[#F2F1EC] transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    </svg>
                    <span className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-lg font-medium tabular-nums leading-none text-[#141413] dark:text-[#F2F1EC]">
                        {isLoading ? '—' : `${completionPct}%`}
                      </span>
                      <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#8B887F] dark:text-[#706F68]">
                        done
                      </span>
                    </span>
                  </div>

                  <div>
                    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#7D7A71] dark:text-[#787770]">
                      Total tasks
                    </p>
                    <p className="mt-1 font-display text-[48px] sm:text-[54px] font-bold tabular-nums leading-none tracking-[-0.04em] text-[#141413] dark:text-[#F2F1EC]">
                      {isLoading ? '—' : <AnimatedNumber value={stats.total} />}
                    </p>
                  </div>
                </div>
              </button>

              {/* Bottom: Interactive Hairline Status Breakdown Ledger */}
              <div className="divide-y divide-[#DFDDD5] dark:divide-[#1E1E1C] border-t border-b border-[#DFDDD5] dark:border-[#1E1E1C]">
                {ledgerStats.map((item) => {
                  const isActive = navView === item.id;
                  const sharePct =
                    stats.total > 0 ? Math.round((item.value / stats.total) * 100) : 0;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNavView(isActive ? 'all' : item.id)}
                      className={`group relative w-full flex items-center justify-between gap-4 py-3 text-left transition-all duration-200 cursor-pointer overflow-hidden ${
                        isActive
                          ? 'px-3 bg-[#E9E7DF]/90 shadow-xs dark:bg-[#161614]'
                          : 'hover:px-2 hover:bg-white/45 dark:hover:bg-[#121210]/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-[13px] font-medium text-[#4A4841] dark:text-[#B9B8B0] group-hover:text-[#141413] dark:group-hover:text-[#F2F1EC]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${item.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </span>

                      <div className="flex items-center gap-3.5 shrink-0">
                        <div className="w-16 sm:w-20 h-[2px] bg-[#E3E1D8] dark:bg-[#22221F] overflow-hidden rounded-full">
                          <div
                            className={`h-full origin-left transition-transform duration-500 ease-out ${item.barClass}`}
                            style={{ transform: `scaleX(${sharePct / 100})` }}
                          />
                        </div>
                        <span
                          className={`w-7 text-right font-mono text-sm font-medium tabular-nums ${item.valueClass}`}
                        >
                          {isLoading ? '—' : <AnimatedNumber value={item.value} />}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ==============================================================
              TASK EXPLORATION STAGE (Visual Center of the Application)
             ============================================================== */}
          <section
            aria-label="Tasks"
            className="border-t border-[#141413]/15 dark:border-[#F2F1EC]/15"
          >
            {/* Status Underline Rail + Command Strip */}
            <div className="flex flex-col gap-4 border-b border-[#DFDDD5] dark:border-[#1E1E1C] pt-4 pb-3.5">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                {/* Sliding Underline Status Navigation */}
                <div
                  ref={tabsContainerRef}
                  role="tablist"
                  aria-label="Filter tasks by status"
                  className="no-scrollbar relative flex items-center gap-5 sm:gap-7 overflow-x-auto pb-2 -mb-2 border-b border-transparent"
                >
                  {navItems.map((tab) => {
                    const active = navView === tab.id;
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabButtonRefs.current[tab.id] = el;
                        }}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => selectNav(tab.id)}
                        className={`relative pb-2.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'text-[#141413] font-semibold dark:text-[#F2F1EC]'
                            : 'text-[#78756C] hover:text-[#141413] dark:text-[#7E7D76] dark:hover:text-[#F2F1EC]'
                        }`}
                      >
                        <span>{tab.shortLabel}</span>
                        {tab.count !== undefined && (
                          <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-65">
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Animated sliding hairline underline */}
                  {tabIndicator.ready && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 h-[2px] bg-[#141413] dark:bg-[#F2F1EC] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{
                        left: `${tabIndicator.left}px`,
                        width: `${tabIndicator.width}px`,
                      }}
                    />
                  )}
                </div>

                {/* Inline Search + Priority + Sort + View Mode */}
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <div className="relative flex-1 min-w-[180px] sm:flex-none sm:w-52 sm:focus-within:w-64 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    <Search
                      className="h-3.5 w-3.5 text-[#8B887F] dark:text-[#6E6D66] absolute left-0 top-1/2 -translate-y-1/2 pointer-events-none transition-colors"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search tasks..."
                      aria-label="Search tasks"
                      className="w-full h-9 bg-transparent border-b border-[#D6D3C9] pl-6 pr-6 text-sm text-[#141413] placeholder:text-[#96938A] focus:border-[#141413] focus:outline-none transition-colors dark:border-[#2C2C29] dark:text-[#F2F1EC] dark:placeholder:text-[#64635C] dark:focus:border-[#F2F1EC]"
                    />
                    {!searchInput && (
                      <kbd className="hidden sm:inline-flex pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 items-center justify-center font-mono text-[10px] text-[#96938A] dark:text-[#66655F]">
                        /
                      </kbd>
                    )}
                  </div>

                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'all')}
                    aria-label="Filter by priority"
                    className="h-9 bg-transparent border-b border-[#D6D3C9] px-1 pr-2 text-xs font-medium text-[#4A4841] focus:border-[#141413] focus:outline-none cursor-pointer transition-colors dark:border-[#2C2C29] dark:text-[#C5C4BC] dark:focus:border-[#F2F1EC]"
                  >
                    <option value="all" className="bg-white dark:bg-[#141414]">
                      All priorities
                    </option>
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p} className="bg-white dark:bg-[#141414]">
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as TaskSort)}
                    aria-label="Sort tasks"
                    className="h-9 bg-transparent border-b border-[#D6D3C9] px-1 pr-2 text-xs font-medium text-[#4A4841] focus:border-[#141413] focus:outline-none cursor-pointer transition-colors dark:border-[#2C2C29] dark:text-[#C5C4BC] dark:focus:border-[#F2F1EC]"
                  >
                    <option value="newest" className="bg-white dark:bg-[#141414]">
                      Newest
                    </option>
                    <option value="due_asc" className="bg-white dark:bg-[#141414]">
                      Due soonest
                    </option>
                    <option value="priority_desc" className="bg-white dark:bg-[#141414]">
                      Priority
                    </option>
                    <option value="updated_desc" className="bg-white dark:bg-[#141414]">
                      Updated
                    </option>
                  </select>

                  {/* Layout Switch: Index Ledger vs Cards */}
                  <div
                    role="group"
                    aria-label="Task layout"
                    className="inline-flex items-center rounded-full border border-[#DFDDD5] p-0.5 dark:border-[#282825]"
                  >
                    <button
                      type="button"
                      onClick={() => setTaskLayout('index')}
                      aria-pressed={taskLayout === 'index'}
                      aria-label="Index view"
                      title="Index view"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                        taskLayout === 'index'
                          ? 'bg-[#141413] text-[#F5F4F0] dark:bg-[#F2F1EC] dark:text-[#080808]'
                          : 'text-[#8B887F] hover:text-[#141413] dark:text-[#787770] dark:hover:text-[#F2F1EC]'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTaskLayout('cards')}
                      aria-pressed={taskLayout === 'cards'}
                      aria-label="Card view"
                      title="Card view"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                        taskLayout === 'cards'
                          ? 'bg-[#141413] text-[#F5F4F0] dark:bg-[#F2F1EC] dark:text-[#080808]'
                          : 'text-[#8B887F] hover:text-[#141413] dark:text-[#787770] dark:hover:text-[#F2F1EC]'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="btn-spring text-xs font-medium text-[#75726A] hover:text-[#141413] dark:text-[#989790] dark:hover:text-[#F2F1EC] underline underline-offset-4 whitespace-nowrap cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                </div>
              </div>

              {/* Active Filter Indicator Chips */}
              {hasActiveFilters && (
                <div
                  aria-label="Active filters"
                  className="flex flex-wrap items-center gap-2 pt-1"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#8B887F] dark:text-[#6E6D66] mr-1">
                    Active
                  </span>
                  {navView !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setNavView('all')}
                      className="animate-chip-in inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD5] bg-[#FFFFFF]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#141413] hover:border-[#141413] transition-colors cursor-pointer dark:border-[#2B2B28] dark:bg-[#141412] dark:text-[#E8E7E0] dark:hover:border-[#F2F1EC]"
                    >
                      <span>View: {navItems.find((n) => n.id === navView)?.label}</span>
                      <X className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  )}
                  {priorityFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setPriorityFilter('all')}
                      className="animate-chip-in inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD5] bg-[#FFFFFF]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#141413] hover:border-[#141413] transition-colors cursor-pointer dark:border-[#2B2B28] dark:bg-[#141412] dark:text-[#E8E7E0] dark:hover:border-[#F2F1EC]"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT_CLASS[priorityFilter]}`}
                        aria-hidden="true"
                      />
                      <span>{PRIORITY_LABELS[priorityFilter]} priority</span>
                      <X className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  )}
                  {debouncedSearch.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setDebouncedSearch('');
                      }}
                      className="animate-chip-in inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD5] bg-[#FFFFFF]/80 px-2.5 py-0.5 text-[11px] font-medium text-[#141413] hover:border-[#141413] transition-colors cursor-pointer dark:border-[#2B2B28] dark:bg-[#141412] dark:text-[#E8E7E0] dark:hover:border-[#F2F1EC]"
                    >
                      <span>&ldquo;{debouncedSearch}&rdquo;</span>
                      <X className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Error State */}
            {loadError && (
              <div
                role="alert"
                className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#B42318]/25 bg-[#FEF2F2] px-5 py-4 text-sm text-[#991B1B] dark:border-[#E55A52]/35 dark:bg-[#1C1010] dark:text-[#FCA5A5]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{loadError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="inline-flex h-8.5 items-center justify-center rounded-full border border-[#B42318]/30 bg-white px-4 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] whitespace-nowrap self-start sm:self-auto cursor-pointer dark:border-[#E55A52]/40 dark:bg-[#141414] dark:text-[#FCA5A5] dark:hover:bg-[#2A1515]"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Shimmer Loading State */}
            {isLoading && (
              <div
                className="divide-y divide-[#DFDDD5] dark:divide-[#1E1E1C]"
                aria-label="Loading tasks"
              >
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center gap-4 py-5">
                    <div className="hidden md:block h-3 w-5 rounded skeleton-bar shrink-0" />
                    <div className="h-5 w-5 rounded-full skeleton-bar shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="h-4 w-2/5 rounded skeleton-bar" />
                      <div className="h-3 w-3/5 rounded skeleton-bar opacity-70" />
                    </div>
                    <div className="hidden sm:block h-7 w-24 rounded-full skeleton-bar shrink-0" />
                    <div className="hidden sm:block h-3 w-16 rounded skeleton-bar shrink-0" />
                    <div className="h-8 w-8 rounded-full skeleton-bar shrink-0" />
                  </div>
                ))}
              </div>
            )}

            {/* View-keyed transition wrapper for smooth switching across sections & layouts */}
            <div key={`${navView}-${taskLayout}`} className="animate-view-enter">
            {/* Editorial Empty State — Tailored per selected filter */}
            {!isLoading && !loadError && tasks.length === 0 && (
              <div className="py-20 sm:py-24 px-4 text-center">
                <EmptyDeskArtwork
                  mode={
                    debouncedSearch.length > 0 || priorityFilter !== 'all'
                      ? 'filtered'
                      : navView
                  }
                />
                <p className="font-editorial text-3xl sm:text-4xl text-[#141413] dark:text-[#F2F1EC]">
                  {debouncedSearch.length > 0 || priorityFilter !== 'all' ? (
                    <>
                      Nothing matches <span className="italic">these filters.</span>
                    </>
                  ) : navView === 'pending' ? (
                    <>
                      Nothing waiting in <span className="italic">pending.</span>
                    </>
                  ) : navView === 'in_progress' ? (
                    <>
                      No active work <span className="italic">in progress.</span>
                    </>
                  ) : navView === 'completed' ? (
                    <>
                      No finished tasks <span className="italic">yet.</span>
                    </>
                  ) : navView === 'due_soon' ? (
                    <>
                      No urgent deadlines <span className="italic">ahead.</span>
                    </>
                  ) : (
                    <>
                      A completely <span className="italic">quiet desk.</span>
                    </>
                  )}
                </p>
                <p className="mt-2.5 text-sm text-[#6E6B63] dark:text-[#8E8D86] max-w-sm mx-auto leading-relaxed">
                  {debouncedSearch.length > 0 || priorityFilter !== 'all'
                    ? 'Clear your search or priority filter to bring every task back into view.'
                    : navView === 'pending'
                      ? 'Every queued item has been started or completed. Add a new task whenever inspiration strikes.'
                      : navView === 'in_progress'
                        ? 'Switch any pending task to In Progress to keep your current focus front and center.'
                        : navView === 'completed'
                          ? 'Check off your first task to see your completed archive grow here.'
                          : navView === 'due_soon'
                            ? 'Everything on your horizon is comfortably clear for now.'
                            : 'Capture a priority, sketch a deadline, and turn momentum into finished work.'}
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="btn-spring inline-flex h-10 items-center justify-center rounded-full border border-[#DFDDD5] px-5 text-sm font-medium text-[#4A4841] hover:border-[#141413] hover:text-[#141413] cursor-pointer dark:border-[#2C2C29] dark:text-[#C5C4BC] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
                    >
                      Clear filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTaskModalState({ open: true, mode: 'create', task: null })}
                    className="btn-spring group inline-flex h-10.5 items-center justify-center gap-2 rounded-full bg-[#141413] px-5.5 text-sm font-semibold text-[#F5F4F0] hover:bg-[#2A2A27] hover:shadow-md cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808] dark:hover:bg-[#E1E0D9]"
                  >
                    <Plus
                      className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90"
                      aria-hidden="true"
                    />
                    <span>{stats.total === 0 ? 'Create first task' : 'Create task'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================
                POPULATED TASKS — INDEX LEDGER VIEW (Default)
               ============================================================ */}
            {!isLoading && tasks.length > 0 && taskLayout === 'index' && (
              <ul className="divide-y divide-[#DFDDD5] dark:divide-[#1E1E1C]">
                {tasks.map((task, idx) => {
                  const isCompleted = task.status === 'completed';
                  const isUpdating = updatingTaskIds.has(task.id);
                  const isDeletingRow = deletingTaskIds.has(task.id);
                  const isExiting = exitingTaskIds.has(task.id);
                  const isPulsing = pulsingTaskIds.has(task.id);
                  const due = formatDueDate(task.dueDate);
                  const indexLabel = String(idx + 1).padStart(2, '0');
                  const dueClass = isCompleted
                    ? 'text-[#A6A397] dark:text-[#5B5A53]'
                    : due.state === 'overdue'
                      ? 'text-[#B42318] font-medium dark:text-[#F49A95]'
                      : due.state === 'today'
                        ? 'text-[#8C4E0E] font-medium dark:text-[#E5B465]'
                        : due.state === 'none'
                          ? 'text-[#A6A397] dark:text-[#5B5A53]'
                          : 'text-[#5E5B53] dark:text-[#989790]';

                  return (
                    <li
                      key={task.id}
                      onPointerMove={handlePointerMoveSheen}
                      style={{ animationDelay: `${Math.min(idx * 28, 220)}ms` }}
                      className={`pointer-surface animate-row-enter group px-1 sm:px-3 py-4 sm:py-4.5 transition-colors hover:bg-[#FFFFFF]/65 dark:hover:bg-[#111110]/85 ${
                        isExiting ? 'animate-task-exit' : ''
                      }`}
                    >
                      <div className="relative z-10 grid grid-cols-[24px_minmax(0,1fr)] md:grid-cols-[28px_24px_minmax(0,1fr)_128px_86px_118px_86px] items-start md:items-center gap-x-3.5 gap-y-3">
                        {/* Editorial index number (desktop) */}
                        <span
                          aria-hidden="true"
                          className="hidden md:block font-mono text-[11px] tabular-nums text-[#A6A397] group-hover:text-[#141413] dark:text-[#585750] dark:group-hover:text-[#C5C4BC] transition-colors"
                        >
                          {indexLabel}
                        </span>

                        {/* Completion circle with animated ripple */}
                        <button
                          type="button"
                          disabled={isUpdating || isDeletingRow || isExiting}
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
                          className={`relative mt-0.5 md:mt-0 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition-all active:scale-90 disabled:opacity-50 cursor-pointer ${
                            isCompleted
                              ? 'border-[#141413] bg-[#141413] text-[#F5F4F0] dark:border-[#F2F1EC] dark:bg-[#F2F1EC] dark:text-[#080808]'
                              : 'border-[#C6C3B9] bg-transparent text-transparent hover:border-[#141413] dark:border-[#3A3A36] dark:hover:border-[#F2F1EC]'
                          }`}
                        >
                          {isPulsing && <CompletionCelebration />}
                          <Check
                            className={`h-3 w-3 stroke-[2.8] ${isCompleted ? 'animate-check-draw' : ''}`}
                            aria-hidden="true"
                          />
                        </button>

                        {/* Task title & notes */}
                        <div className="min-w-0">
                          <button
                            type="button"
                            disabled={isDeletingRow || isExiting}
                            onClick={() =>
                              setTaskModalState({ open: true, mode: 'edit', task })
                            }
                            className={`text-left text-[15.5px] font-semibold tracking-[-0.01em] leading-snug break-words transition-colors hover:underline underline-offset-4 cursor-pointer disabled:no-underline ${
                              isCompleted
                                ? 'line-through text-[#9A978E] decoration-[#C8C5BC] dark:text-[#66655F] dark:decoration-[#403F3A]'
                                : 'text-[#141413] dark:text-[#F2F1EC]'
                            }`}
                          >
                            {task.title}
                          </button>
                          {task.description && (
                            <p
                              className={`mt-0.5 text-[13px] leading-relaxed line-clamp-2 md:line-clamp-1 break-words ${
                                isCompleted
                                  ? 'text-[#A6A397] dark:text-[#55544E]'
                                  : 'text-[#6A675F] dark:text-[#8E8D86]'
                              }`}
                            >
                              {task.description}
                            </p>
                          )}
                        </div>

                        {/* Status control + mobile inline metadata */}
                        <div className="col-start-2 md:col-start-auto flex flex-wrap items-center gap-x-3 gap-y-2">
                          <select
                            value={task.status}
                            disabled={isUpdating || isDeletingRow || isExiting}
                            onChange={(e) =>
                              void handleStatusChange(task, e.target.value as TaskStatus)
                            }
                            aria-label={`Change status for "${task.title}"`}
                            className={`h-7.5 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors disabled:opacity-50 cursor-pointer focus:outline-none ${STATUS_SELECT_CLASS[task.status]}`}
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-white text-[#141413] dark:bg-[#141414] dark:text-[#F2F1EC]">
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={isUpdating || isDeletingRow || isExiting}
                            onClick={() => void handleCyclePriority(task)}
                            title={`Priority: ${PRIORITY_LABELS[task.priority]} — click to cycle`}
                            aria-label={`Change priority for "${task.title}" (currently ${PRIORITY_LABELS[task.priority]})`}
                            className={`md:hidden inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 -ml-1 font-mono text-[10.5px] uppercase tracking-[0.06em] font-medium hover:bg-[#141413]/[0.05] dark:hover:bg-[#F2F1EC]/[0.07] active:scale-95 transition-all disabled:opacity-50 cursor-pointer ${PRIORITY_TEXT_CLASS[task.priority]} ${priorityPopIds.has(task.id) ? 'animate-priority-pop' : ''}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT_CLASS[task.priority]}`}
                              aria-hidden="true"
                            />
                            {PRIORITY_LABELS[task.priority]}
                          </button>

                          <span className={`md:hidden font-mono text-[11px] tabular-nums ${dueClass}`}>
                            {due.label}
                          </span>

                          <div className="md:hidden ml-auto inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeletingRow || isExiting}
                              onClick={() =>
                                setTaskModalState({ open: true, mode: 'edit', task })
                              }
                              aria-label={`Edit "${task.title}"`}
                              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full text-[#8B887F] hover:text-[#141413] transition-colors cursor-pointer dark:text-[#787770] dark:hover:text-[#F2F1EC]"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <HoldToDeleteButton
                              variant="row"
                              durationMs={3000}
                              disabled={isUpdating || isExiting}
                              isDeleting={isDeletingRow}
                              ariaLabel={`Hold for 3 seconds to delete "${task.title}"`}
                              onHint={handleHoldHint}
                              onConfirm={() => handleDeleteTask(task)}
                            />
                          </div>
                        </div>

                        {/* Desktop Interactive Priority Indicator */}
                        <div className="hidden md:flex items-center whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isUpdating || isDeletingRow || isExiting}
                            onClick={() => void handleCyclePriority(task)}
                            title={`Priority: ${PRIORITY_LABELS[task.priority]} — click to cycle`}
                            aria-label={`Change priority for "${task.title}" (currently ${PRIORITY_LABELS[task.priority]})`}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ml-2 hover:bg-[#141413]/[0.055] dark:hover:bg-[#F2F1EC]/[0.075] active:scale-95 transition-all disabled:opacity-50 cursor-pointer ${PRIORITY_TEXT_CLASS[task.priority]} ${priorityPopIds.has(task.id) ? 'animate-priority-pop' : ''}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full shrink-0 transition-transform group-hover:scale-110 ${PRIORITY_DOT_CLASS[task.priority]}`}
                              aria-hidden="true"
                            />
                            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.07em]">
                              {PRIORITY_LABELS[task.priority]}
                            </span>
                          </button>
                        </div>

                        {/* Desktop Due Date */}
                        <div className="hidden md:block whitespace-nowrap">
                          <span className={`font-mono text-xs tabular-nums ${dueClass}`}>
                            {due.label}
                          </span>
                        </div>

                        {/* Desktop Actions */}
                        <div className="hidden md:flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            disabled={isDeletingRow || isExiting}
                            onClick={() =>
                              setTaskModalState({ open: true, mode: 'edit', task })
                            }
                            aria-label={`Edit "${task.title}"`}
                            title="Edit task"
                            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#8B8980] hover:bg-[#EAE8E0] hover:text-[#141413] transition-colors disabled:opacity-50 cursor-pointer dark:text-[#74736C] dark:hover:bg-[#1E1E1C] dark:hover:text-[#F2F1EC]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          <HoldToDeleteButton
                            variant="row"
                            durationMs={3000}
                            disabled={isUpdating || isExiting}
                            isDeleting={isDeletingRow}
                            ariaLabel={`Hold for 3 seconds to delete "${task.title}"`}
                            onHint={handleHoldHint}
                            onConfirm={() => handleDeleteTask(task)}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* ============================================================
                POPULATED TASKS — TACTILE EDITORIAL CARDS VIEW
               ============================================================ */}
            {!isLoading && tasks.length > 0 && taskLayout === 'cards' && (
              <ul className="pt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {tasks.map((task, idx) => {
                  const isCompleted = task.status === 'completed';
                  const isUpdating = updatingTaskIds.has(task.id);
                  const isDeletingRow = deletingTaskIds.has(task.id);
                  const isExiting = exitingTaskIds.has(task.id);
                  const isPulsing = pulsingTaskIds.has(task.id);
                  const due = formatDueDate(task.dueDate);
                  const indexLabel = String(idx + 1).padStart(2, '0');
                  const dueClass = isCompleted
                    ? 'text-[#A6A397] dark:text-[#5B5A53]'
                    : due.state === 'overdue'
                      ? 'text-[#B42318] font-medium dark:text-[#F49A95]'
                      : due.state === 'today'
                        ? 'text-[#8C4E0E] font-medium dark:text-[#E5B465]'
                        : due.state === 'none'
                          ? 'text-[#A6A397] dark:text-[#5B5A53]'
                          : 'text-[#5E5B53] dark:text-[#989790]';

                  return (
                    <li
                      key={task.id}
                      onPointerMove={handlePointerMoveSheen}
                      style={{ animationDelay: `${Math.min(idx * 32, 220)}ms` }}
                      className={`pointer-surface animate-row-enter group flex flex-col justify-between min-h-[192px] border border-[#DFDDD5] bg-[#FFFFFF]/70 p-5 transition-all hover:border-[#141413]/40 hover:-translate-y-[1px] hover:bg-white dark:border-[#22221F] dark:bg-[#0E0E0D] dark:hover:border-[#F2F1EC]/35 dark:hover:bg-[#131311] ${
                        isExiting ? 'animate-task-exit' : ''
                      }`}
                    >
                      <div className="relative z-10">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            disabled={isUpdating || isDeletingRow || isExiting}
                            onClick={() => void handleCyclePriority(task)}
                            title={`Priority: ${PRIORITY_LABELS[task.priority]} — click to cycle`}
                            aria-label={`Change priority for "${task.title}" (currently ${PRIORITY_LABELS[task.priority]})`}
                            className={`inline-flex items-center gap-2 rounded-full px-2 py-0.5 -ml-2 font-mono text-[10.5px] uppercase tracking-[0.08em] font-medium hover:bg-[#141413]/[0.055] dark:hover:bg-[#F2F1EC]/[0.075] active:scale-95 transition-all disabled:opacity-50 cursor-pointer ${priorityPopIds.has(task.id) ? 'animate-priority-pop' : ''}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT_CLASS[task.priority]}`}
                              aria-hidden="true"
                            />
                            <span className={PRIORITY_TEXT_CLASS[task.priority]}>
                              {PRIORITY_LABELS[task.priority]}
                            </span>
                          </button>
                          <span className="font-mono text-[11px] tabular-nums text-[#A6A397] dark:text-[#585750]">
                            {indexLabel}
                          </span>
                        </div>

                        <div className="mt-4 flex items-start gap-3">
                          <button
                            type="button"
                            disabled={isUpdating || isDeletingRow || isExiting}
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
                            className={`relative mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition-all active:scale-90 disabled:opacity-50 cursor-pointer ${
                              isCompleted
                                ? 'border-[#141413] bg-[#141413] text-[#F5F4F0] dark:border-[#F2F1EC] dark:bg-[#F2F1EC] dark:text-[#080808]'
                                : 'border-[#C6C3B9] bg-transparent text-transparent hover:border-[#141413] dark:border-[#3A3A36] dark:hover:border-[#F2F1EC]'
                            }`}
                          >
                            {isPulsing && <CompletionCelebration />}
                            <Check
                              className={`h-3 w-3 stroke-[2.8] ${isCompleted ? 'animate-check-draw' : ''}`}
                              aria-hidden="true"
                            />
                          </button>

                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              disabled={isDeletingRow || isExiting}
                              onClick={() =>
                                setTaskModalState({ open: true, mode: 'edit', task })
                              }
                              className={`text-left text-[15.5px] font-semibold leading-snug break-words hover:underline underline-offset-4 cursor-pointer disabled:no-underline ${
                                isCompleted
                                  ? 'line-through text-[#9A978E] dark:text-[#66655F]'
                                  : 'text-[#141413] dark:text-[#F2F1EC]'
                              }`}
                            >
                              {task.title}
                            </button>
                            {task.description && (
                              <p
                                className={`mt-1.5 text-[13px] leading-relaxed line-clamp-2 break-words ${
                                  isCompleted
                                    ? 'text-[#A6A397] dark:text-[#55544E]'
                                    : 'text-[#6A675F] dark:text-[#8E8D86]'
                                }`}
                              >
                                {task.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="relative z-10 mt-5 flex items-center justify-between gap-2 border-t border-[#ECEAE2] dark:border-[#1E1E1C] pt-3.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <select
                            value={task.status}
                            disabled={isUpdating || isDeletingRow || isExiting}
                            onChange={(e) =>
                              void handleStatusChange(task, e.target.value as TaskStatus)
                            }
                            aria-label={`Change status for "${task.title}"`}
                            className={`h-7 rounded-full border px-2.5 text-[11px] font-medium transition-colors disabled:opacity-50 cursor-pointer focus:outline-none ${STATUS_SELECT_CLASS[task.status]}`}
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-white text-[#141413] dark:bg-[#141414] dark:text-[#F2F1EC]">
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                          <span className={`font-mono text-[11px] tabular-nums truncate ${dueClass}`}>
                            {due.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={isDeletingRow || isExiting}
                            onClick={() =>
                              setTaskModalState({ open: true, mode: 'edit', task })
                            }
                            aria-label={`Edit "${task.title}"`}
                            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full text-[#8B8980] hover:bg-[#EAE8E0] hover:text-[#141413] transition-colors cursor-pointer dark:text-[#74736C] dark:hover:bg-[#1E1E1C] dark:hover:text-[#F2F1EC]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          <HoldToDeleteButton
                            variant="row"
                            durationMs={3000}
                            disabled={isUpdating || isExiting}
                            isDeleting={isDeletingRow}
                            ariaLabel={`Hold for 3 seconds to delete "${task.title}"`}
                            onHint={handleHoldHint}
                            onConfirm={() => handleDeleteTask(task)}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            </div>

            {/* Quiet Editorial Colophon Footer */}
            {!isLoading && tasks.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#8B887F] dark:text-[#66655F]">
                <span>
                  SHOWING{' '}
                  <span className="tabular-nums text-[#141413] dark:text-[#E2E1DA] font-medium">
                    {tasks.length}
                  </span>{' '}
                  {tasks.length === 1 ? 'TASK' : 'TASKS'}
                </span>
                <span>HOLD ANY DELETE RING FOR 3.0S TO REMOVE</span>
              </div>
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
          avatarId={avatarId}
          onAvatarChange={handleAvatarChange}
          onSaveName={handleSaveProfileName}
          onLogout={onLogout}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </div>
  );
}
