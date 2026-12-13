"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  ArrowUpRight,
  Orbit,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { campus } from "@/components/ui/TopNavbar";
import s from "./home.module.css";

const Galaxy = dynamic(() => import("@/components/3d/KnowledgeGalaxy"), {
  ssr: false,
  loading: () => <p role="status">Loading the galaxy…</p>,
});

const demoQueries = [
  {
    id: "ml",
    title: "Supervised Learning",
    query: "How do I calculate precision and recall from a confusion matrix?",
    answer:
      "Precision tells you how many positive predictions were correct. Recall tells you how many actual positives you found. For example, if 8 of 10 predicted positives are correct and there are 16 actual positives, precision is 80% and recall is 50%.",
    citation: "Module 3: Supervised Machine Learning (TCET CBCGS)",
    citationId: "26e22ea5-4b80-4e39-b469-e53bc5ff6f8e",
    tag: "Machine Learning",
  },
  {
    id: "dbms",
    title: "B+ Tree Indexing",
    query: "Why are B+ Trees preferred over B-Trees for database indexing?",
    answer:
      "A B+ tree links its leaf nodes in order. To find every record in a range, the database can locate the first matching key and then scan the neighbouring leaves.",
    citation: "DBMS Unit 4: Transaction Processing & Storage",
    citationId: "1487d6b4-c841-41e0-88a8-cde43b63826a",
    tag: "Database Systems",
  },
  {
    id: "os",
    title: "Deadlock Conditions",
    query: "What are Coffman's four necessary conditions for deadlock?",
    answer:
      "The four conditions are mutual exclusion, hold and wait, no preemption, and circular wait. Preventing any one of them rules out deadlock.",
    citation: "Operating Systems: Process Synchronization & Deadlocks",
    citationId: "ff2afce6-ed80-442c-86d9-44f5133f7319",
    tag: "Operating Systems",
  },
];

export default function LandingPage() {
  const [active, setActive] = useState(0);
  const [galaxy, setGalaxy] = useState(false);
  const example = demoQueries[active];
  return (
    <div className={s.home}>
      <main id="main" tabIndex={-1}>
        <section className={s.hero}>
          <div>
            <p className={s.label}>Campus knowledge library</p>
            <h1>
              Your college,
              <br />
              <em>in one library.</em>
            </h1>
            <p className={s.lead}>
              Find lecture notes, past papers and syllabi. Ask Copilot a
              question and follow its citations back to your course material.
            </p>
            <div className={s.actions}>
              <Link href="/browse">
                Explore the Vault <ArrowRight />
              </Link>
              <Link href="/chat">
                <Sparkles /> Ask Copilot
              </Link>
            </div>
          </div>
          <figure className={s.art}>
            <div>
              {galaxy ? (
                <Galaxy />
              ) : (
                <Image
                  src="/athenaeum.webp"
                  alt=""
                  width={1024}
                  height={1024}
                  sizes="(max-width: 520px) 89vw, (max-width: 760px) 460px, (max-width: 1326px) 44vw, 590px"
                  preload
                />
              )}
            </div>
            <button aria-pressed={galaxy} onClick={() => setGalaxy(!galaxy)}>
              <Orbit />
              {galaxy ? "Return to illustration" : "Explore 3D galaxy"}
            </button>
          </figure>
        </section>
        <section className={s.demo}>
          <div>
            <p className={s.label}>Copilot demo</p>
            <h2>Ask your notes.</h2>
            <p>
              Choose a sample topic to see how an answer links to its source.
            </p>
            <div className={s.topics}>
              {demoQueries.map((q, i) => (
                <button
                  key={q.id}
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                >
                  {q.tag}
                </button>
              ))}
            </div>
          </div>
          <article aria-live="polite" aria-atomic="true">
            <h3>{example.query}</h3>
            <p>
              <Sparkles aria-hidden="true" />
              {example.answer}
            </p>
            <Link href={"/resources/" + example.citationId}>
              <BookOpen />
              {example.citation}
              <ArrowUpRight />
            </Link>
          </article>
        </section>
        <section id="campus" className={s.campus}>
          <p className={s.label}>Campus tools</p>
          <h2>Beyond the library</h2>
          <div>
            {campus.map(({ href, name, icon: Icon }) => (
              <Link href={href} key={href}>
                <Icon />
                {name}
                <ArrowUpRight />
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
