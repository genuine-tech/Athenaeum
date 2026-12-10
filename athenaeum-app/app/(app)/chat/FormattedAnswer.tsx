import { memo } from "react";
import Link from "next/link";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import type { Root, ElementContent } from "hast";
import { visit, SKIP } from "unist-util-visit";
import { createLowlight } from "lowlight";
import python from "highlight.js/lib/languages/python";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import java from "highlight.js/lib/languages/java";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import sql from "highlight.js/lib/languages/sql";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import { CopyButton } from "../resources/[id]/StudyDesk";
import type { Source } from "./Answer";
import s from "./formatted.module.css";

declare module "hast" {
  interface ElementData {
    codeText?: string;
    language?: string;
    citation?: number;
  }
}
const highlighter = createLowlight({
  python,
  javascript,
  typescript,
  java,
  c,
  cpp,
  sql,
  bash,
  json,
});

// Preserve literal delimiters in fenced and inline code examples.
function normalizeMath(text: string) {
  return text.replace(
    /^`{3,}[^\n]*\n[\s\S]*?(?:^`{3,}[ \t]*$|(?![\s\S]))|^~{3,}[^\n]*\n[\s\S]*?(?:^~{3,}[ \t]*$|(?![\s\S]))|(`+)[^\n]*?\1|\\\[([\s\S]*?)\\\]|\\\((.+?)\\\)|^\$\$([^\n]+?)\$\$[ \t]*$/gm,
    (whole, _ticks, display, inline, block) =>
      inline !== undefined
        ? "$" + inline + "$"
        : display !== undefined || block !== undefined
          ? "\n\n$$\n" + (display ?? block).trim() + "\n$$\n\n"
          : whole,
  );
}

function enrich(sources: Source[]) {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (node.type === "element") {
        if (node.tagName === "a") return SKIP;
        if (node.tagName === "pre") {
          const code = node.children[0];
          if (code?.type !== "element" || code.tagName !== "code") return SKIP;
          const raw = code.children[0];
          if (raw?.type !== "text") return SKIP;
          const language =
            String(code.properties.className || "")
              .match(/language-([^,\s]+)/)?.[1]
              ?.toLowerCase() || "";
          const value = raw.value.replace(/\n$/, "");
          node.data = { ...node.data, codeText: value, language };
          if (value.length < 50000 && highlighter.registered(language)) {
            code.children = highlighter
              .highlight(language, value)
              .children.filter((child) => child.type !== "doctype");
          }
          return SKIP;
        }
        if (node.tagName === "code") return SKIP;
      }
      if (node.type !== "text" || !parent || index === undefined) return;
      const parts: ElementContent[] = [];
      let start = 0;
      for (const match of node.value.matchAll(/\[Source:\s*([^\]]+)\]/gi)) {
        const id = match[1].trim();
        const i = sources.findIndex((source) => source.id === id);
        if (i < 0) continue;
        parts.push(
          { type: "text", value: node.value.slice(start, match.index) },
          {
            type: "element",
            tagName: "a",
            properties: { href: "/resources/" + encodeURIComponent(id) },
            data: { citation: i },
            children: [{ type: "text", value: String(i + 1) }],
          },
        );
        start = match.index + match[0].length;
      }
      if (!start) return;
      parts.push({ type: "text", value: node.value.slice(start) });
      parent.children.splice(index, 1, ...parts);
      return index + parts.length;
    });
  };
}

export default memo(function FormattedAnswer({
  text,
  sources,
}: {
  text: string;
  sources: Source[];
}) {
  return (
    <div className={s.prose}>
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          [enrich, sources],
          [
            rehypeKatex,
            { trust: false, maxExpand: 500, maxSize: 12, strict: "ignore" },
          ],
        ]}
        components={{
          img: ({ alt }) => (alt ? <span>{alt}</span> : null),
          a: ({ node, href, children }) => {
            const i = node?.data?.citation;
            if (typeof i === "number" && href)
              return (
                <Link
                  href={href}
                  className={s.cite}
                  aria-label={"Source " + (i + 1) + ", " + sources[i].title}
                  title={sources[i].title}
                >
                  {children}
                </Link>
              );
            return href ? (
              <a href={href} rel="noopener noreferrer" target="_blank">
                {children}
              </a>
            ) : (
              <>{children}</>
            );
          },
          pre: ({ node, children }) => (
            <div className={s.snippet}>
              <div className={s.bar}>
                <span>{String(node?.data?.language || "Code")}</span>
                <CopyButton
                  label="Copy code"
                  text={String(node?.data?.codeText ?? "")}
                />
              </div>
              <pre tabIndex={0}>{children}</pre>
            </div>
          ),
          table: ({ children }) => (
            <div
              className={s.scroll}
              role="region"
              aria-label="Answer table"
              tabIndex={0}
            >
              <table>{children}</table>
            </div>
          ),
          h1: ({ children }) => <h2>{children}</h2>,
        }}
      >
        {normalizeMath(text)}
      </Markdown>
    </div>
  );
});
