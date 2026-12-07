"use client";

import { useEffect, useState, type FormEvent } from "react";

type StudentSession = {
  nationalId: string;
  studentId: string;
  name?: string;
};

const STORAGE_KEY = "iau-mashhad-student";

function loadSession(): StudentSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudentSession;
    if (!parsed?.nationalId || !parsed?.studentId) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Compact hamburger → student login (کد ملی + شماره دانشجویی). */
export function LoginMenu() {
  const [open, setOpen] = useState(false);
  const [animIn, setAnimIn] = useState(false);
  const [nationalId, setNationalId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [session, setSession] = useState<StudentSession | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSession(loadSession());
  }, []);

  useEffect(() => {
    if (!open) {
      setAnimIn(false);
      return;
    }
    const id = window.requestAnimationFrame(() => setAnimIn(true));
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  const close = () => {
    setAnimIn(false);
    window.setTimeout(() => setOpen(false), 200);
  };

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
    const next: StudentSession = { nationalId: nid, studentId: sid };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
    setError(null);
    close();
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
    setNationalId("");
    setStudentId("");
    close();
  };

  return (
    <div className="login-menu">
      <button
        type="button"
        className={`login-burger ${open ? "is-open" : ""} ${session ? "is-in" : ""}`}
        aria-label={session ? "حساب دانشجویی" : "ورود دانشجو"}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span />
        <span />
        <span />
      </button>

      {open && (
        <div className={`login-sheet ${animIn ? "is-in" : ""}`} role="dialog" aria-label="ورود دانشجو">
          <div className="login-sheet-glass">
            <div className="login-sheet-head">
              <strong>{session ? "حساب شما" : "ورود دانشجو"}</strong>
              <button type="button" className="icon-btn" onClick={close} aria-label="بستن">
                ×
              </button>
            </div>

            {session ? (
              <div className="login-session">
                <p>
                  شماره دانشجویی
                  <strong>{session.studentId}</strong>
                </p>
                <p>
                  کد ملی
                  <strong>
                    {session.nationalId.slice(0, 3)}****{session.nationalId.slice(-3)}
                  </strong>
                </p>
                <button type="button" className="ghost-btn" onClick={logout}>
                  خروج
                </button>
              </div>
            ) : (
              <form className="login-form" onSubmit={login}>
                <label>
                  کد ملی
                  <input
                    inputMode="numeric"
                    autoComplete="username"
                    maxLength={10}
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="۰۰۱۲۳۴۵۶۷۸"
                  />
                </label>
                <label>
                  شماره دانشجویی
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value.trim())}
                    placeholder="مثلاً ۱۴۰۱۲۳۴۵۶"
                  />
                </label>
                {error && <p className="login-error">{error}</p>}
                <button type="submit" className="primary-btn">
                  ورود
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
