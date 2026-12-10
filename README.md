# B-Core

Live app: [balubalowy.github.io/system](https://balubalowy.github.io/system/)

B-Core is a serverless Progressive Web App (PWA) built to manage daily tasks, recurring budgets, Google Calendar schedules, and spaced-repetition (SRS) study notes in one interface. It runs on GitHub Pages with Vanilla JavaScript ES6 modules, Firebase Realtime Database, and scheduled GitHub Actions push notifications.

## Tech stack

- **Frontend:** Vanilla HTML5, CSS3 (6 switchable themes via CSS variables), modular ES6 JavaScript, and a Service Worker (`app/sw.js`) for offline caching and PWA installability.
- **Database and auth:** Firebase Realtime Database, Firebase Authentication (restricted by email in security rules), and Firebase Cloud Messaging (FCM) for push alerts.
- **Automation:** GitHub Actions running a Node.js 18 script (`.github/scripts/check-and-notify.js`) three times a day (`05:00`, `11:00`, `17:00` UTC) via `firebase-admin` and `googleapis`.

## Interface previews

Desktop views:
<p align="center">
  <img src="docs/desktop_1.png" width="800" alt="B-Core main dashboard">
</p>
<p align="center">
  <img src="docs/desktop_2.png" width="49%" alt="B-Core secondary desktop view">
  <img src="docs/desktop_3.png" width="49%" alt="B-Core third desktop view">
</p>

Mobile PWA views:
<p align="center">
  <img src="docs/mobile_1.jpg" width="300" alt="B-Core mobile view 1">
  &nbsp;&nbsp;&nbsp;
  <img src="docs/mobile_2.jpg" width="300" alt="B-Core mobile view 2">
</p>

## System architecture

```mermaid
graph TD
    subgraph "User devices (PWA)"
        PC["Desktop / Laptop"]
        Mobile["Phone / Tablet"]
        SW["Service Worker (app/sw.js)"]
        PC <-->|Read / Write| FB[("Firebase Realtime DB")]
        Mobile <-->|Read / Write| FB
        PC -->|Store FCM token| FB
        Mobile -->|Store FCM token| FB
    end

    subgraph "Firebase Cloud"
        FB
        FCM(("Firebase Cloud Messaging"))
    end

    subgraph "Scheduled backend (GitHub Actions)"
        CRON{"Cron: 05:00, 11:00, 17:00 UTC"}
        NODE["check-and-notify.js (Node.js)"]
        CRON --> NODE
        NODE -->|Query tasks and tokens| FB
        NODE -->|Dispatch push payload| FCM
    end

    FCM -->|Push alert| SW
    SW -.->|Display notification| Mobile
    SW -.->|Display notification| PC
```

## Directory layout

```text
.
├── app/
│   ├── index.html               # Main dashboard (tasks, calendar, routines, timers, charts)
│   ├── inbox.html               # Task and idea capture view
│   ├── budget.html              # Personal budget and recurring transaction rollover
│   ├── knowledge.html           # Learning tracks and SRS flashcards
│   ├── login.html               # Firebase Auth gate
│   ├── manifest.json            # PWA web manifest
│   ├── sw.js                    # Service Worker (cache and FCM push handler)
│   ├── css/                     # Theme variables and responsive layouts
│   └── js/
│       ├── core/                # Firebase init, local data bridge, utilities
│       ├── dashboard/           # Calendar views, charts, education, routines, timers
│       ├── inbox/               # Task and idea CRUD modules
│       ├── budget/              # Budget actions, calculations, charts, transaction views
│       ├── knowledge/           # Learning modules, parser, skill tree UI, SRS engine
│       ├── notifications/       # Push notification and settings management
│       └── ui/                  # Responsive layout and sidebar controls
├── .github/
│   ├── scripts/                 # check-and-notify.js (Node.js FCM dispatcher)
│   └── workflows/               # notify.yml (scheduled and manual runs)
├── docs/                        # Interface screenshots and note templates
└── index.html                   # Root redirect to app/
```

## Security and deployment

- This instance is single-user by design: Firebase Realtime Database security rules restrict `/users/` access to the owner's authenticated account.
- Push notification automation relies on `FIREBASE_SERVICE_ACCOUNT` stored in **GitHub Repository Secrets**.
- Local operational files and data exports stay under `.private/` and `dane/` (excluded in `.gitignore`).

## Planned work

- Audit PWA performance and accessibility with Lighthouse.
- Refactor the calendar view to a responsive CSS Grid layout.
- Decouple single-user rules if multi-account support is added later.
