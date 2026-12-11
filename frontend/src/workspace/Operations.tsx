import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import jsQR from "jsqr";
import {
  Form,
  Panel,
  Load,
  Tabs,
  Range,
  Performance,
  Metrics,
  download,
  stamp,
  today,
  useData,
  useActions,
} from "./common";
import { apiFetch } from "../api";

function read(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1250 / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(source, 0, 0, canvas.width, canvas.height);
  return jsQR(
    c.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  )?.data;
}
function Scan({ post }: any) {
  const video = useRef<HTMLVideoElement>(null),
    [live, set] = useState(false);
  const [value, code] = useState("");
  useEffect(() => {
    if (!live) return;
    let stream: MediaStream | undefined,
      active = true,
      timer = 0;
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (!active) {
          stream.getTracks().forEach((x) => x.stop());
          return;
        }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        if (!active) return;
        timer = window.setInterval(() => {
          if (!v.videoWidth) return;
          const result = read(v, v.videoWidth, v.videoHeight);
          if (result) {
            code(result);
            set(false);
          }
        }, 330);
      } catch {
        set(false);
        toast.error(
          "Camera unavailable. Select a QR image or paste the ticket code.",
        );
      }
    }
    start();
    return () => {
      active = false;
      clearInterval(timer);
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, [live]);
  return (
    <Panel title="Scan an appointment">
      <p className="sub">
        Scan or paste a signed ticket code. Confirm check-in after reviewing the
        scan.
      </p>
      <div className="line">
        <button className="alt" onClick={() => set(!live)}>
          {live ? "Stop camera" : "Use camera"}
        </button>
        <label>
          Read a QR image
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const img = await createImageBitmap(file);
                const result = read(img, img.width, img.height);
                img.close();
                if (!result) throw Error();
                code(result);
              } catch {
                code("");
                toast.error("Could not read a QR code. Try a closer crop.");
              }
            }}
          />
        </label>
      </div>
      {live && <video ref={video} muted playsInline />}
      <Form
        submit={async () => {
          if (await post("scan", { code: value })) {
            code("");
            set(false);
          }
        }}
      >
        <input
          placeholder="Ticket code"
          value={value}
          onChange={(e) => code(e.target.value)}
          required
        />
        <button>Confirm check-in</button>
      </Form>
    </Panel>
  );
}
function Ticket({ b, d, post, load }: any) {
  const status = async (s: string) => {
    try {
      await apiFetch("/api/counter/queue/" + b.id + "/status/", {
        method: "POST",
        body: { status: s },
      });
      await load();
      toast.success(b.token_number + " • " + s);
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  return (
    <div className="row">
      <div className="spread">
        <div>
          <small>
            {b.appointment_time} · {b.assigned || "Shared queue"}{" "}
            {b.walkin ? "· Walk-in" : ""}
          </small>
          <h3>
            {b.token_number} · {b.visitor_name}
          </h3>
          <p>
            {b.service_name} · {b.visitor_phone}
          </p>
        </div>
        <div>
          <span className="tag">{b.status.replace("_", " ")}</span>{" "}
          <span className={"tag " + (b.approval === "pending" ? "warn" : "")}>
            {b.approval}
          </span>
        </div>
      </div>
      {b.emergency && <div className="tag warn">Emergency · {b.emergency}</div>}
      {b.notes && <p className="sub">{b.notes}</p>}
      {b.documents.map((f: any) => (
        <button
          className="alt mt-2 mr-2"
          key={f.id}
          onClick={() => download("document/" + f.id + "/", f.name)}
        >
          ↓ {f.name}
        </button>
      ))}
      <div className="line">
        {b.approval === "pending" && b.status === "booked" && (
          <button onClick={() => post("approve", { id: b.id })}>Approve</button>
        )}
        {d.day === today() &&
          b.allowed_actions.map((s: string) => (
            <button
              className={s === "no_show" ? "alt" : ""}
              key={s}
              onClick={() => {
                if (s !== "no_show" || confirm("Mark this visitor absent?"))
                  status(s);
              }}
            >
              {
                (
                  {
                    checked_in: "Check in",
                    serving: "Call visitor",
                    served: "Finish service",
                    no_show: "No show",
                  } as any
                )[s]
              }
            </button>
          ))}
      </div>
      {["booked", "checked_in"].includes(b.status) && (
        <details>
          <summary>
            Priority, transfer {b.status === "booked" ? "or rejection" : ""}
          </summary>
          {b.emergency ? (
            <button
              className="alt"
              onClick={() => post("standard", { id: b.id })}
            >
              Clear priority
            </button>
          ) : (
            <Form submit={(v: any) => post("priority", { ...v, id: b.id })}>
              <input
                name="reason"
                required
                placeholder="Emergency reason"
                maxLength={240}
              />
              <button>Prioritize</button>
            </Form>
          )}
          {d.peers.length ? (
            <Form submit={(v: any) => post("transfer", { ...v, id: b.id })}>
              <select name="counter" aria-label="Target counter">
                {d.peers.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.counter_name} · {c.user__username} · {c.state}
                  </option>
                ))}
              </select>
              <button>Transfer</button>
            </Form>
          ) : (
            <small>No second counter in this branch and department.</small>
          )}
          {b.status === "booked" && (
            <Form
              submit={(v: any) =>
                confirm("Reject this booking and release its seat?") &&
                post("reject", { ...v, id: b.id })
              }
            >
              <input
                required
                name="reason"
                placeholder="Reason for rejection"
                maxLength={240}
              />
              <button className="danger">Reject booking</button>
            </Form>
          )}
        </details>
      )}
    </div>
  );
}
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export default function Operations() {
  const [tab, choose] = useState(0),
    [day, onDay] = useState(today()),
    [span, onSpan] = useState("day");
  const params = "?date=" + day + "&span=" + span;
  const { data: d, error, load } = useData("/api/operations/" + params, 5000);
  const { post, busy } = useActions("operations", load);
  if (!d) return <Load error={error} load={load} />;
  const open = d.state === "open";
  const pending = d.pending_requests || [];

  return (
    <div className="desk">
      <div className="spread">
        <div>
          <small>
            {d.branch} / {d.department} / {d.counter}
          </small>
          <h1>Counter operations</h1>
        </div>
        <Link className="btn alt" to="/counter">
          Dashboard ↗
        </Link>
      </div>
      <Panel>
        <div className="spread">
          <div>
            <span className={"tag " + (!open ? "warn" : "")}>
              {d.state.toUpperCase()}
            </span>{" "}
            <small>Clock in before checking in or calling visitors.</small>
          </div>
          <div className="line">
            {!open && (
              <button
                disabled={busy}
                onClick={() => post("shift", { state: "open" })}
              >
                {d.state === "break" ? "Resume" : "Clock in"}
              </button>
            )}
            {open && (
              <button
                className="alt"
                onClick={() => post("shift", { state: "break" })}
              >
                Start break
              </button>
            )}
            {d.state !== "offline" && (
              <button
                className="alt"
                onClick={() => post("shift", { state: "offline" })}
              >
                Clock out
              </button>
            )}
          </div>
        </div>
      </Panel>
      <Tabs
        tab={tab}
        choose={choose}
        values={[
          "Queue & approvals",
          "Scan & walk-ins",
          "Schedule",
          "Reports & attendance",
        ]}
      />
      {error && <p role="alert">{error}</p>}
      {tab === 0 && (
        <>
          <div className="spread">
            <div className="line">
              <input
                type="date"
                aria-label="Queue date"
                value={day}
                onChange={(e) => e.target.value && onDay(e.target.value)}
              />
              <button
                className="alt"
                onClick={() => {
                  onDay(today());
                  load();
                }}
              >
                Today
              </button>
              <button className="alt" onClick={load}>
                Refresh
              </button>
            </div>
            <button
              disabled={day !== today() || !open || busy}
              onClick={() => post("next")}
            >
              Call next automatically →
            </button>
          </div>
          <Metrics
            items={[
              ["Awaiting approval", pending.length],
              [
                "Checked in",
                d.queue.filter((x: any) => x.status === "checked_in").length,
              ],
              [
                "Serving",
                d.queue.filter((x: any) => x.status === "serving").length,
              ],
              [
                "Served",
                d.queue.filter((x: any) => x.status === "served").length,
              ],
            ]}
          />
          <Panel title="Pending Booking Requests · All dates">
            {!pending.length && <p className="focus">No pending requests.</p>}
            {pending.map((b: any) => (
              <div className="row" key={b.id}>
                <p><strong>{b.token_number} · {b.service_name}</strong></p>
                <p>{b.visitor_name} · {b.appointment_date} · {b.appointment_time}</p>
                <div className="line">
                  <button disabled={busy} onClick={() => post("approve", { id: b.id })}>Accept booking</button>
                  <button className="alt" onClick={() => onDay(b.appointment_date)}>View appointment date</button>
                </div>
              </div>
            ))}
          </Panel>
          <Panel title={"Appointments · " + d.day}>
            <label className="focus">
              <span>
                <input
                  type="checkbox"
                  checked={d.auto_call}
                  disabled={!open || busy}
                  onChange={(e) => post("auto", { enabled: e.target.checked })}
                />{" "}
                Hands-free calling · Automatically call the next checked-in
                visitor whenever this counter is free. Resets at clock-out.
              </span>
            </label>
            <p className="sub">
              Call next selects a checked-in visitor by emergency priority,
              appointment time and token. Each counter serves one visitor at a
              time.
            </p>
            {!d.queue.length && (
              <p className="focus">No appointments for this date.</p>
            )}
            {d.queue.map((b: any) => (
              <Ticket key={b.id} {...{ b, d, post, load }} />
            ))}
          </Panel>
        </>
      )}
      {tab === 1 && (
        <div className="split">
          <Scan post={post} />
          <Panel title="Walk-in token">
            <p className="sub">For today · {today()} · IST</p>
            <Form submit={(v: any) => post("walkin", v)}>
              <label>
                Service
                <select required name="service">
                  <option value="">Select service</option>
                  {d.services.map((x: any) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Slot
                <select name="slot">
                  {d.slots.map((x: string) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <input required placeholder="Visitor name" name="name" />
              <input
                required
                placeholder="10-digit phone"
                name="phone"
                pattern="[0-9]{10}"
              />
              <button disabled={!open}>Issue token</button>
            </Form>
          </Panel>
        </div>
      )}
      {tab === 2 && (
        <>
          <Panel title="Weekly working hours">
            <p className="sub">
              Applies to new bookings for this department at {d.branch}. Choose
              hours within the eight daily slot times. Existing bookings remain
              in the queue.
            </p>
            {days.map((day, i) => {
              const h = d.hours.find((x: any) => x.weekday === i);
              return (
                <div className="row" key={i}>
                  <Form
                    submit={async (v: any) => {
                      await post("hours", {
                        ...v,
                        weekday: i,
                        closed: !!v.closed,
                      });
                    }}
                  >
                    <strong style={{ width: 100 }}>{day}</strong>
                    <input
                      type="time"
                      required
                      name="start"
                      aria-label={day + " opening"}
                      defaultValue={h?.start.slice(0, 5) || "09:00"}
                    />
                    <input
                      required
                      name="end"
                      aria-label={day + " closing"}
                      type="time"
                      defaultValue={h?.end.slice(0, 5) || "18:00"}
                    />
                    <label>
                      <span>
                        <input
                          type="checkbox"
                          name="closed"
                          defaultChecked={!!h?.closed}
                        />{" "}
                        Closed
                      </span>
                    </label>
                    <button className="alt">Save hours</button>
                  </Form>
                </div>
              );
            })}
          </Panel>
          <Panel title="Holidays">
            <Form submit={(v: any) => post("holiday", v)}>
              <input
                required
                type="date"
                aria-label="Holiday date"
                min={today()}
                name="day"
              />
              <input required name="reason" placeholder="Holiday name" />
              <button>Add holiday</button>
            </Form>
            {d.holidays.map((x: any) => (
              <div className="spread row" key={x.id}>
                {x.day} · {x.reason}
                <button
                  className="alt"
                  onClick={() => post("reopen", { id: x.id })}
                >
                  Remove
                </button>
              </div>
            ))}
          </Panel>
        </>
      )}
      {tab === 3 && (
        <>
          <div className="spread">
            <Range {...{ day, span, onDay, onSpan }} />
            <button
              onClick={() =>
                download(
                  "operations/report/" + params,
                  "QueueWise-" + span + "-" + day + ".csv",
                )
              }
            >
              ↓ Download CSV
            </button>
          </div>
          <Panel title="Counter performance">
            <Performance rows={d.performance} />
            <small>
              Active minutes exclude breaks. Shifts are grouped by their start
              date, weeks begin Monday.
            </small>
          </Panel>
          <Panel title="My attendance">
            {!d.attendance.length && <p>No shifts in this period.</p>}
            {d.attendance.map((s: any) => (
              <div className="row" key={s.id}>
                {stamp(s.start)} →{" "}
                {s.end ? stamp(s.end) : s.pause ? "On break" : "Active"} ·{" "}
                {Math.floor(s.break_seconds / 60)} completed break minutes
              </div>
            ))}
          </Panel>
        </>
      )}
    </div>
  );
}
