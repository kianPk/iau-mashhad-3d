"use client";

import { useEffect, useState } from "react";
import {
  buildClassReminderSms,
  findNextClass,
  isVipActive,
  loadAccount,
  loadSession,
  normalizeVip,
} from "@/lib/studentSchedule";

type SmsPayload = {
  phone: string;
  body: string;
  key: string;
};

/** Fake SMS bubble for VIP class reminders (demo only). */
export function VipSmsToast() {
  const [sms, setSms] = useState<SmsPayload | null>(null);
  const [inAnim, setInAnim] = useState(false);

  useEffect(() => {
    const show = (payload: SmsPayload) => {
      setSms(payload);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setInAnim(true));
      });
      window.setTimeout(() => {
        setInAnim(false);
        window.setTimeout(() => setSms(null), 320);
      }, 6500);
    };

    const onManual = (ev: Event) => {
      const detail = (ev as CustomEvent<SmsPayload>).detail;
      if (!detail?.body) return;
      show(detail);
    };

    const maybeAuto = () => {
      const session = loadSession();
      if (!session) return;
      const acc = loadAccount(session.studentId);
      if (!acc || !isVipActive(acc)) return;
      const vip = normalizeVip(acc);
      if (!vip.phone) return;
      const next = findNextClass(acc.schedule);
      if (!next || (next.status !== "now" && next.status !== "soon")) return;
      const key = `sms-${next.entry.id}-${next.entry.day}-${next.entry.start}`;
      try {
        if (sessionStorage.getItem(key) === "1") return;
        sessionStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
      show({
        phone: vip.phone,
        body: buildClassReminderSms(acc, next),
        key,
      });
    };

    window.addEventListener("iau-vip-sms", onManual as EventListener);
    window.addEventListener("iau-student-changed", maybeAuto);
    const t = window.setTimeout(maybeAuto, 900);
    return () => {
      window.removeEventListener("iau-vip-sms", onManual as EventListener);
      window.removeEventListener("iau-student-changed", maybeAuto);
      window.clearTimeout(t);
    };
  }, []);

  if (!sms) return null;

  return (
    <div className={`vip-sms-toast ${inAnim ? "is-in" : ""}`} role="status" aria-live="polite">
      <div className="vip-sms-card">
        <div className="vip-sms-head">
          <span className="vip-sms-app">پیامک VIP</span>
          <span className="vip-sms-demo">دمو</span>
        </div>
        <p className="vip-sms-to" dir="ltr">
          به {sms.phone}
        </p>
        <pre className="vip-sms-body">{sms.body}</pre>
      </div>
    </div>
  );
}

export function dispatchVipSms(phone: string, body: string) {
  window.dispatchEvent(
    new CustomEvent("iau-vip-sms", {
      detail: { phone, body, key: `manual-${Date.now()}` },
    }),
  );
}
