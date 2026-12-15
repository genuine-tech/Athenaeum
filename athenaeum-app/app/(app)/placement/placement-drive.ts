export interface PlacementDrive {
  id: string;
  company_name: string;
  role: string;
  employment_type: string;
  ctc: string;
  location: string;
  deadline: string;
  min_cgpa: number | null;
  eligibility_criteria?: string | null;
  eligible_branches: string[];
  status: string;
  job_description: string;
  rounds: string[];
}

export function getDriveAvailability(drive: PlacementDrive, now: number) {
  const deadline = Date.parse(drive.deadline);
  if (deadline <= now || drive.status === "closed") return "closed";
  if (!Number.isFinite(deadline)) return "unavailable";
  if (drive.status === "open") return "open";
  if (drive.status === "closing_soon") return "closing";
  return "unavailable";
}

export function isDriveOpen(drive: PlacementDrive, now: number) {
  const availability = getDriveAvailability(drive, now);
  return availability === "open" || availability === "closing";
}

export function parseCgpa(input: string) {
  const value = input.trim();
  if (!value) return null;
  if (!/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value)) return NaN;
  const score = Number(value.replace(",", "."));
  return score <= 10 ? score : NaN;
}

export function matchesRequirements(drive: PlacementDrive, branch: string, score: number | null) {
  if (branch && !drive.eligible_branches.includes(branch)) return false;
  return score === null || (drive.min_cgpa != null && drive.min_cgpa <= score);
}

export function compareDeadlines(a: PlacementDrive, b: PlacementDrive, now: number) {
  const first = isDriveOpen(a, now);
  const second = isDriveOpen(b, now);
  if (first !== second) return first ? -1 : 1;
  return first ? Date.parse(a.deadline) - Date.parse(b.deadline) : 0;
}
