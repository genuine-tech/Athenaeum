export type CourseRecord = {
  id: string;
  name: string;
  code: string;
  attended: number;
  total: number;
};

export const attendanceTarget = 75;

const targetNumerator = BigInt(3);
const targetDenominator = BigInt(4);
const zero = BigInt(0);

export function validCounts(attended: number, total: number) {
  return (
    Number.isSafeInteger(attended) &&
    Number.isSafeInteger(total) &&
    attended >= 0 &&
    total >= attended
  );
}

export function attendanceReading(attended: number, total: number) {
  if (!validCounts(attended, total) || total === 0) return null;

  // For a 3/4 target, one class attended adds one point to this balance,
  // while one class missed subtracts three.
  const balance =
    BigInt(attended) * targetDenominator - BigInt(total) * targetNumerator;
  const rate = (attended / total) * 100;
  const rounded = Math.round(rate * 10) / 10;
  const below = balance < zero;

  return {
    rate,
    below,
    label:
      below && rounded >= attendanceTarget
        ? `<${attendanceTarget}%`
        : `${rounded}%`,
    classesNeeded: below ? -balance : zero,
    additionalMisses: below ? zero : balance / targetNumerator,
  };
}

export type AttendanceReading = NonNullable<
  ReturnType<typeof attendanceReading>
>;

export function parsePlannedClasses(input: string) {
  const value = input.trim();
  if (!value) return 0;
  if (!/^\d+$/.test(value)) return null;

  const count = Number(value);
  return Number.isSafeInteger(count) ? count : null;
}
