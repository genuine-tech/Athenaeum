import Link from "next/link";
import {
  BookOpen,
  ClipboardList,
  Download,
  GraduationCap,
  House,
  Wallet,
} from "lucide-react";
import { downloadText, recordDate } from "./recordUtils";
import styles from "./fees.module.css";

type Charge = {
  amount?: number | null;
  status?: string | null;
  receiptNo?: string | null;
  paidOn?: string | null;
  clearDate?: string | null;
};

type Transaction = {
  id: string;
  date: string;
  desc: string;
  amount: string;
  method: string;
  status: string;
};

export type FeeRecords = {
  academicYear?: string;
  totalDue?: number | null;
  tuitionFee?: Charge;
  examFee?: Charge;
  libraryDues?: Charge;
  hostelFee?: Charge;
  transactions?: Transaction[];
};

const chargeTypes = [
  { key: "tuitionFee", label: "Tuition fee", icon: GraduationCap },
  { key: "examFee", label: "Examination fee", icon: ClipboardList },
  { key: "hostelFee", label: "Hostel & mess dues", icon: House },
  { key: "libraryDues", label: "Library dues", icon: BookOpen },
] as const;

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function Status({ value }: { value?: string | null }) {
  const text = value?.trim() || "Status not recorded";
  const status = text.toLowerCase();
  let tone = "neutral";

  if (["paid", "success", "no dues", "cleared"].includes(status))
    tone = "settled";
  if (["due", "pending", "unpaid", "partial"].includes(status))
    tone = "pending";
  if (["failed", "overdue", "declined"].includes(status)) tone = "issue";

  return (
    <span className={styles.status} data-tone={tone}>
      {text}
    </span>
  );
}

function ChargeRow({
  type,
  charge,
  year,
}: {
  type: (typeof chargeTypes)[number];
  charge: Charge;
  year?: string;
}) {
  const { label, icon: Icon } = type;
  const status = charge.status?.trim().toLowerCase();
  const paidOn = charge.paidOn?.trim();
  const datePaid = paidOn ? recordDate(paidOn) : null;
  const clearDate = charge.clearDate?.trim();
  const dateCleared = clearDate ? recordDate(clearDate) : null;
  const reference = charge.receiptNo?.trim();
  const amount = isAmount(charge.amount) ? rupees.format(charge.amount) : null;

  function saveReceipt() {
    if (!reference || !datePaid || amount === null) return;

    const filename = reference.replace(/[^a-z0-9_-]/gi, "-").slice(0, 80);
    downloadText(`sample-receipt-${filename}.txt`, [
      "SAMPLE FEE RECEIPT",
      "For demonstration only.",
      "",
      `Receipt reference: ${reference}`,
      `Fee: ${label}`,
      `Academic year: ${year?.trim() || "Not recorded"}`,
      `Payment date: ${datePaid.full}`,
      `Amount paid: ${amount}`,
      `Recorded status: ${charge.status?.trim()}`,
    ]);
  }

  return (
    <li className={styles.charge}>
      <div className={styles.chargeMain}>
        <span className={styles.icon}>
          <Icon aria-hidden="true" />
        </span>
        <div>
          <h4>{label}</h4>
          {status === "paid" && datePaid && (
            <p>
              Paid <time dateTime={paidOn}>{datePaid.full}</time>
            </p>
          )}
          {["no dues", "cleared"].includes(status ?? "") && dateCleared && (
            <p>
              Cleared <time dateTime={clearDate}>{dateCleared.full}</time>
            </p>
          )}
        </div>
      </div>
      <div className={styles.chargeValue}>
        <strong>{amount ?? "Amount not recorded"}</strong>
        <Status value={charge.status} />
      </div>
      {status === "paid" && (
        <div className={styles.receipt}>
          {reference && datePaid && amount !== null ? (
            <button type="button" onClick={saveReceipt}>
              <Download aria-hidden="true" /> Sample receipt
              <span className="sr-only"> for {label}</span>
            </button>
          ) : (
            <span>Receipt unavailable</span>
          )}
        </div>
      )}
    </li>
  );
}

export default function Fees({ records }: { records: FeeRecords }) {
  const totalDue = isAmount(records.totalDue) ? records.totalDue : null;
  const charges = chargeTypes.flatMap((type) => {
    const charge = records[type.key];
    return charge ? [{ type, charge }] : [];
  });
  const history = (records.transactions ?? [])
    .map((transaction) => ({ transaction, date: recordDate(transaction.date) }))
    .sort((a, b) =>
      (b.date ? b.transaction.date : "").localeCompare(
        a.date ? a.transaction.date : "",
      ),
    );

  return (
    <div className={styles.fees}>
      <Link href="/auth?next=fees" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--control-radius)] bg-[var(--action)] px-3 py-2 text-center text-[13px] font-semibold text-[var(--action-ink)] sm:justify-self-start">
        <Wallet aria-hidden="true" size={16} /> Sign in to check your fee statement
      </Link>
      <section className={styles.balance} aria-labelledby="balance-heading">
        <div>
          <h3 id="balance-heading">
            <Wallet aria-hidden="true" /> Sample balance
          </h3>
          <p className={styles.total}>
            {totalDue === null ? "Unavailable" : rupees.format(totalDue)}
          </p>
          <Status
            value={
              totalDue === null
                ? "Balance not recorded"
                : totalDue === 0
                  ? "No dues"
                  : "Due"
            }
          />
        </div>
        <div className={styles.balanceAside}>
          {records.academicYear?.trim() && (
            <p>
              Academic year <strong>{records.academicYear}</strong>
            </p>
          )}
          <p>Sample fee records and receipts.</p>
        </div>
      </section>

      <section className={styles.panel} aria-labelledby="fee-breakdown-heading">
        <h3 id="fee-breakdown-heading">Fee breakdown</h3>
        {charges.length ? (
          <ul className={styles.list} role="list">
            {charges.map(({ type, charge }) => (
              <ChargeRow
                key={type.key}
                type={type}
                charge={charge}
                year={records.academicYear}
              />
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No fee items are listed.</p>
        )}
      </section>

      <section
        className={styles.panel}
        aria-labelledby="payment-history-heading"
      >
        <h3 id="payment-history-heading">Payment history</h3>
        {history.length ? (
          <ol className={styles.list} role="list">
            {history.map(({ transaction, date }) => (
              <li key={transaction.id} className={styles.transaction}>
                <div>
                  <h4>{transaction.desc || "Payment record"}</h4>
                  <p className={styles.paymentDetails}>
                    {date ? (
                      <time dateTime={transaction.date}>{date.full}</time>
                    ) : (
                      <span>{transaction.date || "Date not recorded"}</span>
                    )}
                    {transaction.method && <span>{transaction.method}</span>}
                  </p>
                </div>
                <div className={styles.transactionValue}>
                  <strong>{transaction.amount || "Amount not recorded"}</strong>
                  <Status value={transaction.status} />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className={styles.empty}>No payments have been recorded.</p>
        )}
      </section>
    </div>
  );
}
