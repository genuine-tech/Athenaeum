import Image from "next/image";
import type { ReactNode } from "react";
import s from "./auth.module.css";

export const metadata = { title: "Account access · Athenaeum" };

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main" tabIndex={-1} className={s.page}>
      <aside className={s.art} aria-hidden="true">
        <Image
          src="/athenaeum.webp"
          loading="lazy"
          width={1254}
          height={1254}
          alt=""
          sizes="(max-width: 800px) 1px, (max-width: 1236px) 37vw, 456px"
        />
        <p>The campus library</p>
        <h2>
          Knowledge, <em>shared.</em>
        </h2>
      </aside>
      {children}
    </main>
  );
}
