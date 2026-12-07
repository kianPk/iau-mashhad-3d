/** Local-only student account + weekly class schedule (no backend). */

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=شنبه … 6=جمعه

export type ScheduleEntry = {
  id: string;
  title: string;
  day: Weekday;
  start: string; // HH:MM
  end: string; // HH:MM
  buildingId: string;
  roomId: string;
  roomCode: string;
};

export type StudentVip = {
  active: boolean;
  phone: string;
  expiresAt: string | null;
  purchasedAt: string | null;
};

export type StudentAccount = {
  nationalId: string;
  studentId: string;
  nameFa: string;
  schedule: ScheduleEntry[];
  vip?: StudentVip;
};

/** Demo-only monthly VIP fee (تومان). */
export const VIP_MONTHLY_TOMAN = 50_000;
export const VIP_DURATION_DAYS = 30;

export function emptyVip(): StudentVip {
  return { active: false, phone: "", expiresAt: null, purchasedAt: null };
}

export function normalizeVip(account: StudentAccount): StudentVip {
  const vip = account.vip ?? emptyVip();
  if (!vip.active || !vip.expiresAt) return { ...emptyVip(), phone: vip.phone || "" };
  const expires = Date.parse(vip.expiresAt);
  if (!Number.isFinite(expires) || expires <= Date.now()) {
    return { active: false, phone: vip.phone || "", expiresAt: null, purchasedAt: null };
  }
  return vip;
}

export function isVipActive(account: StudentAccount | null | undefined): boolean {
  if (!account) return false;
  return normalizeVip(account).active;
}

export function purchaseVipDemo(account: StudentAccount): StudentAccount {
  const now = new Date();
  const expires = new Date(now.getTime() + VIP_DURATION_DAYS * 24 * 60 * 60 * 1000);
  const next: StudentAccount = {
    ...account,
    vip: {
      active: true,
      phone: account.vip?.phone || "",
      purchasedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    },
  };
  saveAccount(next);
  return next;
}

export function setVipPhone(account: StudentAccount, phoneRaw: string): StudentAccount {
  const phone = phoneRaw.replace(/\D/g, "").slice(0, 11);
  const vip = normalizeVip(account);
  const next: StudentAccount = {
    ...account,
    vip: { ...vip, phone },
  };
  saveAccount(next);
  return next;
}

export function cancelVipDemo(account: StudentAccount): StudentAccount {
  const next: StudentAccount = {
    ...account,
    vip: { ...emptyVip(), phone: account.vip?.phone || "" },
  };
  saveAccount(next);
  return next;
}

export function isValidIranMobile(phone: string): boolean {
  return /^09\d{9}$/.test(phone.replace(/\D/g, ""));
}

export function formatToman(amount: number): string {
  return new Intl.NumberFormat("fa-IR").format(amount);
}

export const DAY_LABELS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"] as const;

export const DEMO_NATIONAL_ID = "0928646866";
export const DEMO_STUDENT_ID = "404557060";

const SESSION_KEY = "iau-mashhad-student";
const ACCOUNT_PREFIX = "iau-mashhad-account:";

