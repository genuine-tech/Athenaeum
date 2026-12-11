const subjectIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function uploadSubjectId(value: string | null) {
  const id = value?.trim() ?? "";
  return subjectIdPattern.test(id) ? id.toLowerCase() : "";
}
