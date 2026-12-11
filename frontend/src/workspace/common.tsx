import { FiBell, FiX, FiCheckCircle, FiCalendar, FiClock, FiAlertCircle, FiCheck, FiArrowRight } from "react-icons/fi";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { apiFetch } from "../api";
import { useAuth } from "../context/AuthContext";
import { getLocalDateString } from "../utils/date";
import "./desk.css";

export const today = () => getLocalDateString();
export const stamp = (x: string) =>
  new Date(x).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
export const rupees = (x: any) =>
  Number(x).toLocaleString("en-IN", { style: "currency", currency: "INR" });
export function useData(url: string, interval = 0) {
  const [data, set] = useState<any>(null),
    [error, err] = useState("");
  const turn = useRef(0);
  const load = useCallback(async () => {
    const n = ++turn.current;
    try {
      const x = await apiFetch(url);
      if (n === turn.current) {
        set(x);
        err("");
      }
    } catch (e: any) {
      if (n === turn.current) err(e.message);
    }
  }, [url]);
  useEffect(() => {
    load();
    if (interval) {
      const timer = setInterval(load, interval);
      return () => clearInterval(timer);
    }
  }, [load, interval]);
  return { data, error, load };
}
export function useActions(base: string, load: () => any) {
  const [busy, set] = useState(false);
  async function post(action: string, body: any = {}) {
    if (busy) return false;
    set(true);
    try {
      const res = await apiFetch<any>("/api/" + base + "/" + action + "/", {
        method: "POST",
        body,
      });
      toast.success(res?.message || "✓");
      await load();
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    } finally {
      set(false);
    }
  }
  return { post, busy };
}
export async function download(path: string, name: string) {
  try {
    const blob = await apiFetch<Blob>("/api/" + path, { binary: true });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch (e: any) {
    toast.error(e.message);
  }
}
export function Form({ submit, children, className = "line" }: any) {
  const [busy, set] = useState(false);
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        set(true);
        const f = e.currentTarget;
        try {
          if (await submit(Object.fromEntries(new FormData(f)), f)) f.reset();
        } catch (err: any) {
          toast.error(err.message);
        } finally {
          set(false);
        }
      }}
    >
      <fieldset disabled={busy}>{children}</fieldset>
    </form>
  );
}
export function Panel({ title, children }: any) {
  return (
    <section className="panel">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
export function Tabs({ values, tab, choose }: any) {
  return (
    <div className="tabs">
      {values.map((x: string, i: number) => (
        <button
          type="button"
          key={x}
          aria-pressed={i === tab}
          onClick={() => choose(i)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
export function Load({ error, load }: any) {
  return (
    <div className="desk">
      <Panel title={error || "Loading…"}>
        {error && <button onClick={load}>Retry</button>}
      </Panel>
    </div>
  );
}
export function Metrics({ items }: any) {
  return (
    <div className="metrics">
      {items.map(([key, val]: any) => (
        <div key={key}>
          <small>{key}</small>
          <strong>{val}</strong>
        </div>
      ))}
    </div>
  );
}
export function Range({ day, span, onDay, onSpan }: any) {
  return (
    <div className="line">
      <input
        type="date"
        aria-label="Reporting date"
        value={day}
        onChange={(e) => e.target.value && onDay(e.target.value)}
      />
      <select
        aria-label="Period"
        value={span}
        onChange={(e) => onSpan(e.target.value)}
      >
        <option value="day">Daily</option>
        <option value="week">Weekly</option>
        <option value="month">Monthly</option>
      </select>
    </div>
  );
}
export function Performance({ rows }: any) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "Staff",
              "Branch",
              "Counter",
              "State",
              "Shifts",
              "Active min",
              "Break min",
              "Served",
              "Served fees",
            ].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((x: any) => (
            <tr key={x.name}>
              {[
                x.name,
                x.branch,
                x.counter,
                x.state,
                x.shifts,
                x.active_minutes,
                x.break_minutes,
                x.served,
                rupees(x.fees),
              ].map((v, i) => (
                <td key={i}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Alerts() {
  const { user } = useAuth();
  return user ? <Bell key={user.id} /> : null;
}
function Bell() {
  const { user } = useAuth();
  const { data, load, error } = useData("/api/inbox/", 5000);
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    const previous = last.current;
    if (previous !== null) {
      for (const n of [...data.items].reverse()) {
        if (n.id > previous && !n.read) toast(n.message, { duration: 6000 });
      }
    }
    last.current = Math.max(previous || 0, data.items[0]?.id || 0);
  }, [data]);
  useEffect(() => {
    if (!expanded) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setExpanded(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setExpanded(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [expanded]);
  const unread = data?.unread || 0;
  const items = (data?.items || []).filter((n: any) => filter === "all" || !n.read);
  async function markRead() {
    if (busy) return;
    setBusy(true);
    try { await apiFetch("/api/desk/read/", {method: "POST", body: {}}); await load(); }
    catch (e: any) { toast.error(e.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="qw-notice-anchor" ref={root}>
      <button ref={trigger} type="button" className="qw-alert qw-glass-btn-secondary" onClick={() => { setExpanded(v => !v); if (!expanded) void load(); }} aria-expanded={expanded} aria-controls="qw-notice-panel" aria-label={`Notifications, ${unread} unread`}>
        <FiBell size={20}/>{unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}
      </button>
      {expanded && <section id="qw-notice-panel" className="qw-notice-panel" aria-label="Notification center">
        <header className="qw-notice-head">
          <span className="qw-notice-icon booking"><FiBell size={22}/></span>
          <div className="qw-notice-heading"><h2>Notifications</h2><p>{!data ? "Your latest updates" : unread ? `${unread} unread notification${unread === 1 ? "" : "s"}` : "You're all caught up"}</p></div>
          <button type="button" className="qw-notice-close" aria-label="Close notifications" onClick={() => {setExpanded(false); trigger.current?.focus();}}><FiX size={20}/></button>
        </header>
        <div className="qw-notice-tabs" role="group" aria-label="Filter notifications">
          <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All notifications</button>
          <button type="button" aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>Unread ({unread})</button>
        </div>
        <div className="qw-notice-toolbar"><span>RECENT ACTIVITY</span><button type="button" disabled={!unread || busy} onClick={markRead}><FiCheck/> {busy ? "Updating…" : "Mark all as read"}</button></div>
        <div className="qw-notice-list" aria-live="polite">
          {error && <div className="qw-notice-empty">Unable to refresh notifications. <button type="button" onClick={load}>Retry</button></div>}
          {!data && !error && <div className="qw-notice-empty">Loading notifications…</div>}
          {data && !items.length && <div className="qw-notice-empty"><FiBell size={30}/><strong>{filter === "unread" ? "No unread notifications" : "No notifications yet"}</strong><span>New updates will appear here.</span></div>}
          {items.map((n: any) => {
            const message = String(n.message || "");
            const kind = /reject|cancel|expired/i.test(message) ? "warning" : /approv|confirm|accepted/i.test(message) ? "success" : /reminder|tomorrow/i.test(message) ? "reminder" : "booking";
            const Icon = kind === "warning" ? FiAlertCircle : kind === "success" ? FiCheckCircle : kind === "reminder" ? FiClock : FiCalendar;
            const title = /new booking/i.test(message) ? "New booking received" : /approv|accepted/i.test(message) ? "Booking approved" : kind === "warning" ? "Booking update" : kind === "reminder" ? "Reminder" : "Notification";
            return <article key={n.id} className={`qw-notice-item ${n.read ? "" : "unread"}`}><span className={`qw-notice-icon ${kind}`}><Icon size={19}/></span><div className="qw-notice-copy"><strong>{title}</strong><p>{message}</p><time dateTime={n.created}>{stamp(n.created)}</time></div>{!n.read && <span className="qw-notice-dot" aria-label="Unread"/>}</article>;
          })}
        </div>
        <Link className="qw-notice-footer" onClick={() => setExpanded(false)} to={user?.is_staff_member ? "/operations" : "/desk?view=inbox"}>{user?.is_staff_member ? "Open booking requests" : "View my notifications"}<FiArrowRight/></Link>
      </section>}
    </div>
  );
}
