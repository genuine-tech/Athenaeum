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
