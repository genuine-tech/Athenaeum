import { createHash } from "node:crypto";
import structures from "./structures.mjs";
import databases from "./databases.mjs";
import networks from "./networks.mjs";
import systems from "./systems.mjs";
import learning from "./learning.mjs";

export const courses = [structures, databases, networks, systems, learning];
export const collection = "athenaeum-demo-v1";
const formats = ["notes", "ppt", "assignment", "reference"];

function material(code, slug, title, type, pages, cards, year = "2026-2027") {
  const key = code + "-" + slug;
  const hash = createHash("sha256").update(collection + "/" + key).digest("hex");
  const id = [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "a" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
  const text = [title, ...pages.flat().map(([label, body]) => label + "\n" + body)].join("\n\n");
  return { id, code, key, title, type, pages, cards, year, text, path: collection + "/" + key + ".pdf" };
}

function syllabus({ code, lessons }, legacy = false) {
  const year = legacy ? "2019-2020" : "2026-2027";
  const units = lessons.map((lesson, i) => [
    "Unit " + (i + 1) + " / " + lesson.title,
    lesson.question + " " + lesson.answer,
  ]);
  units.push(["Assessment plan", legacy
    ? "Written examination 80%, tutorial sheets 20%. This older sample predates the practical component. Use the current plan for revision."
    : "Worked examples 30%, practical demonstration 20%, written assessment 50%. Show intermediate steps and explain one limitation of your method."]);
  return material(code, legacy ? "previous" : "syllabus", code + " syllabus and assessment plan " + year,
    "syllabus", [units], [], year);
}

function materials(course) {
  const { code, lessons } = course;
  const notes = lessons.map((lesson, index) => {
    const { title, concept, example, question, answer } = lesson;
    const sections = [["Key idea", concept], ["Worked example", example], ["Try it", question], ["Check your reasoning", answer]];
    const pages = index === 1 ? [sections.slice(0, 2), sections.slice(2)] : [sections];
    return material(code, "unit-" + (index + 1), title, formats[index], pages,
      [{ front: question, back: answer }]);
  });
  const questions = lessons.map((lesson, i) => ["Question " + (i + 1) + " / 5 marks", lesson.exam]);
  const solutions = lessons.map((lesson, i) => ["Solution " + (i + 1), lesson.solution]);
  const paper = material(code, "practice", code + " practice exam with worked answers", "question_paper",
    [questions, solutions], lessons.map(lesson => ({ front: lesson.exam, back: lesson.solution })));
  return [...notes, paper, syllabus(course), ...(course === systems ? [syllabus(course, true)] : [])];
}

export const catalogue = courses.flatMap(materials);
