/* ==========================================================================
   StudyTrack — Application Logic (Vanilla JS)
   Manages tasks, Pomodoro study sessions, SVG charts, themes, and localStorage.
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- Constants & Storage Keys ---------- */
  const STORAGE_KEYS = {
    tasks: 'studytrack_tasks_v1',
    sessions: 'studytrack_sessions_v1',
    theme: 'studytrack_theme',
    initialized: 'studytrack_initialized_v1',
    sound: 'studytrack_timer_sound_v1',
    timerPrefs: 'studytrack_timer_prefs_v1',
    bannerDismissed: 'studytrack_sample_banner_dismissed_v1'
  };

  const CORE_SUBJECTS = [
    'Engineering Mathematics',
    'Python Programming',
    'Data Science Fundamentals',
    'Digital Electronics',
    'Communication Skills'
  ];

  const DEFAULT_TIMER_PREFS = {
    focusMinutes: 25,
    breakMinutes: 5
  };

  const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };
  const RING_CIRCUMFERENCE = 2 * Math.PI * 96; // r = 96 -> ~603.186

  /* ---------- Safe Storage Helpers ---------- */
  let storageAvailable = checkStorageAvailability();

  function checkStorageAvailability() {
    try {
      const probe = '__studytrack_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  }

  function safeGetItem(key) {
    if (!storageAvailable) return null;
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      storageAvailable = false;
      return null;
    }
  }

  function safeSetItem(key, value) {
    if (!storageAvailable) return false;
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      storageAvailable = false;
      showStorageWarning();
      return false;
    }
  }

  function readJSON(key, fallback) {
    const raw = safeGetItem(key);
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed !== 'undefined' ? parsed : fallback;
    } catch (err) {
      return fallback;
    }
  }

  /* ---------- Date & Formatting Utilities ---------- */
  function toLocalDateInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function addDaysToToday(offsetDays) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    return toLocalDateInput(d);
  }

  function parseDateLocal(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }

  function formatDueDate(dateStr, isCompleted) {
    const due = parseDateLocal(dateStr);
    if (!due) return { label: 'No date', state: '' };

    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);

    if (!isCompleted && diffDays < 0) {
      const overdueDays = Math.abs(diffDays);
      return {
        label: overdueDays === 1 ? 'Overdue 1d' : 'Overdue ' + overdueDays + 'd',
        state: 'is-overdue'
      };
    }
    if (diffDays === 0) return { label: 'Today', state: isCompleted ? '' : 'is-today' };
    if (diffDays === 1) return { label: 'Tomorrow', state: '' };

    return {
      label: due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      state: ''
    };
  }

  function formatClock(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function formatRelativeTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning, Student';
    if (hour < 17) return 'Good afternoon, Student';
    return 'Good evening, Student';
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return prefix + '_' + window.crypto.randomUUID().slice(0, 8);
    }
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  /* ---------- Sample Data Generator ---------- */
  function createSampleTasks() {
    const now = Date.now();
    return [
      {
        id: 'sample_math_1',
        title: 'Solve Eigenvalues & Eigenvectors Problem Set',
        subject: 'Engineering Mathematics',
        dueDate: addDaysToToday(1),
        priority: 'high',
        notes: 'Unit 3 worksheet questions 1–10 for linear algebra quiz.',
        completed: false,
        isSample: true,
        createdAt: now - 500000
      },
      {
        id: 'sample_ds_1',
        title: 'Exploratory Data Analysis on Student Marks CSV',
        subject: 'Data Science Fundamentals',
        dueDate: addDaysToToday(2),
        priority: 'high',
        notes: 'Plot distributions and check missing values using Pandas.',
        completed: false,
        isSample: true,
        createdAt: now - 400000
      },
      {
        id: 'sample_py_1',
        title: 'Build Matrix Multiplication Utility in Python',
        subject: 'Python Programming',
        dueDate: addDaysToToday(-1),
        priority: 'high',
        notes: 'Compare nested list loops with NumPy dot product.',
        completed: true,
        isSample: true,
        createdAt: now - 700000
      },
      {
        id: 'sample_de_1',
        title: 'Simplify 4-Variable K-Map Logic Expressions',
        subject: 'Digital Electronics',
        dueDate: addDaysToToday(0),
        priority: 'medium',
        notes: 'Lab 4 preparation: SOP and POS minimization.',
        completed: false,
        isSample: true,
        createdAt: now - 300000
      },
      {
        id: 'sample_comm_1',
        title: 'Draft Technical Seminar Abstract & Slide Outline',
        subject: 'Communication Skills',
        dueDate: addDaysToToday(4),
        priority: 'low',
        notes: 'Topic: Ethics and fairness in predictive AI models.',
        completed: false,
        isSample: true,
        createdAt: now - 200000
      },
      {
        id: 'sample_py_2',
        title: 'Complete File Handling & Exception Lab Sheet',
        subject: 'Python Programming',
        dueDate: addDaysToToday(3),
        priority: 'medium',
        notes: 'Implement CSV reader with try/except error handling.',
        completed: false,
        isSample: true,
        createdAt: now - 150000
      },
      {
        id: 'sample_de_2',
        title: 'Verify Half-Adder & Full-Adder Truth Tables',
        subject: 'Digital Electronics',
        dueDate: addDaysToToday(-2),
        priority: 'medium',
        notes: 'Completed breadboard simulation and lab notes.',
        completed: true,
        isSample: true,
        createdAt: now - 800000
      },
      {
        id: 'sample_math_2',
        title: 'Review Partial Derivatives & Chain Rule Notes',
        subject: 'Engineering Mathematics',
        dueDate: addDaysToToday(-1),
        priority: 'low',
        notes: 'Foundation for gradient descent optimization.',
        completed: true,
        isSample: true,
        createdAt: now - 600000
      }
    ];
  }

  /* ---------- Application State ---------- */
  const state = {
    activeView: 'dashboard',
    tasks: [],
    sessions: [],
    filters: {
      search: '',
      status: 'all',
      subject: 'all',
      sort: 'due-asc'
    },
    soundEnabled: true,
    timerPrefs: {
      focusMinutes: DEFAULT_TIMER_PREFS.focusMinutes,
      breakMinutes: DEFAULT_TIMER_PREFS.breakMinutes
    },
    timer: {
      mode: 'focus',
      status: 'idle', // idle | running | paused | completed
      remainingMs: DEFAULT_TIMER_PREFS.focusMinutes * 60 * 1000,
      endTimestamp: null,
      intervalId: null
    },
    confirmCallback: null,
    lastFocusedElement: null
  };

  /* ---------- DOM References ---------- */
  const dom = {
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
    navItems: document.querySelectorAll('.nav-item[data-view]'),
    navPendingBadge: document.getElementById('nav-pending-badge'),
    navTimerDot: document.getElementById('nav-timer-dot'),
    sidebarSessionsCount: document.getElementById('sidebar-sessions-count'),
    sidebarFocusMins: document.getElementById('sidebar-focus-mins'),
    themeToggleDesktop: document.getElementById('theme-toggle-desktop'),
    themeToggleMobile: document.getElementById('theme-toggle-mobile'),
    pageTitle: document.getElementById('page-title'),
    pageSubtitle: document.getElementById('page-subtitle'),
    headerFocusBtn: document.getElementById('header-focus-btn'),
    headerAddTaskBtn: document.getElementById('header-add-task-btn'),
    mobileAddBtn: document.getElementById('mobile-add-btn'),
    storageWarning: document.getElementById('storage-warning'),
    sampleBanner: document.getElementById('sample-data-banner'),
    bannerRemoveSampleBtn: document.getElementById('banner-remove-sample-btn'),
    views: {
      dashboard: document.getElementById('view-dashboard'),
      tasks: document.getElementById('view-tasks'),
      timer: document.getElementById('view-timer'),
      analytics: document.getElementById('view-analytics')
    },
    // Dashboard
    statTotal: document.getElementById('stat-total'),
    statCompleted: document.getElementById('stat-completed'),
    statPending: document.getElementById('stat-pending'),
    statOverdueHint: document.getElementById('stat-overdue-hint'),
    statRate: document.getElementById('stat-rate'),
    statRateBar: document.getElementById('stat-rate-bar'),
    overallProgressCaption: document.getElementById('overall-progress-caption'),
    overallProgressBar: document.getElementById('overall-progressbar'),
    overallProgressFill: document.getElementById('overall-progress-fill'),
    dashboardSessionsTotal: document.getElementById('dashboard-sessions-total'),
    dashboardUpcomingList: document.getElementById('dashboard-upcoming-list'),
    dashboardSubjectProgress: document.getElementById('dashboard-subject-progress'),
    dashboardChartDonut: document.getElementById('dashboard-chart-donut'),
    dashboardChartSubjects: document.getElementById('dashboard-chart-subjects'),
    // Tasks
    taskSearch: document.getElementById('task-search'),
    filterStatus: document.getElementById('filter-status'),
    filterSubject: document.getElementById('filter-subject'),
    sortTasks: document.getElementById('sort-tasks'),
    tasksCountLabel: document.getElementById('tasks-count-label'),
    tasksResetFiltersBtn: document.getElementById('tasks-reset-filters-btn'),
    tasksRemoveSampleBtn: document.getElementById('tasks-remove-sample-btn'),
    tasksRestoreSampleBtn: document.getElementById('tasks-restore-sample-btn'),
    taskList: document.getElementById('task-list'),
    // Timer
    timerSoundBtn: document.getElementById('timer-sound-btn'),
    timerSoundLabel: document.getElementById('timer-sound-label'),
    timerModeTabs: document.querySelectorAll('.mode-tab[data-timer-mode]'),
    timerTabFocus: document.getElementById('timer-tab-focus'),
    timerTabBreak: document.getElementById('timer-tab-break'),
    timerPresetBtns: document.querySelectorAll('[data-timer-preset]'),
    timerCustomToggle: document.getElementById('timer-custom-toggle'),
    timerCustomPanel: document.getElementById('timer-custom-panel'),
    customFocusInput: document.getElementById('custom-focus-mins'),
    customBreakInput: document.getElementById('custom-break-mins'),
    timerCustomError: document.getElementById('timer-custom-error'),
    timerRingProgress: document.getElementById('timer-ring-progress'),
    timerStatusBadge: document.getElementById('timer-status-badge'),
    timerDisplay: document.getElementById('timer-display'),
    timerModeCaption: document.getElementById('timer-mode-caption'),
    timerTaskSelect: document.getElementById('timer-task-select'),
    timerStartBtn: document.getElementById('timer-start-btn'),
    timerStartLabel: document.getElementById('timer-start-label'),
    timerPauseBtn: document.getElementById('timer-pause-btn'),
    timerResetBtn: document.getElementById('timer-reset-btn'),
    timerLiveAnnounce: document.getElementById('timer-live-announce'),
    timerSessionsToday: document.getElementById('timer-sessions-today'),
    timerSessionsTotal: document.getElementById('timer-sessions-total'),
    timerTotalMinutes: document.getElementById('timer-total-minutes'),
    clearSessionsBtn: document.getElementById('clear-sessions-btn'),
    sessionHistoryList: document.getElementById('session-history-list'),
    // Analytics
    analyticsChartDonut: document.getElementById('analytics-chart-donut'),
    analyticsChartSubjects: document.getElementById('analytics-chart-subjects'),
    analyticsSubjectBars: document.getElementById('analytics-subject-bars'),
    analyticsChartSessions: document.getElementById('analytics-chart-sessions'),
    // Task Modal
    taskModal: document.getElementById('task-modal'),
    taskModalTitle: document.getElementById('task-modal-title'),
    taskModalClose: document.getElementById('task-modal-close'),
    taskModalCancel: document.getElementById('task-modal-cancel'),
    taskForm: document.getElementById('task-form'),
    taskIdInput: document.getElementById('task-id-input'),
    taskTitleInput: document.getElementById('task-title-input'),
    taskSubjectInput: document.getElementById('task-subject-input'),
    customSubjectGroup: document.getElementById('custom-subject-group'),
    taskCustomSubjectInput: document.getElementById('task-custom-subject-input'),
    taskDueInput: document.getElementById('task-due-input'),
    taskPriorityInput: document.getElementById('task-priority-input'),
    taskNotesInput: document.getElementById('task-notes-input'),
    taskTitleError: document.getElementById('task-title-error'),
    taskDueError: document.getElementById('task-due-error'),
    taskSubjectError: document.getElementById('task-subject-error'),
    // Confirm Modal
    confirmModal: document.getElementById('confirm-modal'),
    confirmModalTitle: document.getElementById('confirm-modal-title'),
    confirmModalMessage: document.getElementById('confirm-modal-message'),
    confirmModalClose: document.getElementById('confirm-modal-close'),
    confirmModalCancel: document.getElementById('confirm-modal-cancel'),
    confirmModalOk: document.getElementById('confirm-modal-ok'),
    // Toast
    toastContainer: document.getElementById('toast-container')
  };

  /* ---------- Initialization ---------- */
  function init() {
    if (!storageAvailable) {
      showStorageWarning();
    }

    loadInitialData();
    initThemeUI();
    initSoundUI();
    bindEvents();
    renderTimerUI();
    renderAll();

    // Support direct URL hash navigation (e.g., #tasks or #timer)
    const hashView = window.location.hash.replace('#', '');
    if (dom.views[hashView]) {
      switchView(hashView, false);
    } else {
      switchView('dashboard', false);
    }
  }

  function loadInitialData() {
    const initialized = safeGetItem(STORAGE_KEYS.initialized);
    const savedTasks = readJSON(STORAGE_KEYS.tasks, null);

    if (!initialized && !Array.isArray(savedTasks)) {
      state.tasks = createSampleTasks();
      safeSetItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks));
      safeSetItem(STORAGE_KEYS.initialized, 'true');
    } else {
      state.tasks = Array.isArray(savedTasks) ? sanitizeTasks(savedTasks) : [];
      if (!initialized) safeSetItem(STORAGE_KEYS.initialized, 'true');
    }

    const savedSessions = readJSON(STORAGE_KEYS.sessions, []);
    state.sessions = Array.isArray(savedSessions)
      ? savedSessions.filter(function (s) {
          return s && typeof s.id === 'string' && typeof s.completedAt === 'string';
        })
      : [];

    const savedSound = safeGetItem(STORAGE_KEYS.sound);
    state.soundEnabled = savedSound !== 'false';

    const savedTimerPrefs = readJSON(STORAGE_KEYS.timerPrefs, null);
    if (savedTimerPrefs && typeof savedTimerPrefs === 'object') {
      const f = Number(savedTimerPrefs.focusMinutes);
      const b = Number(savedTimerPrefs.breakMinutes);
      state.timerPrefs.focusMinutes = Number.isInteger(f) && f >= 1 && f <= 120 ? f : DEFAULT_TIMER_PREFS.focusMinutes;
      state.timerPrefs.breakMinutes = Number.isInteger(b) && b >= 1 && b <= 60 ? b : DEFAULT_TIMER_PREFS.breakMinutes;
    }
    state.timer.remainingMs = getModeDurationMs(state.timer.mode);
  }

  function sanitizeTasks(list) {
    return list
      .filter(function (item) {
        return item && typeof item.id === 'string' && typeof item.title === 'string';
      })
      .map(function (item) {
        return {
          id: item.id,
          title: item.title.trim(),
          subject: typeof item.subject === 'string' && item.subject.trim() ? item.subject.trim() : 'General Study',
          dueDate: typeof item.dueDate === 'string' ? item.dueDate : toLocalDateInput(new Date()),
          priority: PRIORITY_WEIGHT[item.priority] ? item.priority : 'medium',
          notes: typeof item.notes === 'string' ? item.notes : '',
          completed: Boolean(item.completed),
          isSample: Boolean(item.isSample),
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now()
        };
      });
  }

  function persistTasks() {
    safeSetItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks));
  }

  function persistSessions() {
    safeSetItem(STORAGE_KEYS.sessions, JSON.stringify(state.sessions));
  }

  function showStorageWarning() {
    if (dom.storageWarning) dom.storageWarning.hidden = false;
  }

  /* ---------- Event Binding ---------- */
  function bindEvents() {
    // View navigation
    dom.navItems.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.dataset.view, true);
        closeMobileSidebar();
      });
    });

    document.querySelectorAll('[data-goto-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.dataset.gotoView, true);
      });
    });

    document.querySelector('.brand[data-nav="dashboard"]').addEventListener('click', function (e) {
      e.preventDefault();
      switchView('dashboard', true);
      closeMobileSidebar();
    });

    // Mobile drawer
    dom.mobileMenuBtn.addEventListener('click', openMobileSidebar);
    dom.sidebarCloseBtn.addEventListener('click', closeMobileSidebar);
    dom.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    // Theme toggles
    dom.themeToggleDesktop.addEventListener('click', toggleTheme);
    dom.themeToggleMobile.addEventListener('click', toggleTheme);

    // Quick header actions
    dom.headerAddTaskBtn.addEventListener('click', function () { openTaskModal(null); });
    dom.mobileAddBtn.addEventListener('click', function () { openTaskModal(null); });
    dom.headerFocusBtn.addEventListener('click', function () { switchView('timer', true); });

    // Sample data actions
    dom.bannerRemoveSampleBtn.addEventListener('click', promptRemoveSampleTasks);
    dom.tasksRemoveSampleBtn.addEventListener('click', promptRemoveSampleTasks);
    dom.tasksRestoreSampleBtn.addEventListener('click', restoreSampleTasks);

    // Task filters & search
    dom.taskSearch.addEventListener('input', function (e) {
      state.filters.search = e.target.value;
      renderTaskManager();
    });
    dom.filterStatus.addEventListener('change', function (e) {
      state.filters.status = e.target.value;
      renderTaskManager();
    });
    dom.filterSubject.addEventListener('change', function (e) {
      state.filters.subject = e.target.value;
      renderTaskManager();
    });
    dom.sortTasks.addEventListener('change', function (e) {
      state.filters.sort = e.target.value;
      renderTaskManager();
    });
    dom.tasksResetFiltersBtn.addEventListener('click', resetTaskFilters);

    // Task modal
    dom.taskModalClose.addEventListener('click', closeTaskModal);
    dom.taskModalCancel.addEventListener('click', closeTaskModal);
    dom.taskModal.addEventListener('click', function (e) {
      if (e.target === dom.taskModal) closeTaskModal();
    });
    dom.taskSubjectInput.addEventListener('change', toggleCustomSubjectField);
    dom.taskForm.addEventListener('submit', handleTaskFormSubmit);

    // Confirm modal
    dom.confirmModalClose.addEventListener('click', closeConfirmModal);
    dom.confirmModalCancel.addEventListener('click', closeConfirmModal);
    dom.confirmModal.addEventListener('click', function (e) {
      if (e.target === dom.confirmModal) closeConfirmModal();
    });
    dom.confirmModalOk.addEventListener('click', function () {
      const cb = state.confirmCallback;
      closeConfirmModal();
      if (typeof cb === 'function') cb();
    });

    // Pomodoro timer controls
    dom.timerModeTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        setTimerMode(tab.dataset.timerMode);
      });
    });
    dom.timerPresetBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parts = btn.dataset.timerPreset.split('-').map(Number);
        applyTimerDurations(parts[0], parts[1], false);
      });
    });
    dom.timerCustomToggle.addEventListener('click', toggleCustomTimerPanel);
    dom.timerCustomPanel.addEventListener('submit', handleCustomTimerSubmit);
    dom.timerStartBtn.addEventListener('click', startTimer);
    dom.timerPauseBtn.addEventListener('click', pauseTimer);
    dom.timerResetBtn.addEventListener('click', resetTimer);
    dom.timerSoundBtn.addEventListener('click', toggleTimerSound);
    dom.clearSessionsBtn.addEventListener('click', promptClearSessions);

    // Tab visibility accuracy for Pomodoro timer
    document.addEventListener('visibilitychange', syncTimerOnVisibility);
    window.addEventListener('focus', syncTimerOnVisibility);

    // Global keyboard support (Escape & Modal focus trapping)
    document.addEventListener('keydown', handleGlobalKeydown);
  }

  function handleGlobalKeydown(e) {
    if (e.key === 'Escape') {
      if (!dom.confirmModal.hidden) {
        closeConfirmModal();
        return;
      }
      if (!dom.taskModal.hidden) {
        closeTaskModal();
        return;
      }
      if (dom.sidebar.classList.contains('is-open')) {
        closeMobileSidebar();
      }
      return;
    }

    if (e.key === 'Tab') {
      const openModal = !dom.confirmModal.hidden
        ? dom.confirmModal
        : !dom.taskModal.hidden
        ? dom.taskModal
        : null;
      if (openModal) {
        trapModalFocus(e, openModal);
      }
    }
  }

  function trapModalFocus(e, modalEl) {
    const focusables = modalEl.querySelectorAll(
      'button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---------- Navigation & Responsive Sidebar ---------- */
  function switchView(viewName, updateHash) {
    if (!dom.views[viewName]) return;
    state.activeView = viewName;

    Object.keys(dom.views).forEach(function (key) {
      const section = dom.views[key];
      const active = key === viewName;
      section.hidden = !active;
      section.classList.toggle('is-active', active);
    });

    dom.navItems.forEach(function (item) {
      const active = item.dataset.view === viewName;
      item.classList.toggle('is-active', active);
      if (active) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });

    updatePageHeader(viewName);

    if (updateHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', '#' + viewName);
    }
  }

  function updatePageHeader(viewName) {
    const copy = {
      dashboard: {
        title: getGreeting(),
        subtitle: 'Overview of your coursework, upcoming deadlines, and focus momentum.'
      },
      tasks: {
        title: 'Task Manager',
        subtitle: 'Organize assignments, labs, and exam revision by subject, priority, and due date.'
      },
      timer: {
        title: 'Study Timer',
        subtitle: 'Stay locked in with 25-minute Pomodoro focus blocks and 5-minute breaks.'
      },
      analytics: {
        title: 'Study Analytics',
        subtitle: 'Live visual breakdown of completed tasks, subject workload, and focus sessions.'
      }
    };
    const meta = copy[viewName] || copy.dashboard;
    dom.pageTitle.textContent = meta.title;
    dom.pageSubtitle.textContent = meta.subtitle;
    dom.headerFocusBtn.hidden = viewName === 'timer';
  }

  function openMobileSidebar() {
    dom.sidebar.classList.add('is-open');
    dom.sidebarBackdrop.hidden = false;
    dom.mobileMenuBtn.setAttribute('aria-expanded', 'true');
    dom.sidebarCloseBtn.focus();
  }

  function closeMobileSidebar() {
    dom.sidebar.classList.remove('is-open');
    dom.sidebarBackdrop.hidden = true;
    dom.mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  /* ---------- Theme Management ---------- */
  function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function toggleTheme() {
    const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    safeSetItem(STORAGE_KEYS.theme, next);
    initThemeUI();
  }

  function initThemeUI() {
    const isDark = getCurrentTheme() === 'dark';
    const sunSVG =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>' +
      '</svg>';
    const moonSVG =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>' +
      '</svg>';

    document.querySelectorAll('[data-theme-icon="true"]').forEach(function (el) {
      el.innerHTML = isDark ? sunSVG : moonSVG;
    });
    document.querySelectorAll('[data-theme-label="true"]').forEach(function (el) {
      el.textContent = isDark ? 'Light Mode' : 'Dark Mode';
    });

    [dom.themeToggleDesktop, dom.themeToggleMobile].forEach(function (btn) {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    });
  }

  /* ---------- Statistics & Derived Data ---------- */
  function computeTaskStats() {
    const total = state.tasks.length;
    const completed = state.tasks.filter(function (t) { return t.completed; }).length;
    const pending = total - completed;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

    const todayStr = toLocalDateInput(new Date());
    const overdue = state.tasks.filter(function (t) {
      return !t.completed && t.dueDate && t.dueDate < todayStr;
    }).length;

    return { total: total, completed: completed, pending: pending, rate: rate, overdue: overdue };
  }

  function computeSubjectBreakdown() {
    const map = Object.create(null);
    state.tasks.forEach(function (task) {
      const name = task.subject || 'General Study';
      if (!map[name]) {
        map[name] = { subject: name, total: 0, completed: 0, pending: 0 };
      }
      map[name].total += 1;
      if (task.completed) map[name].completed += 1;
      else map[name].pending += 1;
    });

    return Object.keys(map)
      .map(function (key) {
        const entry = map[key];
        entry.rate = entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0;
        return entry;
      })
      .sort(function (a, b) {
        return b.total - a.total || a.subject.localeCompare(b.subject);
      });
  }

  function getUniqueSubjects() {
    const set = new Set(CORE_SUBJECTS);
    state.tasks.forEach(function (t) {
      if (t.subject) set.add(t.subject);
    });
    return Array.from(set);
  }

  function getFilteredAndSortedTasks() {
    const query = state.filters.search.trim().toLowerCase();
    const status = state.filters.status;
    const subject = state.filters.subject;
    const sort = state.filters.sort;

    const filtered = state.tasks.filter(function (task) {
      if (status === 'pending' && task.completed) return false;
      if (status === 'completed' && !task.completed) return false;
      if (subject !== 'all' && task.subject !== subject) return false;
      if (query) {
        const haystack = (task.title + ' ' + task.subject + ' ' + task.notes).toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return filtered.slice().sort(function (a, b) {
      if (sort === 'due-asc') {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31') || PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      }
      if (sort === 'due-desc') {
        return (b.dueDate || '0000-01-01').localeCompare(a.dueDate || '0000-01-01');
      }
      if (sort === 'priority-desc') {
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] || (a.dueDate || '').localeCompare(b.dueDate || '');
      }
      if (sort === 'priority-asc') {
        return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] || (a.dueDate || '').localeCompare(b.dueDate || '');
      }
      return b.createdAt - a.createdAt;
    });
  }

  /* ---------- Central Render Pipeline ---------- */
  function renderAll() {
    const stats = computeTaskStats();
    const subjects = computeSubjectBreakdown();

    renderNavigationMeta(stats);
    renderSampleControls();
    renderDashboard(stats, subjects);
    renderTaskManager();
    renderTimerTaskOptions();
    renderSessionsUI();
    renderAnalytics(stats, subjects);
  }

  function renderNavigationMeta(stats) {
    dom.navPendingBadge.textContent = String(stats.pending);
    dom.navPendingBadge.hidden = stats.pending === 0;

    const todayKey = toLocalDateInput(new Date());
    const todaySessionsList = state.sessions.filter(function (s) {
      return toLocalDateInput(new Date(s.completedAt)) === todayKey;
    });
    const todayMinutes = todaySessionsList.reduce(function (sum, s) {
      return sum + (Number(s.durationMinutes) || 25);
    }, 0);

    dom.sidebarSessionsCount.textContent = String(todaySessionsList.length);
    dom.sidebarFocusMins.textContent = String(todayMinutes);
  }

  function renderSampleControls() {
    const hasSample = state.tasks.some(function (t) { return t.isSample; });
    dom.sampleBanner.hidden = !hasSample;
    dom.tasksRemoveSampleBtn.hidden = !hasSample;
    dom.tasksRestoreSampleBtn.hidden = state.tasks.length > 0;
  }

  /* ---------- Dashboard Rendering ---------- */
  function renderDashboard(stats, subjects) {
    dom.statTotal.textContent = String(stats.total);
    dom.statCompleted.textContent = String(stats.completed);
    dom.statPending.textContent = String(stats.pending);
    dom.statOverdueHint.textContent = stats.overdue > 0
      ? stats.overdue + ' overdue ' + (stats.overdue === 1 ? 'task' : 'tasks')
      : 'Tasks remaining';

    dom.statRate.textContent = stats.rate + '%';
    dom.statRateBar.style.width = stats.rate + '%';

    dom.overallProgressCaption.textContent =
      stats.completed + ' of ' + stats.total + ' ' + (stats.total === 1 ? 'task' : 'tasks') + ' completed';
    dom.overallProgressBar.setAttribute('aria-valuenow', String(stats.rate));
    dom.overallProgressFill.style.width = stats.rate + '%';
    dom.dashboardSessionsTotal.textContent = String(state.sessions.length);

    renderUpcomingTasks();
    renderSubjectProgressList(dom.dashboardSubjectProgress, subjects);
    renderDonutChart(dom.dashboardChartDonut, stats);
    renderSubjectBarChart(dom.dashboardChartSubjects, subjects);
  }

  function renderUpcomingTasks() {
    const upcoming = state.tasks
      .filter(function (t) { return !t.completed; })
      .sort(function (a, b) {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31') ||
          PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      })
      .slice(0, 5);

    if (!upcoming.length) {
      dom.dashboardUpcomingList.innerHTML = buildEmptyStateHTML(
        'All caught up!',
        state.tasks.length > 0
          ? 'Every task is completed. Enjoy your progress or add a new study goal.'
          : 'No tasks scheduled yet. Create your first study task to get started.',
        '<button type="button" class="btn btn-primary btn-sm" data-empty-add="true">Add Task</button>'
      );
      bindEmptyStateButtons(dom.dashboardUpcomingList);
      return;
    }

    dom.dashboardUpcomingList.innerHTML = upcoming
      .map(function (task) {
        const due = formatDueDate(task.dueDate, false);
        return (
          '<div class="upcoming-item">' +
            '<button type="button" class="task-check-btn" data-toggle-task="' + escapeHTML(task.id) + '" aria-label="Mark ' + escapeHTML(task.title) + ' as completed"></button>' +
            '<div class="upcoming-info">' +
              '<div class="upcoming-title">' + escapeHTML(task.title) + '</div>' +
              '<div class="upcoming-meta">' +
                '<span class="badge badge-subject">' + escapeHTML(task.subject) + '</span>' +
                '<span class="badge badge-due ' + due.state + '">' + escapeHTML(due.label) + '</span>' +
                '<span class="badge badge-priority-' + escapeHTML(task.priority) + '">' + capitalize(task.priority) + '</span>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');

    dom.dashboardUpcomingList.querySelectorAll('[data-toggle-task]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleTaskComplete(btn.dataset.toggleTask);
      });
    });
  }

  function renderSubjectProgressList(container, subjects) {
    if (!subjects.length) {
      container.innerHTML = buildEmptyStateHTML(
        'No subject progress yet',
        'Add tasks across your subjects to track completion rates here.',
        ''
      );
      return;
    }

    container.innerHTML = subjects
      .map(function (row) {
        return (
          '<div class="subject-progress-row">' +
            '<div class="subject-progress-top">' +
              '<span class="subject-progress-name">' + escapeHTML(row.subject) + '</span>' +
              '<span class="subject-progress-stats">' + row.completed + '/' + row.total + ' (' + row.rate + '%)</span>' +
            '</div>' +
            '<div class="subject-progress-track">' +
              '<div class="subject-progress-fill" style="width: ' + row.rate + '%"></div>' +
            '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  /* ---------- Task Manager Rendering & CRUD ---------- */
  function renderTaskManager() {
    populateSubjectFilterOptions();
    const visibleTasks = getFilteredAndSortedTasks();
    const hasFilters = Boolean(
      state.filters.search.trim() || state.filters.status !== 'all' || state.filters.subject !== 'all'
    );

    dom.tasksResetFiltersBtn.hidden = !hasFilters;
    dom.tasksCountLabel.textContent =
      visibleTasks.length + ' of ' + state.tasks.length + ' ' + (state.tasks.length === 1 ? 'task' : 'tasks');

    if (state.tasks.length === 0) {
      dom.taskList.innerHTML = buildEmptyStateHTML(
        'No study tasks yet',
        'Add your first assignment or load sample study tasks to explore.',
        '<button type="button" class="btn btn-primary btn-sm" data-empty-add="true">Add First Task</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-empty-sample="true">Load Sample Data</button>'
      );
      bindEmptyStateButtons(dom.taskList);
      return;
    }

    if (visibleTasks.length === 0) {
      dom.taskList.innerHTML = buildEmptyStateHTML(
        'No matching tasks',
        'Try adjusting your search query or clearing your active filters.',
        '<button type="button" class="btn btn-secondary btn-sm" data-empty-reset="true">Reset Filters</button>'
      );
      bindEmptyStateButtons(dom.taskList);
      return;
    }

    const checkSvg =
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M20 6 9 17l-5-5"/></svg>';
    const editSvg =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    const trashSvg =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

    dom.taskList.innerHTML = visibleTasks
      .map(function (task) {
        const due = formatDueDate(task.dueDate, task.completed);
        return (
          '<article class="task-card ' + (task.completed ? 'is-completed' : '') + '" role="listitem">' +
            '<div class="task-main">' +
              '<button type="button" class="task-check-btn ' + (task.completed ? 'is-checked' : '') + '" ' +
                'data-task-toggle="' + escapeHTML(task.id) + '" ' +
                'aria-pressed="' + String(task.completed) + '" ' +
                'aria-label="' + escapeHTML((task.completed ? 'Mark incomplete: ' : 'Mark completed: ') + task.title) + '">' +
                (task.completed ? checkSvg : '') +
              '</button>' +
              '<div class="task-content">' +
                '<div class="task-title-row">' +
                  '<span class="task-title">' + escapeHTML(task.title) + '</span>' +
                  (task.isSample ? '<span class="badge badge-sample">Sample</span>' : '') +
                '</div>' +
                (task.notes ? '<p class="task-notes">' + escapeHTML(task.notes) + '</p>' : '') +
                '<div class="task-badges">' +
                  '<span class="badge badge-subject">' + escapeHTML(task.subject) + '</span>' +
                  '<span class="badge badge-priority-' + escapeHTML(task.priority) + '">' + capitalize(task.priority) + ' Priority</span>' +
                  '<span class="badge badge-due ' + due.state + '">Due: ' + escapeHTML(due.label) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="task-actions">' +
              '<button type="button" class="icon-btn task-action-btn" data-task-edit="' + escapeHTML(task.id) + '" aria-label="Edit ' + escapeHTML(task.title) + '">' +
                editSvg +
              '</button>' +
              '<button type="button" class="icon-btn task-action-delete" data-task-delete="' + escapeHTML(task.id) + '" aria-label="Delete ' + escapeHTML(task.title) + '">' +
                trashSvg +
              '</button>' +
            '</div>' +
          '</article>'
        );
      })
      .join('');

    dom.taskList.querySelectorAll('[data-task-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleTaskComplete(btn.dataset.taskToggle);
      });
    });

    dom.taskList.querySelectorAll('[data-task-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const found = state.tasks.find(function (t) { return t.id === btn.dataset.taskEdit; });
        if (found) openTaskModal(found);
      });
    });

    dom.taskList.querySelectorAll('[data-task-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        promptDeleteTask(btn.dataset.taskDelete);
      });
    });
  }

  function populateSubjectFilterOptions() {
    const current = state.filters.subject;
    const subjects = getUniqueSubjects();
    const options = ['<option value="all">All Subjects</option>'].concat(
      subjects.map(function (sub) {
        return '<option value="' + escapeHTML(sub) + '">' + escapeHTML(sub) + '</option>';
      })
    );
    dom.filterSubject.innerHTML = options.join('');
    dom.filterSubject.value = subjects.includes(current) || current === 'all' ? current : 'all';
    state.filters.subject = dom.filterSubject.value;
  }

  function resetTaskFilters() {
    state.filters.search = '';
    state.filters.status = 'all';
    state.filters.subject = 'all';
    dom.taskSearch.value = '';
    dom.filterStatus.value = 'all';
    dom.filterSubject.value = 'all';
    renderTaskManager();
  }

  function toggleTaskComplete(taskId) {
    const task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;
    task.completed = !task.completed;
    persistTasks();
    renderAll();
    showToast(task.completed ? 'Task marked as completed.' : 'Task moved back to pending.', task.completed);
  }

  function promptDeleteTask(taskId) {
    const task = state.tasks.find(function (t) { return t.id === taskId; });
    if (!task) return;

    openConfirmModal(
      'Delete Task',
      'Are you sure you want to delete "' + task.title + '"? This action cannot be undone.',
      'Delete',
      function () {
        state.tasks = state.tasks.filter(function (t) { return t.id !== taskId; });
        persistTasks();
        renderAll();
        showToast('Task deleted.');
      }
    );
  }

  function promptRemoveSampleTasks() {
    const sampleCount = state.tasks.filter(function (t) { return t.isSample; }).length;
    if (!sampleCount) return;

    openConfirmModal(
      'Remove Sample Data',
      'Remove all ' + sampleCount + ' sample tasks? Any tasks you created yourself will be kept.',
      'Remove Sample Data',
      function () {
        state.tasks = state.tasks.filter(function (t) { return !t.isSample; });
        persistTasks();
        renderAll();
        showToast('Sample tasks removed.');
      }
    );
  }

  function restoreSampleTasks() {
    const existingIds = new Set(state.tasks.map(function (t) { return t.id; }));
    const samples = createSampleTasks().filter(function (t) { return !existingIds.has(t.id); });
    state.tasks = samples.concat(state.tasks);
    persistTasks();
    renderAll();
    showToast('Sample tasks loaded.', true);
  }

  /* ---------- Task Modal & Validation ---------- */
  function openTaskModal(taskToEdit) {
    state.lastFocusedElement = document.activeElement;
    clearTaskFormErrors();

    if (taskToEdit) {
      dom.taskModalTitle.textContent = 'Edit Task';
      dom.taskIdInput.value = taskToEdit.id;
      dom.taskTitleInput.value = taskToEdit.title;
      dom.taskDueInput.value = taskToEdit.dueDate;
      dom.taskPriorityInput.value = taskToEdit.priority;
      dom.taskNotesInput.value = taskToEdit.notes || '';

      if (CORE_SUBJECTS.includes(taskToEdit.subject)) {
        dom.taskSubjectInput.value = taskToEdit.subject;
        dom.customSubjectGroup.hidden = true;
        dom.taskCustomSubjectInput.value = '';
      } else {
        dom.taskSubjectInput.value = '__custom__';
        dom.customSubjectGroup.hidden = false;
        dom.taskCustomSubjectInput.value = taskToEdit.subject;
      }
    } else {
      dom.taskModalTitle.textContent = 'Add New Task';
      dom.taskForm.reset();
      dom.taskIdInput.value = '';
      dom.taskSubjectInput.value = CORE_SUBJECTS[0];
      dom.customSubjectGroup.hidden = true;
      dom.taskDueInput.value = toLocalDateInput(new Date());
      dom.taskPriorityInput.value = 'medium';
    }

    dom.taskModal.hidden = false;
    dom.taskTitleInput.focus();
  }

  function closeTaskModal() {
    dom.taskModal.hidden = true;
    clearTaskFormErrors();
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
    }
  }

  function toggleCustomSubjectField() {
    const isCustom = dom.taskSubjectInput.value === '__custom__';
    dom.customSubjectGroup.hidden = !isCustom;
    if (isCustom) {
      dom.taskCustomSubjectInput.focus();
    } else {
      dom.taskSubjectError.hidden = true;
      dom.taskCustomSubjectInput.classList.remove('is-invalid');
    }
  }

  function clearTaskFormErrors() {
    [dom.taskTitleError, dom.taskDueError, dom.taskSubjectError].forEach(function (el) {
      el.hidden = true;
      el.textContent = '';
    });
    [dom.taskTitleInput, dom.taskDueInput, dom.taskCustomSubjectInput].forEach(function (input) {
      input.classList.remove('is-invalid');
    });
  }

  function handleTaskFormSubmit(e) {
    e.preventDefault();
    clearTaskFormErrors();

    const title = dom.taskTitleInput.value.trim();
    const dueDate = dom.taskDueInput.value;
    const isCustomSubject = dom.taskSubjectInput.value === '__custom__';
    const subject = isCustomSubject
      ? dom.taskCustomSubjectInput.value.trim()
      : dom.taskSubjectInput.value;
    const priority = dom.taskPriorityInput.value;
    const notes = dom.taskNotesInput.value.trim();

    let firstInvalid = null;

    if (!title) {
      dom.taskTitleError.textContent = 'Please enter a task title.';
      dom.taskTitleError.hidden = false;
      dom.taskTitleInput.classList.add('is-invalid');
      firstInvalid = firstInvalid || dom.taskTitleInput;
    }

    if (!dueDate || !parseDateLocal(dueDate)) {
      dom.taskDueError.textContent = 'Please select a valid due date.';
      dom.taskDueError.hidden = false;
      dom.taskDueInput.classList.add('is-invalid');
      firstInvalid = firstInvalid || dom.taskDueInput;
    }

    if (isCustomSubject && !subject) {
      dom.taskSubjectError.textContent = 'Please enter a subject name.';
      dom.taskSubjectError.hidden = false;
      dom.taskCustomSubjectInput.classList.add('is-invalid');
      firstInvalid = firstInvalid || dom.taskCustomSubjectInput;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const editId = dom.taskIdInput.value;
    if (editId) {
      const target = state.tasks.find(function (t) { return t.id === editId; });
      if (target) {
        target.title = title;
        target.subject = subject;
        target.dueDate = dueDate;
        target.priority = priority;
        target.notes = notes;
      }
      persistTasks();
      closeTaskModal();
      renderAll();
      showToast('Task updated.', true);
    } else {
      state.tasks.unshift({
        id: createId('task'),
        title: title,
        subject: subject,
        dueDate: dueDate,
        priority: priority,
        notes: notes,
        completed: false,
        isSample: false,
        createdAt: Date.now()
      });
      persistTasks();
      closeTaskModal();
      renderAll();
      showToast('Task added to your study list.', true);
    }
  }

  /* ---------- Confirmation Modal ---------- */
  function openConfirmModal(title, message, confirmLabel, onConfirm) {
    state.lastFocusedElement = document.activeElement;
    state.confirmCallback = onConfirm;
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalMessage.textContent = message;
    dom.confirmModalOk.textContent = confirmLabel || 'Confirm';
    dom.confirmModal.hidden = false;
    dom.confirmModalOk.focus();
  }

  function closeConfirmModal() {
    dom.confirmModal.hidden = true;
    state.confirmCallback = null;
    if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === 'function') {
      state.lastFocusedElement.focus();
    }
  }

  /* ---------- Pomodoro Study Timer (Tab-Reliable Wall-Clock Timing) ---------- */
  function getModeDurationMs(mode) {
    const mins = mode === 'break' ? state.timerPrefs.breakMinutes : state.timerPrefs.focusMinutes;
    return mins * 60 * 1000;
  }

  function toggleCustomTimerPanel() {
    const shouldOpen = dom.timerCustomPanel.hidden;
    dom.timerCustomPanel.hidden = !shouldOpen;
    dom.timerCustomToggle.setAttribute('aria-expanded', String(shouldOpen));
    dom.timerCustomError.hidden = true;
    dom.customFocusInput.classList.remove('is-invalid');
    dom.customBreakInput.classList.remove('is-invalid');

    if (shouldOpen) {
      dom.customFocusInput.value = String(state.timerPrefs.focusMinutes);
      dom.customBreakInput.value = String(state.timerPrefs.breakMinutes);
      dom.customFocusInput.focus();
    }
  }

  function handleCustomTimerSubmit(e) {
    e.preventDefault();
    dom.timerCustomError.hidden = true;
    dom.customFocusInput.classList.remove('is-invalid');
    dom.customBreakInput.classList.remove('is-invalid');

    const focusVal = Number(dom.customFocusInput.value);
    const breakVal = Number(dom.customBreakInput.value);

    if (!Number.isInteger(focusVal) || focusVal < 1 || focusVal > 120) {
      dom.timerCustomError.textContent = 'Focus duration must be a whole number between 1 and 120 minutes.';
      dom.timerCustomError.hidden = false;
      dom.customFocusInput.classList.add('is-invalid');
      dom.customFocusInput.focus();
      return;
    }

    if (!Number.isInteger(breakVal) || breakVal < 1 || breakVal > 60) {
      dom.timerCustomError.textContent = 'Break duration must be a whole number between 1 and 60 minutes.';
      dom.timerCustomError.hidden = false;
      dom.customBreakInput.classList.add('is-invalid');
      dom.customBreakInput.focus();
      return;
    }

    applyTimerDurations(focusVal, breakVal, true);
  }

  function applyTimerDurations(focusMins, breakMins, closeCustomPanel) {
    const wasActive = state.timer.status === 'running' || state.timer.status === 'paused';
    stopTimerInterval();

    state.timerPrefs.focusMinutes = focusMins;
    state.timerPrefs.breakMinutes = breakMins;
    safeSetItem(STORAGE_KEYS.timerPrefs, JSON.stringify(state.timerPrefs));

    state.timer.status = 'idle';
    state.timer.endTimestamp = null;
    state.timer.remainingMs = getModeDurationMs(state.timer.mode);

    if (closeCustomPanel) {
      dom.timerCustomPanel.hidden = true;
      dom.timerCustomToggle.setAttribute('aria-expanded', 'false');
    }

    renderTimerUI();
    renderSessionsUI();
    showToast(
      (wasActive ? 'Timer updated & reset: ' : 'Timer set to ') + focusMins + 'm focus / ' + breakMins + 'm break.',
      true
    );
  }

  function setTimerMode(mode) {
    if (mode !== 'focus' && mode !== 'break') return;
    stopTimerInterval();
    state.timer.mode = mode;
    state.timer.status = 'idle';
    state.timer.remainingMs = getModeDurationMs(mode);
    state.timer.endTimestamp = null;

    dom.timerModeTabs.forEach(function (tab) {
      const active = tab.dataset.timerMode === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    renderTimerUI();
  }

  function startTimer() {
    if (state.timer.status === 'running') return;
    if (state.timer.remainingMs <= 0) {
      state.timer.remainingMs = getModeDurationMs(state.timer.mode);
    }

    state.timer.status = 'running';
    state.timer.endTimestamp = Date.now() + state.timer.remainingMs;

    stopTimerInterval();
    state.timer.intervalId = window.setInterval(tickTimer, 250);
    renderTimerUI();
  }

  function pauseTimer() {
    if (state.timer.status !== 'running') return;
    state.timer.remainingMs = Math.max(0, state.timer.endTimestamp - Date.now());
    state.timer.endTimestamp = null;
    state.timer.status = 'paused';
    stopTimerInterval();
    renderTimerUI();
  }

  function resetTimer() {
    stopTimerInterval();
    state.timer.status = 'idle';
    state.timer.remainingMs = getModeDurationMs(state.timer.mode);
    state.timer.endTimestamp = null;
    renderTimerUI();
  }

  function stopTimerInterval() {
    if (state.timer.intervalId !== null) {
      window.clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
  }

  function tickTimer() {
    if (state.timer.status !== 'running' || state.timer.endTimestamp === null) return;
    const msLeft = Math.max(0, state.timer.endTimestamp - Date.now());
    state.timer.remainingMs = msLeft;

    if (msLeft <= 0) {
      completeTimerSession();
    } else {
      renderTimerUI();
    }
  }

  function syncTimerOnVisibility() {
    if (!document.hidden && state.timer.status === 'running') {
      tickTimer();
    }
  }

  function completeTimerSession() {
    stopTimerInterval();
    state.timer.remainingMs = 0;
    state.timer.endTimestamp = null;
    state.timer.status = 'completed';

    if (state.soundEnabled) playCompletionChime();

    if (state.timer.mode === 'focus') {
      const selectedOption = dom.timerTaskSelect.options[dom.timerTaskSelect.selectedIndex];
      const taskLabel = selectedOption && selectedOption.value ? selectedOption.textContent : 'General Study Session';
      const loggedMinutes = state.timerPrefs.focusMinutes;

      state.sessions.unshift({
        id: createId('sess'),
        mode: 'focus',
        durationMinutes: loggedMinutes,
        label: taskLabel,
        completedAt: new Date().toISOString()
      });
      persistSessions();
      renderAll();
      dom.timerLiveAnnounce.textContent = loggedMinutes + '-minute focus session completed and logged.';
      showToast('Focus session complete! Take a ' + state.timerPrefs.breakMinutes + '-minute break.', true);
    } else {
      dom.timerLiveAnnounce.textContent =
        state.timerPrefs.breakMinutes + '-minute break finished. Ready for your next focus session.';
      showToast('Break finished! Ready to focus again.', true);
    }

    renderTimerUI();
  }

  function renderTimerUI() {
    const mode = state.timer.mode;
    const totalMs = getModeDurationMs(mode);
    const focusMins = state.timerPrefs.focusMinutes;
    const breakMins = state.timerPrefs.breakMinutes;
    const progress = totalMs > 0 ? Math.max(0, Math.min(1, state.timer.remainingMs / totalMs)) : 0;
    const offset = RING_CIRCUMFERENCE * (1 - progress);
    const clockText = formatClock(state.timer.remainingMs);

    dom.timerTabFocus.textContent = 'Focus \u00B7 ' + focusMins + 'm';
    dom.timerTabBreak.textContent = 'Short Break \u00B7 ' + breakMins + 'm';

    const activePresetKey = focusMins + '-' + breakMins;
    let matchesKnownPreset = false;
    dom.timerPresetBtns.forEach(function (btn) {
      const isMatch = btn.dataset.timerPreset === activePresetKey;
      if (isMatch) matchesKnownPreset = true;
      btn.classList.toggle('is-active', isMatch);
    });
    dom.timerCustomToggle.classList.toggle('is-active', !matchesKnownPreset || !dom.timerCustomPanel.hidden);

    dom.timerDisplay.textContent = clockText;
    dom.timerRingProgress.style.strokeDasharray = RING_CIRCUMFERENCE.toFixed(3);
    dom.timerRingProgress.style.strokeDashoffset = offset.toFixed(3);
    dom.timerRingProgress.classList.toggle('is-break', mode === 'break');

    const statusLabels = {
      idle: 'Ready',
      running: mode === 'focus' ? 'Focusing' : 'On Break',
      paused: 'Paused',
      completed: 'Completed'
    };
    dom.timerStatusBadge.textContent = statusLabels[state.timer.status] || 'Ready';
    dom.timerModeCaption.textContent =
      mode === 'focus' ? focusMins + ' min focus block' : breakMins + ' min short break';

    const isRunning = state.timer.status === 'running';
    dom.timerStartBtn.disabled = isRunning;
    dom.timerStartLabel.textContent = state.timer.status === 'paused' ? 'Resume' : 'Start';
    dom.timerPauseBtn.disabled = !isRunning;
    dom.navTimerDot.hidden = !isRunning;

    document.title = isRunning
      ? clockText + ' · ' + (mode === 'focus' ? 'Focus' : 'Break') + ' — StudyTrack'
      : 'StudyTrack — Student Productivity Dashboard';
  }

  function renderTimerTaskOptions() {
    const current = dom.timerTaskSelect.value;
    const pendingTasks = state.tasks.filter(function (t) { return !t.completed; });
    const options = ['<option value="">General Study Session</option>'].concat(
      pendingTasks.map(function (t) {
        return '<option value="' + escapeHTML(t.id) + '">' + escapeHTML(t.title + ' (' + t.subject + ')') + '</option>';
      })
    );
    dom.timerTaskSelect.innerHTML = options.join('');
    dom.timerTaskSelect.value = pendingTasks.some(function (t) { return t.id === current; }) ? current : '';
  }

  function renderSessionsUI() {
    const todayKey = toLocalDateInput(new Date());
    const todayCount = state.sessions.filter(function (s) {
      return toLocalDateInput(new Date(s.completedAt)) === todayKey;
    }).length;
    const totalCount = state.sessions.length;
    const totalMinutes = state.sessions.reduce(function (sum, s) {
      return sum + (Number(s.durationMinutes) || 25);
    }, 0);

    dom.timerSessionsToday.textContent = String(todayCount);
    dom.timerSessionsTotal.textContent = String(totalCount);
    dom.timerTotalMinutes.textContent = totalMinutes + 'm';
    dom.clearSessionsBtn.hidden = totalCount === 0;

    if (!totalCount) {
      dom.sessionHistoryList.innerHTML = buildEmptyStateHTML(
        'No completed sessions yet',
        'Finish a ' + state.timerPrefs.focusMinutes + '-minute focus block to log your first study session.',
        ''
      );
      return;
    }

    dom.sessionHistoryList.innerHTML = state.sessions
      .slice(0, 10)
      .map(function (s) {
        return (
          '<div class="session-history-item">' +
            '<div class="session-history-main">' +
              '<div class="session-history-title">' + escapeHTML(s.label || 'Focus Session') + '</div>' +
              '<div class="session-history-meta">' + escapeHTML(formatRelativeTime(s.completedAt)) + '</div>' +
            '</div>' +
            '<span class="session-duration-pill">' + (Number(s.durationMinutes) || 25) + 'm</span>' +
          '</div>'
        );
      })
      .join('');
  }

  function promptClearSessions() {
    openConfirmModal(
      'Clear Study Session Log',
      'Clear all ' + state.sessions.length + ' recorded study sessions? This will reset your session history.',
      'Clear Log',
      function () {
        state.sessions = [];
        persistSessions();
        renderAll();
        showToast('Study session log cleared.');
      }
    );
  }

  function toggleTimerSound() {
    state.soundEnabled = !state.soundEnabled;
    safeSetItem(STORAGE_KEYS.sound, String(state.soundEnabled));
    initSoundUI();
  }

  function initSoundUI() {
    dom.timerSoundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    dom.timerSoundLabel.textContent = state.soundEnabled ? 'Chime On' : 'Muted';
  }

  function playCompletionChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25].forEach(function (freq, idx) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.16;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.42);
      });
    } catch (err) {
      // Ignore Web Audio errors when autoplay policies block sound
    }
  }

  /* ---------- Analytics & Shared SVG Charts ---------- */
  function renderAnalytics(stats, subjects) {
    renderDonutChart(dom.analyticsChartDonut, stats);
    renderSubjectBarChart(dom.analyticsChartSubjects, subjects);
    renderSubjectProgressList(dom.analyticsSubjectBars, subjects);
    renderSevenDaySessionChart(dom.analyticsChartSessions, state.sessions);
  }

  function renderDonutChart(container, stats) {
    if (stats.total === 0) {
      container.innerHTML = buildEmptyStateHTML(
        'No task data to chart',
        'Add tasks to visualize your completed vs. pending ratio.',
        ''
      );
      return;
    }

    const r = 64;
    const circ = 2 * Math.PI * r;
    const completedArc = (stats.completed / stats.total) * circ;
    const pendingArc = circ - completedArc;

    container.innerHTML =
      '<div class="donut-chart-layout">' +
        '<svg width="176" height="176" viewBox="0 0 176 176" role="img" aria-label="Task completion chart: ' + stats.completed + ' completed, ' + stats.pending + ' pending">' +
          '<circle cx="88" cy="88" r="' + r + '" fill="none" stroke="var(--bg-subtle)" stroke-width="20" />' +
          (stats.pending > 0
            ? '<circle cx="88" cy="88" r="' + r + '" fill="none" stroke="var(--accent-secondary)" stroke-opacity="0.35" stroke-width="20" ' +
              'stroke-dasharray="' + pendingArc.toFixed(2) + ' ' + circ.toFixed(2) + '" ' +
              'stroke-dashoffset="' + (-completedArc).toFixed(2) + '" transform="rotate(-90 88 88)" />'
            : '') +
          (stats.completed > 0
            ? '<circle cx="88" cy="88" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="20" stroke-linecap="round" ' +
              'stroke-dasharray="' + completedArc.toFixed(2) + ' ' + circ.toFixed(2) + '" transform="rotate(-90 88 88)" />'
            : '') +
          '<text x="88" y="84" text-anchor="middle" fill="var(--text-primary)" font-size="24" font-weight="700">' + stats.rate + '%</text>' +
          '<text x="88" y="104" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-weight="600">COMPLETED</text>' +
        '</svg>' +
        '<div class="donut-legend">' +
          '<div class="legend-item">' +
            '<span class="legend-label"><span class="legend-dot" style="background: var(--accent)"></span>Completed</span>' +
            '<span class="legend-val">' + stats.completed + '</span>' +
          '</div>' +
          '<div class="legend-item">' +
            '<span class="legend-label"><span class="legend-dot" style="background: var(--accent-secondary); opacity: 0.45"></span>Pending</span>' +
            '<span class="legend-val">' + stats.pending + '</span>' +
          '</div>' +
          '<div class="legend-item">' +
            '<span class="legend-label"><span class="legend-dot" style="background: var(--border-strong)"></span>Total Tasks</span>' +
            '<span class="legend-val">' + stats.total + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function renderSubjectBarChart(container, subjects) {
    if (!subjects.length) {
      container.innerHTML = buildEmptyStateHTML(
        'No subject data yet',
        'Tasks grouped by subject will appear here automatically.',
        ''
      );
      return;
    }

    const rowHeight = 40;
    const width = 490;
    const height = Math.max(160, subjects.length * rowHeight + 24);
    const labelWidth = 184;
    const rightPad = 50;
    const maxBarWidth = width - labelWidth - rightPad;
    const maxTotal = Math.max.apply(null, subjects.map(function (s) { return s.total; }).concat([1]));

    const bars = subjects
      .map(function (sub, i) {
        const y = 14 + i * rowHeight;
        const totalW = Math.max(8, (sub.total / maxTotal) * maxBarWidth);
        const doneW = sub.completed > 0 ? Math.max(6, (sub.completed / maxTotal) * maxBarWidth) : 0;
        const shortName = sub.subject.length > 26 ? sub.subject.slice(0, 24) + '…' : sub.subject;

        return (
          '<g>' +
            '<text x="0" y="' + (y + 15) + '" class="chart-label">' + escapeHTML(shortName) + '</text>' +
            '<rect x="' + labelWidth + '" y="' + (y + 3) + '" width="' + totalW.toFixed(1) + '" height="16" rx="8" fill="var(--accent-secondary)" fill-opacity="0.28" />' +
            (doneW > 0
              ? '<rect x="' + labelWidth + '" y="' + (y + 3) + '" width="' + doneW.toFixed(1) + '" height="16" rx="8" fill="var(--accent)" />'
              : '') +
            '<text x="' + (labelWidth + totalW + 8).toFixed(1) + '" y="' + (y + 15) + '" class="chart-value">' + sub.completed + '/' + sub.total + '</text>' +
          '</g>'
        );
      })
      .join('');

    container.innerHTML =
      '<svg class="chart-svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Bar chart of completed and total tasks by subject">' +
        bars +
      '</svg>';
  }

  function renderSevenDaySessionChart(container, sessions) {
    if (!sessions.length) {
      container.innerHTML = buildEmptyStateHTML(
        'No study sessions recorded',
        'Complete a Pomodoro session in the Study Timer to track daily focus volume.',
        '<button type="button" class="btn btn-primary btn-sm" data-empty-timer="true">Open Study Timer</button>'
      );
      bindEmptyStateButtons(container);
      return;
    }

    const days = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + offset);
      const key = toLocalDateInput(d);
      const count = sessions.filter(function (s) {
        return toLocalDateInput(new Date(s.completedAt)) === key;
      }).length;
      days.push({
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        count: count
      });
    }

    const width = 420;
    const height = 190;
    const chartBottom = 152;
    const maxHeight = 104;
    const maxCount = Math.max.apply(null, days.map(function (d) { return d.count; }).concat([1]));
    const slotWidth = width / days.length;

    const cols = days
      .map(function (day, idx) {
        const cx = idx * slotWidth + slotWidth / 2;
        const barW = 28;
        const barH = day.count > 0 ? Math.max(10, (day.count / maxCount) * maxHeight) : 4;
        const barY = chartBottom - barH;
        const fill = day.count > 0 ? 'var(--accent)' : 'var(--bg-subtle)';

        return (
          '<g>' +
            (day.count > 0
              ? '<text x="' + cx.toFixed(1) + '" y="' + (barY - 6).toFixed(1) + '" text-anchor="middle" class="chart-value">' + day.count + '</text>'
              : '') +
            '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + barY.toFixed(1) + '" width="' + barW + '" height="' + barH.toFixed(1) + '" rx="6" fill="' + fill + '" />' +
            '<text x="' + cx.toFixed(1) + '" y="' + (chartBottom + 20) + '" text-anchor="middle" class="chart-muted">' + escapeHTML(day.label) + '</text>' +
          '</g>'
        );
      })
      .join('');

    container.innerHTML =
      '<svg class="chart-svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Completed Pomodoro sessions over the last 7 days">' +
        '<line x1="12" y1="' + chartBottom + '" x2="' + (width - 12) + '" y2="' + chartBottom + '" stroke="var(--border)" stroke-width="1" />' +
        cols +
      '</svg>';
  }

  /* ---------- Shared UI Helpers ---------- */
  function buildEmptyStateHTML(title, text, actionsHTML) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-state-icon" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M12 3v3M12 18v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M3 12h3M18 12h3"/>' +
          '</svg>' +
        '</div>' +
        '<div class="empty-state-title">' + escapeHTML(title) + '</div>' +
        '<p class="empty-state-text">' + escapeHTML(text) + '</p>' +
        (actionsHTML ? '<div class="empty-state-actions">' + actionsHTML + '</div>' : '') +
      '</div>'
    );
  }

  function bindEmptyStateButtons(root) {
    const addBtn = root.querySelector('[data-empty-add]');
    if (addBtn) addBtn.addEventListener('click', function () { openTaskModal(null); });

    const sampleBtn = root.querySelector('[data-empty-sample]');
    if (sampleBtn) sampleBtn.addEventListener('click', restoreSampleTasks);

    const resetBtn = root.querySelector('[data-empty-reset]');
    if (resetBtn) resetBtn.addEventListener('click', resetTaskFilters);

    const timerBtn = root.querySelector('[data-empty-timer]');
    if (timerBtn) timerBtn.addEventListener('click', function () { switchView('timer', true); });
  }

  function capitalize(text) {
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function showToast(message, isSuccess) {
    const toast = document.createElement('div');
    toast.className = 'toast' + (isSuccess ? ' toast-success' : '');
    toast.innerHTML =
      '<span class="toast-dot" aria-hidden="true"></span>' +
      '<span>' + escapeHTML(message) + '</span>';

    dom.toastContainer.appendChild(toast);
    window.setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3200);
  }

  /* ---------- Start App ---------- */
  document.addEventListener('DOMContentLoaded', init);
})();
