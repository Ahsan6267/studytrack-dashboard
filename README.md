# StudyTrack — Student Productivity Dashboard

> **Live Demo (Cloudflare Workers):** https://studytrack-dashboard.ahsan-arcade.workers.dev  
> **GitHub Pages:** https://ahsan6267.github.io/studytrack-dashboard/  
> **Repository:** https://github.com/Ahsan6267/studytrack-dashboard  
> **Description:** Modern student productivity dashboard with task management, a tab-reliable Pomodoro study timer, SVG data visualizations, and light/dark themes built with HTML5, CSS3, and Vanilla JavaScript.

---

## Project Overview

**StudyTrack** is a lightweight, responsive web application built to help students organize coursework, stay focused during study sessions, and monitor subject-by-subject progress in one clean interface.

Designed for students across any course or major, the dashboard runs completely client-side with **no backend server, build step, API keys, or external libraries**, making it fast to load and ready to deploy on **GitHub Pages**.

---

## Features

- **Interactive Overview Dashboard**
  - Time-aware greeting and live KPI cards (**Total Tasks**, **Completed**, **Pending**, **Completion Rate**)
  - Overall study momentum progress bar and completed Pomodoro session counter
  - **Upcoming Tasks** feed sorted by nearest deadline with one-click completion
  - **Progress by Subject** breakdown bars that update automatically when tasks change

- **Task Manager**
  - Add, edit, complete, and delete tasks (with an accessible confirmation dialog)
  - Organize by subject (includes sample courses plus a custom subject option for any class), due date, priority (`High`, `Medium`, `Low`), and optional study notes
  - Live search across titles, subjects, and notes
  - Filter by status (`All`, `Pending`, `Completed`) and subject, plus sorting by due date, priority, or recently added
  - Inline form validation and clear empty states

- **Tab-Reliable Pomodoro Study Timer**
  - **25 / 5m** and **50 / 10m** quick duration presets plus **Custom** focus (`1–120m`) and break (`1–60m`) durations saved in `localStorage`
  - **Start / Resume**, **Pause**, and **Reset** controls with circular SVG progress ring
  - Wall-clock timestamp calculation (`Date.now()`) paired with `visibilitychange` sync so timing remains accurate even when switching browser tabs
  - Optional task target linking, subtle Web Audio completion chime (mutable), and persistent completed session history

- **Data Visualization (Custom SVG Charts)**
  - **Completed vs. Pending Tasks** donut chart with live completion percentage
  - **Tasks by Subject** horizontal bar chart showing completed vs. total workload per course
  - **7-Day Focus Sessions** activity bar chart powered by real completed session logs
  - Graceful empty states when no tasks or sessions exist

- **Theme Switcher & Browser Storage**
  - Light and Dark mode toggle (indigo & lavender accent palette) persisted across refreshes
  - Automatic persistence of tasks, completed Pomodoro sessions, sound toggle, and theme in `localStorage`
  - Graceful fallback when browser storage is restricted or unavailable
  - Preloaded **Sample Data** tagged clearly with a one-click **Remove Sample Data** option (plus **Load Sample Data** when empty)

- **Accessibility & Responsive Design**
  - Desktop sticky sidebar and mobile slide-over drawer navigation with zero horizontal overflow
  - Keyboard-navigable controls, focus trapping inside modals, `Escape` key support, skip link, and `aria-live` status updates

---

## Technologies Used

- **HTML5** — Semantic landmarks, accessible forms, dialogs, and inline SVG icons/logo
- **CSS3** — CSS custom properties for Light/Dark theming, CSS Grid & Flexbox, responsive media queries, `prefers-reduced-motion` support
- **Vanilla JavaScript (ES5/ES6)** — Modular state management, DOM rendering, SVG chart generation, Web Audio API chime, and `localStorage` persistence
- **SVG** — Custom vector logo, UI icons, Pomodoro circular ring, donut chart, and bar charts

---

## Screenshots

### Dashboard (Light Mode & Dark Mode)

![StudyTrack Dashboard in Light Mode](./assets/screenshots/dashboard-light.png)

![StudyTrack Dashboard in Dark Mode](./assets/screenshots/dashboard-dark.png)

### Task Manager, Study Timer & Analytics

![StudyTrack Task Manager](./assets/screenshots/tasks.png)

![StudyTrack Pomodoro Study Timer](./assets/screenshots/timer.png)

![StudyTrack Analytics View](./assets/screenshots/analytics.png)

### Mobile Responsive Layout

<img src="./assets/screenshots/mobile-dashboard.png" alt="StudyTrack Mobile Dashboard" width="320" />

---

## Project Structure

```text
study-tracker/
├── index.html                  # Semantic HTML structure, modals, and views
├── styles.css                  # Design tokens, light/dark themes, responsive layout
├── app.js                      # State management, CRUD, Pomodoro timer, SVG charts, storage
├── assets/
│   └── screenshots/            # Verified desktop and mobile UI screenshots
├── README.md                   # Project documentation and deployment guide
├── LINKEDIN_POST.md            # Prepared LinkedIn portfolio post draft
└── .gitignore                  # Ignored OS, editor, and temporary files
```

---

## Running Locally

Because StudyTrack uses pure HTML, CSS, and JavaScript with relative asset paths, you can run it locally in two ways:

1. **Using a local static server (recommended):**
   ```bash
   # From inside the project folder using Python 3:
   python -m http.server 4173
   ```
   Then open `http://localhost:4173` in your browser.

2. **Opening directly in a browser:**
   Double-click `index.html` (or drag it into Chrome, Edge, or Firefox).

---

## Publishing to GitHub Pages

1. Create a new public repository on GitHub (for example, `studytrack-dashboard`).
2. Upload all project files (`index.html`, `styles.css`, `app.js`, `README.md`, `LINKEDIN_POST.md`, `.gitignore`, and the `assets/` folder) via **Add file -> Upload files** on GitHub, or push them from your terminal using Git.
3. In your GitHub repository, open **Settings** -> **Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Select the `main` branch and `/ (root)` folder, then click **Save**.
6. Wait 1–2 minutes for GitHub Pages to build and display your live URL (`https://<your-username>.github.io/studytrack-dashboard/`).

---

## What I Learned

- **Reliable Browser Timing:** Using `setInterval` ticks alone causes countdown timers to drift when browsers throttle background tabs; storing an `endTimestamp` with `Date.now()` and syncing on `visibilitychange` solved that cleanly.
- **Single Source of Truth:** Deriving KPI cards, upcoming deadlines, subject progress bars, and SVG charts from one shared state pipeline guarantees the UI stays synchronized after every create, edit, toggle, or delete action.
- **Data Visualization Without Libraries:** Building donut and bar charts directly with SVG geometry (`stroke-dasharray`, `stroke-dashoffset`, and `viewBox` scaling) gave full control over responsive labels and dark mode theming.
- **Defensive Persistence & Accessibility:** Wrapping `localStorage` calls in `try/catch`, managing modal focus trapping, and validating form inputs prevent silent failures and make keyboard navigation reliable.

---

## Future Improvements

- JSON export and import so students can back up or transfer tasks across devices
- Weekly calendar timeline view for upcoming assignment deadlines
- Keyboard shortcut helper modal (`?`) for power users
- Long break interval option after completing 4 focus cycles
