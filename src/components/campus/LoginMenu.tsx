"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { allRooms } from "@/lib/campusData";
import {
  clearSession,
  DAY_LABELS,
  DEMO_NATIONAL_ID,
  DEMO_STUDENT_ID,
  isDemoCredentials,
  loadAccount,
  loadSession,
  loginStudent,
  removeScheduleEntry,
  resetDemoSchedule,
  type ScheduleEntry,
  type StudentAccount,
  type Weekday,
  upsertScheduleEntry,
} from "@/lib/studentSchedule";

function notifyStudentChanged() {
  window.dispatchEvent(new Event("iau-student-changed"));
}

const classroomOptions = allRooms
  .filter((r) => r.kind === "classroom" || r.kind === "lab" || r.kind === "hall")
  .slice()
  .sort((a, b) => a.code.localeCompare(b.code, "en"));

/** Compact hamburger → floating glass student login + schedule. */
export function LoginMenu() {
  const [open, setOpen] = useState(false);
  const [animIn, setAnimIn] = useState(false);
  const [nationalId, setNationalId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [focusField, setFocusField] = useState<"nid" | "sid" | null>(null);
  const [typingField, setTypingField] = useState<"nid" | "sid" | null>(null);
  const [account, setAccount] = useState<StudentAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"info" | "schedule" | "add">("info");
  const typingTimer = useRef<number | null>(null);

  const [title, setTitle] = useState("");
  const [day, setDay] = useState<Weekday>(0);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("09:30");
  const [roomId, setRoomId] = useState(classroomOptions[0]?.id || "");

  useEffect(() => {
    const session = loadSession();
    if (!session) return;
    setAccount(loadAccount(session.studentId));
  }, []);

  useEffect(() => {
    if (!open) {
      setAnimIn(false);
      return;
    }
    const id = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setAnimIn(true));
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  const close = () => {
    setAnimIn(false);
    setFocusField(null);
    window.setTimeout(() => setOpen(false), 320);
  };

  const pulseTyping = (field: "nid" | "sid") => {
    setTypingField(field);
    if (typingTimer.current != null) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => setTypingField(null), 180);
  };

  const grouped = useMemo(() => {
    if (!account) return [] as { day: Weekday; items: ScheduleEntry[] }[];
    return DAY_LABELS.map((_, d) => ({
      day: d as Weekday,
      items: account.schedule.filter((e) => e.day === d),
    })).filter((g) => g.items.length > 0);
  }, [account]);

  const login = (e: FormEvent) => {
    e.preventDefault();
    const nid = nationalId.replace(/\D/g, "");
    const sid = studentId.trim();
    if (nid.length !== 10) {
      setError("کد ملی باید ۱۰ رقم باشد");
      return;
    }
    if (sid.length < 6) {
      setError("شماره دانشجویی را کامل وارد کنید");
      return;
    }
    const next = loginStudent(nid, sid);
    setAccount(next);
    setError(null);
    setTab("info");
    notifyStudentChanged();
    // Close the login window after successful login — next-class toast shows instead
    close();
  };

  const fillDemo = () => {
    setNationalId(DEMO_NATIONAL_ID);
    setStudentId(DEMO_STUDENT_ID);
    setError(null);
  };

  const logout = () => {
    clearSession();
    setAccount(null);
    setNationalId("");
    setStudentId("");
    setTab("info");
    notifyStudentChanged();
    close();
  };

  const addClass = (e: FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const room = classroomOptions.find((r) => r.id === roomId);
    if (!title.trim()) {
      setError("نام درس را بنویسید");
      return;
    }
    if (!room) {
      setError("کلاس را انتخاب کنید");
      return;
    }
    const next = upsertScheduleEntry(account, {
      title: title.trim(),
      day,
      start,
      end,
      buildingId: room.buildingId,
      roomId: room.id,
      roomCode: room.code,
    });
    setAccount(next);
    setTitle("");
    setError(null);
    setTab("schedule");
    notifyStudentChanged();
  };

  const removeClass = (id: string) => {
    if (!account) return;
    const next = removeScheduleEntry(account, id);
    setAccount(next);
    notifyStudentChanged();
  };

  const reloadDemo = () => {
    if (!account || !isDemoCredentials(account.nationalId, account.studentId)) return;
    const next = resetDemoSchedule(account);
    setAccount(next);
    notifyStudentChanged();
  };

  return (
    <div className="login-menu">
      <button
        type="button"
        className={`login-burger ${open ? "is-open" : ""} ${account ? "is-in" : ""}`}
        aria-label={account ? "حساب دانشجویی" : "ورود دانشجو"}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span />
        <span />
        <span />
      </button>

      {open && (
        <>
          <button type="button" className={`login-backdrop ${animIn ? "is-in" : ""}`} aria-label="بستن" onClick={close} />
          <div
            className={`login-sheet login-sheet-wide ${animIn ? "is-in" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="ورود دانشجو"
          >
            <div className="login-sheet-glass">
              <div className="login-sheet-orb" aria-hidden />
              <div className="login-sheet-head">
                <div className="login-sheet-titles">
                  <span className="login-kicker">{account ? account.nameFa : "پردیس قاسم‌آباد"}</span>
                  <strong>{account ? "حساب دانشجو" : "ورود دانشجو"}</strong>
                </div>
                <button type="button" className="login-close" onClick={close} aria-label="بستن">
                  ×
                </button>
              </div>

              {account ? (
                <>
                  <div className="login-tabs" role="tablist">
                    <button type="button" className={tab === "info" ? "is-on" : ""} onClick={() => setTab("info")}>
                      حساب
                    </button>
                    <button type="button" className={tab === "schedule" ? "is-on" : ""} onClick={() => setTab("schedule")}>
                      برنامه
                    </button>
                    <button type="button" className={tab === "add" ? "is-on" : ""} onClick={() => setTab("add")}>
                      افزودن کلاس
                    </button>
                  </div>

                  {tab === "info" && (
                    <div className="login-session">
                      <div className="login-session-row" style={{ animationDelay: "80ms" }}>
                        <span>شماره دانشجویی</span>
                        <strong>{account.studentId}</strong>
                      </div>
                      <div className="login-session-row" style={{ animationDelay: "140ms" }}>
                        <span>کد ملی</span>
                        <strong>
                          {account.nationalId.slice(0, 3)}****{account.nationalId.slice(-3)}
                        </strong>
                      </div>
                      <p className="login-hint">
                        کلاس‌های هفته را در تب «برنامه» ببینید. با باز شدن سایت، کلاس بعدی بالا شناور می‌شود.
                      </p>
                      {isDemoCredentials(account.nationalId, account.studentId) && (
                        <button type="button" className="login-secondary" onClick={reloadDemo}>
                          بازنشانی برنامه نمونه
                        </button>
                      )}
                      <button type="button" className="login-logout" onClick={logout}>
                        خروج از حساب
                      </button>
                    </div>
                  )}

                  {tab === "schedule" && (
                    <div className="schedule-list">
                      {grouped.length === 0 && (
                        <p className="login-hint">هنوز کلاسی ثبت نشده — از «افزودن کلاس» شروع کنید.</p>
                      )}
                      {grouped.map((g) => (
                        <div key={g.day} className="schedule-day">
                          <h4>{DAY_LABELS[g.day]}</h4>
                          <ul>
                            {g.items.map((item) => (
                              <li key={item.id}>
                                <div>
                                  <strong>{item.title}</strong>
                                  <span>
                                    {item.start}–{item.end} · کلاس {item.roomCode}
                                  </span>
                                </div>
                                <button type="button" className="schedule-del" onClick={() => removeClass(item.id)} aria-label="حذف">
                                  حذف
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}

                  {tab === "add" && (
                    <form className="login-form schedule-form" onSubmit={addClass}>
                      <label className="login-field has-value is-focus" style={{ animationDelay: "40ms" }}>
                        <span className="login-field-label">نام درس</span>
                        <div className="login-field-box">
                          <input
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="مثلاً مدارهای الکتریکی"
                            style={{ direction: "rtl", textAlign: "right", letterSpacing: 0 }}
                          />
                          <i className="login-field-line" aria-hidden />
                        </div>
                      </label>
                      <div className="schedule-grid">
                        <label>
                          روز
                          <select value={day} onChange={(e) => setDay(Number(e.target.value) as Weekday)}>
                            {DAY_LABELS.map((label, i) => (
                              <option key={label} value={i}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          شروع
                          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
                        </label>
                        <label>
                          پایان
                          <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
                        </label>
                      </div>
                      <label>
                        کلاس / مکان
                        <select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                          {classroomOptions.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.code} — {r.nameFa}
                            </option>
                          ))}
                        </select>
                      </label>
                      {error && <p className="login-error">{error}</p>}
                      <button type="submit" className="login-submit" style={{ animationDelay: "80ms" }}>
                        ذخیره کلاس
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <form className="login-form" onSubmit={login}>
                  <label
                    className={`login-field ${focusField === "nid" ? "is-focus" : ""} ${typingField === "nid" ? "is-typing" : ""} ${nationalId ? "has-value" : ""}`}
                    style={{ animationDelay: "70ms" }}
                  >
                    <span className="login-field-label">کد ملی</span>
                    <div className="login-field-box">
                      <input
                        inputMode="numeric"
                        autoComplete="username"
                        maxLength={10}
                        value={nationalId}
                        onFocus={() => setFocusField("nid")}
                        onBlur={() => setFocusField((f) => (f === "nid" ? null : f))}
                        onChange={(e) => {
                          setNationalId(e.target.value.replace(/\D/g, "").slice(0, 10));
                          pulseTyping("nid");
                          setError(null);
                        }}
                        placeholder="۰۰۱۲۳۴۵۶۷۸"
                      />
                      <i className="login-field-line" aria-hidden />
                      <i className="login-field-glow" aria-hidden />
                    </div>
                  </label>

                  <label
                    className={`login-field ${focusField === "sid" ? "is-focus" : ""} ${typingField === "sid" ? "is-typing" : ""} ${studentId ? "has-value" : ""}`}
                    style={{ animationDelay: "140ms" }}
                  >
                    <span className="login-field-label">شماره دانشجویی</span>
                    <div className="login-field-box">
                      <input
                        inputMode="numeric"
                        autoComplete="off"
                        value={studentId}
                        onFocus={() => setFocusField("sid")}
                        onBlur={() => setFocusField((f) => (f === "sid" ? null : f))}
                        onChange={(e) => {
                          setStudentId(e.target.value.trim());
                          pulseTyping("sid");
                          setError(null);
                        }}
                        placeholder="مثلاً ۱۴۰۱۲۳۴۵۶"
                      />
                      <i className="login-field-line" aria-hidden />
                      <i className="login-field-glow" aria-hidden />
                    </div>
                  </label>

                  {error && <p className="login-error">{error}</p>}

                  <button type="submit" className="login-submit" style={{ animationDelay: "210ms" }}>
                    ورود به نقشه
                  </button>
                  <button type="button" className="login-demo" onClick={fillDemo}>
                    پر کردن حساب نمونه نمایشی
                  </button>
                  <p className="login-hint login-demo-hint">
                    نمونه: کد ملی <b dir="ltr">{DEMO_NATIONAL_ID}</b> · دانشجویی <b dir="ltr">{DEMO_STUDENT_ID}</b>
                  </p>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
