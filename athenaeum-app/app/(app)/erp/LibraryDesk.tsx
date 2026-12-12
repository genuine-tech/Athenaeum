import { useState } from "react";
import { ChevronDown, ScanLine } from "lucide-react";
import { parseLibraryAction, type LibraryAction } from "@/lib/library";
import s from "./library.module.css";
import sheet from "./reading.module.css";

export default function LibraryDesk({ busy, perform }: {
  busy: boolean;
  perform: (action: LibraryAction) => Promise<boolean>;
}) {
  const [invalid, setInvalid] = useState(false);
  return (
    <details className={s.loans}>
      <summary className={s.loanSummary}>
        <ScanLine aria-hidden="true" /> Circulation desk
        <ChevronDown aria-hidden="true" className={s.arrow} />
      </summary>
      <form className={sheet.desk} autoComplete="off" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const fields = new FormData(form);
        const action = parseLibraryAction({
          action: fields.get("action"),
          target: String(fields.get("reference")).trim(),
          accession: fields.get("accession"),
        });
        setInvalid(!action);
        if (action && await perform(action)) form.reset();
      }}>
        <p>Check the reader’s reference against the number on the physical copy. Another staff member must handle your own loans.</p>
        <label>Desk reference
          <input required name="reference" spellCheck={false} placeholder="From the reader’s shelf" />
        </label>
        <label>Copy number
          <input required name="accession" maxLength={80} spellCheck={false} placeholder="Accession" />
        </label>
        <label>Transaction
          <select required name="action" defaultValue="">
            <option disabled value="">Choose action</option>
            <option value="checkout">Issue for 14 days</option>
            <option value="return">Record return</option>
          </select>
        </label>
        <button type="submit" disabled={busy} className={s.action}>Confirm</button>
        {invalid && <p role="alert" className={s.error}>Enter the full reference and copy number.</p>}
      </form>
    </details>
  );
}
