"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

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

/** Compact hamburger → floating glass student login. */
export function LoginMenu() {
  const [open, setOpen] = useState(false);
  const [animIn, setAnimIn] = useState(false);
  const [nationalId, setNationalId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [focusField, setFocusField] = useState<"nid" | "sid" | null>(null);
  const [typingField, setTypingField] = useState<"nid" | "sid" | null>(null);
  const [session, setSession] = useState<StudentSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const typingTimer = useRef<number | null>(null);

  useEffect(() => {
    setSession(loadSession());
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
        <>
          {/* Transparent click-away only — never a tinted box over the search bar */}
          <button type="button" className={`login-backdrop ${animIn ? "is-in" : ""}`} aria-label="بستن" onClick={close} />
          <div
            className={`login-sheet ${animIn ? "is-in" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="ورود دانشجو"
          >
            <div className="login-sheet-glass">
              <div className="login-sheet-orb" aria-hidden />
              <div className="login-sheet-head">
                <div className="login-sheet-titles">
                  <span className="login-kicker">{session ? "دانشگاه آزاد مشهد" : "پردیس قاسم‌آباد"}</span>
                  <strong>{session ? "حساب شما" : "ورود دانشجو"}</strong>
                </div>
                <button type="button" className="login-close" onClick={close} aria-label="بستن">
                  ×
                </button>
              </div>

              {session ? (
                <div className="login-session">
                  <div className="login-session-row" style={{ animationDelay: "80ms" }}>
                    <span>شماره دانشجویی</span>
                    <strong>{session.studentId}</strong>
                  </div>
                  <div className="login-session-row" style={{ animationDelay: "140ms" }}>
                    <span>کد ملی</span>
                    <strong>
                      {session.nationalId.slice(0, 3)}****{session.nationalId.slice(-3)}
                    </strong>
                  </div>
                  <button type="button" className="login-logout" onClick={logout}>
                    خروج از حساب
                  </button>
                </div>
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
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
