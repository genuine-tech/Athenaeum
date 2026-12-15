"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUp,
  Landmark,
  Search,
  ArrowUpRight,
  Orbit,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { campus } from "@/components/ui/TopNavbar";
import { resourceFormats } from "@/lib/resource-formats";
import s from "./home.module.css";

type GalaxyView = typeof import("@/components/3d/KnowledgeGalaxy").default;

const demoQueries = [
  {
    id: "ml",
    star: 0,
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
    star: 3,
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
    star: 4,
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
  const [Galaxy, setGalaxy] = useState<GalaxyView | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const launch = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [subject, setSubject] = useState(0);
  function chooseSubject(index: number) {
    setSubject(index);
    const demo = demoQueries.findIndex(item => item.star === index);
    if (demo >= 0) setActive(demo);
  }

  async function openGalaxy(button: HTMLButtonElement, star?: number) {
    const ticket = ++request.current;
    trigger.current = button;
    setFailed(false);
    setLoading(true);
    launch.current?.focus({ preventScroll: true });
    try {
      const view = await import("@/components/3d/KnowledgeGalaxy");
      if (request.current !== ticket) return;
      if (star !== undefined) chooseSubject(star);
      setGalaxy(() => view.default);
    } catch {
      if (request.current === ticket) setFailed(true);
    } finally {
      if (request.current === ticket) setLoading(false);
    }
  }

  function closeGalaxy() {
    const ticket = ++request.current;
    setLoading(false);
    setGalaxy(null);
    requestAnimationFrame(() => {
      if (request.current !== ticket) return;
      const button = trigger.current ?? launch.current;
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    });
  }

  const example = demoQueries[active];
  return (
    <div className={s.home}>
      <main id="main" tabIndex={-1}>
        <section className={s.hero} aria-labelledby="welcome">
          <div className={s.intro}>
            <p className={s.label}>Campus knowledge library</p>
            <h1 id="welcome">
              Your college,<br />
              <em>in one library.</em>
            </h1>
            <p className={s.lead}>
              Search your course materials or <Link href="/chat">ask Copilot</Link> a
              question and go straight to the source.
            </p>
            <form className={s.search} role="search" action="/browse">
              <Search aria-hidden="true" />
              <input type="search" name="search" aria-label="Search the Resource Vault"
                placeholder="Search course materials…" />
              <button type="submit" aria-label="Search the Vault">
                <span>Search</span><ArrowRight aria-hidden="true" />
              </button>
            </form>
            <nav className={s.formats} aria-label="Browse by format">
              {resourceFormats.slice(0, 3).map(([key, label]) => (
                <Link key={key} href={`/browse?type=${key}`}>{label}</Link>
              ))}
              <Link href="/browse">All resources <ArrowUpRight aria-hidden="true" /></Link>
            </nav>
          </div>
          <figure className={s.art} aria-label="Explore subjects"
            onKeyDown={event => {
              if (event.key === "Escape" && !event.defaultPrevented && (Galaxy || loading)) {
                event.preventDefault();
                closeGalaxy();
              }
            }}>
            <div id="sky" aria-busy={loading}>
              <div className={s.atlas} hidden={!!Galaxy} inert={loading}>
                <Image
                  src="/athenaeum.webp"
                  alt=""
                  width={1024}
                  height={1024}
                  sizes="(max-width: 520px) 89vw, (max-width: 760px) 460px, (max-width: 1326px) 44vw, 590px"
                  preload
                />
                {demoQueries.map(item => (
                  <button key={item.id} className={s.marker} data-topic={item.id}
                    aria-label={`Explore ${item.tag} in the galaxy`}
                    onClick={event => openGalaxy(event.currentTarget, item.star)}>
                    <span aria-hidden="true" />{item.tag}
                  </button>
                ))}
              </div>
              {Galaxy && <Galaxy selected={subject} onSelect={chooseSubject} />}
            </div>
            <button ref={launch} aria-controls="sky" aria-expanded={!!Galaxy}
              onClick={event => {
                if (Galaxy || loading) closeGalaxy();
                else void openGalaxy(event.currentTarget);
              }}>
              <Orbit aria-hidden="true" />
              {Galaxy ? "Return to illustration" : loading ? "Cancel loading" : failed ? "Retry galaxy" : "Explore 3D galaxy"}
            </button>
            <span className="sr-only" role="status">{loading ? "Loading the galaxy…" : ""}</span>
            {failed && <p className={s.loadError} role="alert">The galaxy couldn’t load. You can still search the library above.</p>}
          </figure>
        </section>
        <section className={s.demo} aria-labelledby="demo">
          <div>
            <p className={s.label}>Copilot demo</p>
            <h2 id="demo">Ask your notes.</h2>
            <p className={s.hint}>Pick a topic to see a sample answer and its source.</p>
            <div className={s.topics} role="group" aria-label="Sample topics">
              {demoQueries.map((q, i) => (
                <button key={q.id} aria-pressed={i === active} onClick={() => chooseSubject(q.star)}>
                  <span aria-hidden="true">0{i + 1}</span>
                  {q.tag}
                  <ArrowRight aria-hidden="true" />
                </button>
              ))}
            </div>
            <Link className={s.chat} href="/chat">
              Ask your own question <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
          <article aria-live="polite" aria-atomic="true">
            <div key={example.id} className={s.answer}>
              <p className={s.caption}><Sparkles aria-hidden="true" />{example.title}</p>
              <h3>{example.query}</h3>
              <p>{example.answer}</p>
              <Link href={"/resources/" + example.citationId}>
                <BookOpen aria-hidden="true" />
                <span><small>Source</small>{example.citation}</span>
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </div>
          </article>
        </section>
        <section id="campus" className={s.campus}>
          <p className={s.label}>Campus tools</p>
          <h2>Beyond the library</h2>
          <div>
            {campus.map(({ href, name, icon: Icon }) => (
              <Link href={href} key={href}>
                <Icon aria-hidden="true" />
                {name}
                <ArrowUpRight aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
        <footer className={s.footer}>
          <span><Landmark aria-hidden="true" /> Athenaeum</span>
          <a href="#main">Back to top <ArrowUp aria-hidden="true" /></a>
        </footer>
      </main>
    </div>
  );
}