function uid() {
  return `cls-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Full sample timetable for the demo student (engineering). */
export function demoSchedule(): ScheduleEntry[] {
  return [
    { id: uid(), title: "ریاضی مهندسی", day: 0, start: "08:00", end: "09:30", buildingId: "engineering", roomId: "engineering-A05", roomCode: "A05" },
    { id: uid(), title: "مدارهای الکتریکی ۱", day: 0, start: "10:00", end: "11:30", buildingId: "engineering", roomId: "engineering-B12", roomCode: "B12" },
    { id: uid(), title: "برنامه‌نویسی پیشرفته", day: 0, start: "14:00", end: "15:30", buildingId: "engineering", roomId: "engineering-C03", roomCode: "C03" },
    { id: uid(), title: "معادلات دیفرانسیل", day: 1, start: "08:00", end: "09:30", buildingId: "engineering", roomId: "engineering-A14", roomCode: "A14" },
    { id: uid(), title: "الکترونیک ۱", day: 1, start: "10:30", end: "12:00", buildingId: "engineering", roomId: "engineering-E12", roomCode: "E12" },
    { id: uid(), title: "فیزیک ۲", day: 2, start: "09:00", end: "10:30", buildingId: "engineering", roomId: "engineering-A03", roomCode: "A03" },
    { id: uid(), title: "آزمایشگاه مدار", day: 2, start: "13:00", end: "15:00", buildingId: "engineering", roomId: "engineering-B16", roomCode: "B16" },
    { id: uid(), title: "سیستم‌عامل", day: 3, start: "08:00", end: "09:30", buildingId: "engineering", roomId: "engineering-C01", roomCode: "C01" },
    { id: uid(), title: "ساختمان داده", day: 3, start: "11:00", end: "12:30", buildingId: "engineering", roomId: "engineering-A16", roomCode: "A16" },
    { id: uid(), title: "زبان تخصصی", day: 3, start: "15:00", end: "16:30", buildingId: "engineering", roomId: "engineering-B18", roomCode: "B18" },
    { id: uid(), title: "تحلیل سیستم‌ها", day: 4, start: "08:30", end: "10:00", buildingId: "engineering", roomId: "engineering-A07", roomCode: "A07" },
    { id: uid(), title: "شبکه‌های کامپیوتری", day: 4, start: "10:15", end: "11:45", buildingId: "engineering", roomId: "engineering-E14", roomCode: "E14" },
    { id: uid(), title: "هوش مصنوعی", day: 5, start: "09:00", end: "10:30", buildingId: "engineering", roomId: "engineering-A04", roomCode: "A04" },
    { id: uid(), title: "پروژه نرم‌افزار", day: 5, start: "12:00", end: "13:30", buildingId: "engineering", roomId: "engineering-B13", roomCode: "B13" },
  ];
}

export function isDemoCredentials(nationalId: string, studentId: string) {
  return nationalId === DEMO_NATIONAL_ID && studentId === DEMO_STUDENT_ID;
}

export function loadSession(): { nationalId: string; studentId: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { nationalId?: string; studentId?: string };
    if (!parsed?.nationalId || !parsed?.studentId) return null;
    return { nationalId: parsed.nationalId, studentId: parsed.studentId };
  } catch {
    return null;
  }
}

export function saveSession(nationalId: string, studentId: string) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ nationalId, studentId }));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function accountKey(studentId: string) {
  return `${ACCOUNT_PREFIX}${studentId}`;
}

export function loadAccount(studentId: string): StudentAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(accountKey(studentId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentAccount;
    if (!parsed?.studentId || !Array.isArray(parsed.schedule)) return null;
    const vip = normalizeVip(parsed);
    return { ...parsed, vip };
  } catch {
    return null;
  }
}

export function saveAccount(account: StudentAccount) {
  localStorage.setItem(accountKey(account.studentId), JSON.stringify(account));
}

/** Login / ensure account exists; demo gets a full sample timetable. */
export function loginStudent(nationalId: string, studentId: string): StudentAccount {
  const nid = nationalId.replace(/\D/g, "");
  const sid = studentId.trim();
  saveSession(nid, sid);

  let account = loadAccount(sid);
  if (!account) {
    account = {
      nationalId: nid,
      studentId: sid,
      nameFa: isDemoCredentials(nid, sid) ? "کیان پاکروان" : "دانشجو",
      schedule: isDemoCredentials(nid, sid) ? demoSchedule() : [],
    };
    saveAccount(account);
  } else if (isDemoCredentials(nid, sid)) {
    const needsSchedule = account.schedule.length === 0;
    const needsName = !account.nameFa || account.nameFa === "دانشجو" || account.nameFa === "دانشجوی نمونه";
    if (needsSchedule || needsName) {
      account = {
        ...account,
        nameFa: needsName ? "کیان پاکروان" : account.nameFa,
        schedule: needsSchedule ? demoSchedule() : account.schedule,
      };
      saveAccount(account);
    }
  }
  return account;
}

export function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map((x) => Number(x));
  return (h || 0) * 60 + (m || 0);
}

export function formatHm(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Tehran local weekday as 0=شنبه … 6=جمعه, plus minutes since midnight. */
export function tehranClock(date = new Date()): { day: Weekday; minutes: number; label: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);

  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Sat";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);

  // en-GB short: Sat Sun Mon Tue Wed Thu Fri
  const map: Record<string, Weekday> = {
    Sat: 0,
    Sun: 1,
    Mon: 2,
    Tue: 3,
    Wed: 4,
    Thu: 5,
    Fri: 6,
  };
  const day = map[wd] ?? 0;
  return { day, minutes: hour * 60 + minute, label: DAY_LABELS[day] };
}

export type NextClassInfo = {
  entry: ScheduleEntry;
  status: "now" | "soon" | "later";
  minutesUntil: number;
  dayLabel: string;
};

/** Build a demo SMS body for a class reminder. */
export function buildClassReminderSms(account: StudentAccount, info: NextClassInfo): string {
  const when =
    info.status === "now"
      ? "الان"
      : info.minutesUntil < 60
        ? `${info.minutesUntil} دقیقه دیگر`
        : `${Math.floor(info.minutesUntil / 60)} ساعت دیگر`;
  return [
    `یادآوری کلاس VIP — ${account.nameFa}`,
    `${info.entry.title}`,
    `${info.dayLabel} ${info.entry.start}–${info.entry.end} (${when})`,
    `کلاس ${info.entry.roomCode}`,
    "— دمو دانشگاه آزاد مشهد",
  ].join("\n");
}

/** Next class from now (Tehran). Prefers an ongoing class, else the soonest upcoming. */
export function findNextClass(schedule: ScheduleEntry[], date = new Date()): NextClassInfo | null {
  if (!schedule.length) return null;
  const { day, minutes } = tehranClock(date);

  const scored: { entry: ScheduleEntry; absStart: number; status: NextClassInfo["status"]; until: number }[] = [];

  for (const entry of schedule) {
    const start = parseHm(entry.start);
    const end = parseHm(entry.end);
    let dayOffset = (entry.day - day + 7) % 7;
    // if today and already ended, push to next week
    if (dayOffset === 0 && minutes >= end) dayOffset = 7;
    const absStart = dayOffset * 24 * 60 + start;
    const nowAbs = minutes;
    let status: NextClassInfo["status"] = "later";
    let until = absStart - nowAbs;
    if (dayOffset === 0 && minutes >= start && minutes < end) {
      status = "now";
      until = 0;
    } else if (until <= 90) {
      status = "soon";
    }
    scored.push({ entry, absStart, status, until });
  }

  scored.sort((a, b) => {
    if (a.status === "now" && b.status !== "now") return -1;
    if (b.status === "now" && a.status !== "now") return 1;
    return a.absStart - b.absStart;
  });

  const best = scored[0];
  if (!best) return null;
  return {
    entry: best.entry,
    status: best.status,
    minutesUntil: Math.max(0, best.until),
    dayLabel: DAY_LABELS[best.entry.day],
  };
}

export function upsertScheduleEntry(account: StudentAccount, entry: Omit<ScheduleEntry, "id"> & { id?: string }): StudentAccount {
  const next = { ...account, schedule: [...account.schedule] };
  if (entry.id) {
    const i = next.schedule.findIndex((e) => e.id === entry.id);
    if (i >= 0) next.schedule[i] = entry as ScheduleEntry;
    else next.schedule.push({ ...entry, id: entry.id });
  } else {
    next.schedule.push({ ...entry, id: uid() });
  }
  next.schedule.sort((a, b) => a.day - b.day || parseHm(a.start) - parseHm(b.start));
  saveAccount(next);
  return next;
}

export function removeScheduleEntry(account: StudentAccount, id: string): StudentAccount {
  const next = { ...account, schedule: account.schedule.filter((e) => e.id !== id) };
  saveAccount(next);
  return next;
}

export function resetDemoSchedule(account: StudentAccount): StudentAccount {
  const next = { ...account, schedule: demoSchedule(), nameFa: "کیان پاکروان" };
  saveAccount(next);
  return next;
}
