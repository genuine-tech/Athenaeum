export const timeSlots = [
  "09:00 - 10:00",
  "10:15 - 11:15",
  "11:30 - 12:30",
  "14:00 - 16:00",
];

export function campusToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
}

type Cohort = { department: string | null; semester: number | null };

export function inCohort(student: Cohort, course: Cohort) {
  return (!course.department || course.department.trim().toLowerCase() === student.department?.trim().toLowerCase())
    && (course.semester == null || course.semester === student.semester);
}
