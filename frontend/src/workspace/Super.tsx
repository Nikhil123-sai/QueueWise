import { useState } from "react";
import { Navigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { apiFetch, clearTokens } from "../api";
import {
  Form,
  Panel,
  Tabs,
  Load,
  Performance,
  Range,
  Metrics,
  stamp,
  today,
  rupees,
  useActions,
  useData,
} from "./common";

function Directory({ kind, rows, post }: any) {
  const branch = kind === "branch";
  const field = branch ? "address" : "description";
  return (
    <Panel title={branch ? "Branches" : "Departments"}>
      <Form submit={(v: any) => post(kind, v)}>
        <input
          name="name"
          placeholder={branch ? "Branch name" : "Department name"}
          required
          maxLength={90}
        />
        <input name="info" placeholder={field} maxLength={240} />
        <button>Add {kind}</button>
      </Form>
      {rows.map((x: any) => (
        <div key={x.id} className="row">
          <div className="spread">
            <div>
              <h3>{x.name}</h3>
              <small>{x[field]}</small>
            </div>
            <button
              className="alt"
              onClick={() => post(kind, { id: x.id, enabled: !x.enabled })}
            >
              {x.enabled ? "Disable" : "Enable"}
            </button>
          </div>
          <details>
            <summary>Edit {field}</summary>
            <Form
              submit={async (v: any) => {
                await post(kind, { ...v, id: x.id });
              }}
            >
              <input
                name="info"
                defaultValue={x[field]}
                required
                maxLength={240}
              />
              <button>Update</button>
            </Form>
          </details>
        </div>
      ))}
    </Panel>
  );
}

export default function Super() {
  const { user } = useAuth();
  return user?.is_superuser ? <Console /> : <Navigate to="/services" replace />;
}
function Console() {
  const [day, onDay] = useState(today()),
    [span, onSpan] = useState("month"),
    [tab, choose] = useState(0),
    [query, search] = useState("");
  const {
    data: d,
    error,
    load,
  } = useData("/api/super/?day=" + day + "&span=" + span);
  const { post, busy } = useActions("super", load);
  if (!d) return <Load load={load} error={error} />;
  const fees = d.revenue.reduce((a: number, b: any) => a + Number(b.fees), 0);
  return (
    <div className="desk">
      <div className="spread">
        <div>
          <small>QueueWise / Administration</small>
          <h1>Super Admin Dashboard</h1>
        </div>
        <button className="alt" onClick={load}>
          Refresh
        </button>
      </div>
      <Metrics
        items={[
          ["Active accounts", d.users.filter((x: any) => x.is_active).length],
          ["Staff requests", d.requests.length],
          [
            "Open complaints",
            d.complaints.filter((x: any) => x.status !== "resolved").length,
          ],
          ["Active branches", d.branches.filter((x: any) => x.enabled).length],
        ]}
      />
      <Tabs
        tab={tab}
        choose={choose}
        values={[
          "Revenue & staff",
          "Accounts",
          "Directory",
          "Complaints",
          "Activity",
          "Settings",
          "Backups",
        ]}
      />
      {error && <p role="alert">{error}</p>}
      {tab === 0 && (
        <>
          <Range {...{ day, onDay, span, onSpan }} />
          <Panel title={"Served fees · " + rupees(fees)}>
            <p className="sub">
              {d.start} – {d.end} · Based on completed appointments. Payment
              collection is separate.
            </p>
            {d.revenue.length === 0 && (
              <p className="focus">No completed services in this period.</p>
            )}
            {d.revenue.map((x: any) => (
              <div
                className="row"
                key={x.service__branch__name + "-" + x.department_name}
              >
                <div className="spread">
                  <strong>
                    {x.service__branch__name} / {x.department_name}
                  </strong>
                  <span>
                    {x.count} served · {rupees(x.fees)}
                  </span>
                </div>
                <progress
                  className="w-full accent-indigo-600"
                  value={+x.fees}
                  max={fees || 1}
                />
              </div>
            ))}
          </Panel>
          <Panel title="Staff performance">
            <Performance rows={d.performance} />
          </Panel>
          <Panel title="Recent reviews">
            {!d.reviews.length && <p>No reviews yet.</p>}
            {d.reviews.map((x: any, i: number) => (
              <div className="row" key={i}>
                {"★".repeat(x.stars)} · {x.booking__service_name}
                <p>{x.comment}</p>
              </div>
            ))}
          </Panel>
        </>
      )}
      {tab === 1 && (
        <>
          <Panel title="Staff account approval">
            {!d.requests.length && <p>No pending requests.</p>}
            {d.requests.map((x: any) => (
              <div className="row" key={x.id}>
                <h3>
                  {x.user__username} · {x.department}
                </h3>
                <Form submit={(v: any) => post("approve", { ...v, id: x.id })}>
                  <select name="branch" aria-label="Assign branch" required>
                    {d.branches
                      .filter((b: any) => b.enabled)
                      .map((b: any) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </select>
                  <input
                    name="name"
                    defaultValue={x.counter_name}
                    required
                    placeholder="Counter name"
                  />
                  <button>Approve staff</button>
                  <button
                    className="danger"
                    type="button"
                    onClick={() =>
                      confirm("Decline this staff request?") &&
                      post("deny", { id: x.id })
                    }
                  >
                    Decline
                  </button>
                </Form>
              </div>
            ))}
          </Panel>
          <Panel title="User management">
            <input
              placeholder="Find username or email"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {d.users
              .filter((x: any) =>
                (x.username + " " + x.email)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((x: any) => (
                <div className="spread row" key={x.id}>
                  <div>
                    <h3>
                      {x.username} ·{" "}
                      {x.is_superuser
                        ? "Super administrator"
                        : x.counter__counter_name
                          ? x.counter__branch__name +
                            " / " +
                            x.counter__counter_name
                          : "Citizen"}
                    </h3>
                    <small>
                      {x.email} · {x.is_active ? "Active" : "Disabled"}
                    </small>
                  </div>
                  {!x.is_superuser && (
                    <button
                      className="alt"
                      onClick={() =>
                        confirm("Change access for " + x.username + "?") &&
                        post("account", { id: x.id })
                      }
                    >
                      {x.is_active ? "Disable" : "Enable"}
                    </button>
                  )}
                </div>
              ))}
          </Panel>
        </>
      )}
      {tab === 2 && (
        <div className="split">
          <Directory kind="branch" rows={d.branches} post={post} />
          <Directory kind="department" rows={d.departments} post={post} />
        </div>
      )}
      {tab === 3 && (
        <Panel title="Complaint queue">
          {!d.complaints.length && <p>No complaints received.</p>}
          {d.complaints.map((x: any) => (
            <div className="row" key={x.id}>
              <small>
                #{x.id} · {x.user__username} · {stamp(x.created)} · {x.status}
              </small>
              <p>{x.message}</p>
              <Form
                submit={async (v: any) => {
                  await post("reply", {
                    id: x.id,
                    reply: v.reply,
                    resolved: !!v.resolved,
                  });
                }}
              >
                <textarea
                  name="reply"
                  required
                  placeholder="Your response"
                  defaultValue={x.reply}
                  maxLength={600}
                />
                <label>
                  <span>
                    <input
                      type="checkbox"
                      name="resolved"
                      defaultChecked={x.status === "resolved"}
                    />{" "}
                    Resolve complaint
                  </span>
                </label>
                <button>Send reply</button>
              </Form>
            </div>
          ))}
        </Panel>
      )}
      {tab === 4 && (
        <Panel title="Recent staff and administrator actions">
          {!d.activity.length && <p>No actions yet.</p>}
          {d.activity.map((x: any) => (
            <div className="row" key={x.id}>
              <small>
                {stamp(x.created)} · {x.actor}
              </small>
              {x.action}
            </div>
          ))}
        </Panel>
      )}
      {tab === 5 && (
        <Panel title="System settings">
          <Form
            submit={async (v: any) => {
              await post("policy", { ...v, approval: !!v.approval });
            }}
          >
            <label>
              Seats held for (minutes)
              <input
                required
                type="number"
                name="offer_minutes"
                min={1}
                max={1440}
                defaultValue={d.policy.offer_minutes}
              />
            </label>
            <label>
              Alert when this many are ahead
              <input
                required
                name="notify_ahead"
                min={0}
                max={20}
                type="number"
                defaultValue={d.policy.notify_ahead}
              />
            </label>
            <label>
              <span>
                <input
                  type="checkbox"
                  name="approval"
                  defaultChecked={d.policy.approval}
                />{" "}
                Require staff approval for new or moved appointments
              </span>
            </label>
            <button>Save settings</button>
          </Form>
        </Panel>
      )}
      {tab === 6 && (
        <Panel title="Database backups">
          <p>
            Snapshots include user accounts and uploaded documents. They are
            kept in the backend’s private-backups folder on this computer. Keep
            them private.
          </p>
          <div className="line">
            <button disabled={busy} onClick={() => post("backup")}>
              Create backup
            </button>
          </div>
          {d.backups.map((x: any) => (
            <div key={x.name} className="row">
              <strong>{x.name}</strong> · {Math.ceil(x.bytes / 1024)} KB
              <details>
                <summary>Restore this snapshot</summary>
                <p className="focus">
                  Restoring replaces current data and signs everyone out. A
                  recovery snapshot will be created first. Use this only when
                  other users are offline.
                </p>
                <Form
                  submit={async (v: any) => {
                    if (!confirm("Replace the database with " + x.name + "?"))
                      return;
                    await apiFetch("/api/super/restore/", {
                      method: "POST",
                      body: { ...v, name: x.name },
                    });
                    clearTokens();
                    toast.success("Restored");
                    window.location.assign("/login");
                  }}
                >
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    placeholder="Your admin password"
                  />
                  <input
                    name="confirm"
                    placeholder="Type RESTORE"
                    pattern="RESTORE"
                    required
                  />
                  <button className="danger">Restore database</button>
                </Form>
              </details>
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}
