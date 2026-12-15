import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import toast from "react-hot-toast";

type Entry = {
  id: number;
  kind: string;
  amount: string;
  booking_id: number | null;
};

type WalletData = {
  balance: string;
  transactions: Entry[];
};

export default function Wallet() {
  const [data, setData] = useState<WalletData | null>(null);
  const [amount, setAmount] = useState("500");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      setData(await apiFetch<WalletData>("/api/wallet/"));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet unavailable");
    }
  };

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, []);

  const deposit = async () => {
    setBusy(true);
    try {
      setData(await apiFetch<WalletData>("/api/wallet/", {
        method: "POST",
        body: { amount }
      }));
      toast.success("Demo money added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Deposit failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section style={{
      margin: "20px 0",
      padding: "24px",
      border: "1px solid #64748b",
      borderRadius: "12px"
    }}>
      <h2>My Wallet</h2>
      <small>Demo credits only - no real money</small>

      {error && <p role="alert">{error}</p>}

      {data && <>
        <div style={{
          background: "#17365d",
          color: "white",
          padding: "24px",
          borderRadius: "12px",
          margin: "16px 0"
        }}>
          <p>Available Balance</p>
          <h2>INR {Number(data.balance).toFixed(2)}</h2>
          <small>QueueWise Digital Wallet</small>
        </div>

        <div className="line">
          {[100, 500, 1000].map(n => (
            <button
              type="button"
              className="alt"
              key={n}
              onClick={() => setAmount(String(n))}
            >
              INR {n}
            </button>
          ))}
        </div>

        <div className="line">
          <input
            aria-label="Deposit amount"
            type="number"
            min="1"
            max="10000"
            step="0.01"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />

          <button
            type="button"
            disabled={
              busy ||
              Number(amount) < 1 ||
              Number(amount) > 10000 ||
              !Number.isFinite(Number(amount))
            }
            onClick={() => void deposit()}
          >
            {busy ? "Processing..." : "Add Money"}
          </button>
        </div>

        <details>
          <summary>Transaction History</summary>

          {data.transactions.length === 0 && (
            <p>No transactions yet.</p>
          )}

          {data.transactions.map(x => (
            <p key={x.id}>
              {x.kind.toUpperCase()}
              {x.booking_id ? ` #${x.booking_id}` : ""}
              : INR {Number(x.amount).toFixed(2)}
            </p>
          ))}
        </details>
      </>}
    </section>
  );
}
