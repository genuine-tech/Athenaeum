const subjectIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function uploadSubjectId(value: string | null) {
  const id = value?.trim() ?? "";
  return subjectIdPattern.test(id) ? id.toLowerCase() : "";
}

type Subject = { id: string; code: string | null; name: string };

export function matchUploadSubject(guess: string, subjects: Subject[]) {
  const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const key = normalize(guess);
  if (!key) return null;
  const exact = subjects.filter(s => normalize(s.name) === key || normalize(s.code ?? "") === key);
  const candidates = exact.length ? exact : subjects.filter(s =>
    key.length >= 4 && normalize(s.name).includes(key));
  return candidates.length === 1 ? candidates[0].id : null;
}
