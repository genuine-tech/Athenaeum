import Image from "next/image";
import type { ReactNode } from "react";
import s from "./auth.module.css";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <main id="main" className={s.page}>
      <aside className={s.art} aria-hidden="true">
        <Image
          src="/athenaeum.webp"
          loading="eager"
          width={1254}
          height={1254}
          alt=""
          unoptimized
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
