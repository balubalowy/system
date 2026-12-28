# B-Core

Live app: [balubalowy.github.io/system](https://balubalowy.github.io/system/)

B-Core is a lightweight, single-user Progressive Web App (PWA) designed for low-friction daily execution (ADHD-friendly task focus) and personal budget tracking. It runs statically on GitHub Pages using Vanilla ES6 modules, Firebase Realtime Database, Firebase Authentication, and scheduled GitHub Actions push notifications.

## Modules

- **Tasks Dashboard (`app/index.html`)**: single-column monochrome workspace built around one active task (`Teraz`) with an inline focus timer (`5m` / `15m` / `25m`), a strict limit of 3 daily tasks (`Na dziś`), a 3-state energy filter (`Niska` / `Średnia` / `Wysoka`), inline quick capture with a 2-minute first step, and collapsible backlog and completed lists.
- **Budget & Investments (`app/budget.html`)**: income, expenses, investment portfolio balances, automatic recurring transaction rollover, cash-flow projection chart (1M to 10Y horizon), and a deferred wishlist.

## Tech stack

- **Frontend:** Vanilla HTML5, modular CSS3 (monochrome high-contrast interface), ES6 JavaScript modules, Lucide icons, Chart.js, and Service Worker (`app/sw.js`) for PWA installability and push alerts.
- **Backend / cloud:** Firebase Realtime Database (`users/bartek/`), Firebase Authentication (email/password gate), and Firebase Cloud Messaging (FCM).
- **Scheduled alerts:** GitHub Actions cron workflow (`.github/workflows/notify.yml`) executing `.github/scripts/check-and-notify.js` for open daily tasks and upcoming expenses.

## System architecture

```mermaid
graph TD
    subgraph "User devices (PWA)"
        UI["Pulpit (Tasks) & Budget"]
        SW["Service Worker (app/sw.js)"]
        UI <-->|Auth + RTDB| FB[("Firebase Realtime DB")]
        UI -->|Store FCM token| FB
    end

    subgraph "Firebase Cloud"
        FB
        FCM(("Firebase Cloud Messaging"))
    end

    subgraph "Scheduled worker (GitHub Actions)"
        CRON{"Cron: 05:00, 11:00, 17:00 UTC"}
        NODE["check-and-notify.js"]
        CRON --> NODE
        NODE -->|Query tasks_v2 and expenses| FB
        NODE -->|Send push payload| FCM
    end

    FCM -->|Push alert| SW
    SW -.->|Display notification| UI
```

## Directory layout

```text
.
├── app/
│   ├── index.html                  # Tasks dashboard (Now + max 3 Today + Backlog)
│   ├── budget.html                 # Budget, cash-flow chart, investments, wishlist
│   ├── login.html                  # Firebase Auth login screen
│   ├── manifest.json               # PWA manifest
│   ├── sw.js                       # Service Worker (FCM push handler)
│   ├── css/
│   │   ├── base.css                # Monochrome tokens, topbar, controls, modals
│   │   ├── tasks.css               # Tasks dashboard and inline focus timer layout
│   │   ├── budget.css              # Budget grid, tables, wishlist styling
│   │   └── login.css               # Login view styling
│   └── js/
│       ├── core/                   # firebase.js, global.js, login.js, utils.js
│       ├── tasks/                  # store.js, timer.js, render.js, main.js
│       ├── budget/                 # budget.js, actions.js, calculations.js, chart.js,
│       │                           # constants.js, summary_view.js, transaction_view.js, wishlist.js
│       └── notifications/          # notifications.js, settings.js
├── .github/
│   ├── scripts/check-and-notify.js # Node.js FCM notification dispatcher
│   └── workflows/notify.yml        # Scheduled push workflow
└── index.html                      # Root redirect to app/
```

## Security and deployment

- Single-user architecture: Firebase Realtime Database rules restrict `/users/bartek/` to the authenticated owner account.
- Push automation uses `FIREBASE_SERVICE_ACCOUNT` stored in GitHub Repository Secrets.
- Local operational files remain in `.private/` (excluded in `.gitignore`).
