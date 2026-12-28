const admin = require('firebase-admin');

const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!serviceAccountKey) {
  console.error('Missing FIREBASE_SERVICE_ACCOUNT env var.');
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(JSON.parse(serviceAccountKey)),
  databaseURL: process.env.FIREBASE_DB_URL
});

const db = admin.database();
const messaging = admin.messaging();
const USER_NODE = 'users/bartek/';

function isQuietHour(currentHour, quietStart, quietEnd) {
  if (quietStart > quietEnd) {
    return currentHour >= quietStart || currentHour < quietEnd;
  }
  return currentHour >= quietStart && currentHour < quietEnd;
}

function buildTaskNotification(tasksObj, overdueDays, nowMs) {
  const list = Object.values(tasksObj || {}).filter(t => t && t.status !== 'done');
  const activeCount = list.filter(t => t.status === 'now' || t.status === 'today').length;
  const staleCount = list.filter(t => {
    if (!t.createdAt) return false;
    const ageDays = (nowMs - t.createdAt) / (1000 * 60 * 60 * 24);
    return ageDays >= overdueDays;
  }).length;

  if (activeCount > 0) {
    return {
      title: 'Okno działania',
      body: `Na dziś czeka ${activeCount} zadań. Wybierz 1 krok na 5-15 min.`,
      tag: 'bcore-tasks',
      url: 'index.html'
    };
  }
  if (staleCount > 0) {
    return {
      title: 'Kolejka zadań',
      body: `${staleCount} zadań czeka dłużej niż ${overdueDays} dni. Wybierz jedno na 5 min lub usuń.`,
      tag: 'bcore-tasks',
      url: 'index.html'
    };
  }
  return null;
}

function buildExpenseNotifications(expenses, expenseDays, now) {
  const alerts = [];
  for (const cat in expenses) {
    for (const key in expenses[cat]) {
      const exp = expenses[cat][key];
      if (exp && exp.realized === false && exp.date) {
        const diffDays = Math.ceil((new Date(exp.date) - now) / (1000 * 60 * 60 * 24));
        if (diffDays >= 0 && diffDays <= expenseDays) {
          alerts.push({
            title: 'Zbliżający się wydatek',
            body: `${exp.name} (${exp.amount} zł) zaplanowany na ${exp.date}`,
            tag: `expense-${key}`,
            url: 'budget.html'
          });
        }
      }
    }
  }
  return alerts;
}

async function run() {
  const settings = (await db.ref(USER_NODE + 'settings/notifications').once('value')).val() || {};
  if (settings.notifications_enabled === false) process.exit(0);

  const tokensObj = (await db.ref(USER_NODE + 'fcm_tokens').once('value')).val();
  if (!tokensObj) process.exit(0);
  const fcmTokens = Object.values(tokensObj).map(t => t.token).filter(Boolean);
  if (fcmTokens.length === 0) process.exit(0);

  const currentHour = (new Date().getUTCHours() + 1) % 24;
  const quietStart = settings.quiet_start !== undefined ? settings.quiet_start : 22;
  const quietEnd = settings.quiet_end !== undefined ? settings.quiet_end : 6;
  if (isQuietHour(currentHour, quietStart, quietEnd)) process.exit(0);

  const now = new Date();
  const overdueDays = settings.overdue_task_days || 3;
  const expenseDays = settings.expense_remind_days || 0;

  const [tasksSnap, expensesSnap] = await Promise.all([
    db.ref(USER_NODE + 'tasks_v2').once('value'),
    db.ref(USER_NODE + 'expenses').once('value')
  ]);

  const notifications = [];
  const taskAlert = buildTaskNotification(tasksSnap.val(), overdueDays, now.getTime());
  if (taskAlert) notifications.push(taskAlert);
  notifications.push(...buildExpenseNotifications(expensesSnap.val() || {}, expenseDays, now));

  for (const payload of notifications) {
    try {
      const res = await messaging.sendEachForMulticast({ data: payload, tokens: fcmTokens });
      console.log(`Sent "${payload.title}": ${res.successCount} ok, ${res.failureCount} failed.`);
    } catch (err) {
      console.error('Error sending notification:', err);
    }
  }
  process.exit(0);
}

run();
