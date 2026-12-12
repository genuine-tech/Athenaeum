import { createHash } from 'node:crypto';
import { recordDate } from '@/lib/academic-records';
import { campusToday, inCohort, timeSlots } from '@/lib/attendance-register';
import { hasStaffAccess } from '@/lib/campus-access';
import { NextResponse } from 'next/server';
import { createServiceClient, requestUser } from '@/lib/supabase/server';

async function liveAttendance(request: Request) {
  const db = createServiceClient();
  const user = await requestUser(request, db);
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const staff = hasStaffAccess(user);
  const [history, courses, roster] = await Promise.all([
    db.from('attendance_records').select('id, subject_id, lecture_date, slot_time, status', { count: 'exact' })
      .eq('student_id', user.id).order('lecture_date', { ascending: false }).order('id'),
    db.from('subjects').select('id, name, code, department, semester', { count: 'exact' }).order('name'),
    staff ? db.from('profiles').select('id, full_name, department, semester', { count: 'exact' })
      .eq('role', 'student').order('full_name') : null,
  ]);
  for (const result of [history, courses, roster]) {
    if (result?.error) throw result.error;
    if (result && result.count !== result.data?.length) throw Error('Incomplete attendance records');
  }
  const catalog = (courses.data ?? []).map(course => ({
    ...course, code: course.code ?? '', attended: 0, total: 0,
  }));
  const byId = new Map(catalog.map(course => [course.id, course]));
  const recentLogs = (history.data ?? []).map(row => {
    const course = byId.get(row.subject_id);
    if (course && row.status && row.status !== 'excused') {
      course.total++;
      if (row.status === 'present' || row.status === 'late') course.attended++;
    }
    return {
      id: row.id, date: row.lecture_date, slot: row.slot_time ?? '', subject: course?.name ?? 'Unknown course',
      status: row.status ?? '', room: '',
    };
  });
  const subjects = catalog.filter(course => course.total > 0);
  return NextResponse.json({
    isDemo: false, subjects, recentLogs, courses: staff ? catalog : [],
    totalAttended: subjects.reduce((sum, row) => sum + row.attended, 0),
    totalConducted: subjects.reduce((sum, row) => sum + row.total, 0),
    enrolledStudents: (roster?.data ?? []).map(({ id, full_name, department, semester }) => ({
      id, name: full_name, department, semester, roll_no: 'ID ' + id.slice(0, 8),
    })),
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET(request: Request) {
  try {
    if (request.headers.has('authorization')) return await liveAttendance(request);
    const sampleSubjects = [
      { id: 'sub-1', name: 'Design & Analysis of Algorithms', code: 'CS501', attended: 34, total: 38 },
      { id: 'sub-2', name: 'Database Management Systems', code: 'CS502', attended: 29, total: 34 },
      { id: 'sub-3', name: 'Operating Systems & Architecture', code: 'CS503', attended: 22, total: 32 }, // 68.7% - Warning!
      { id: 'sub-4', name: 'Computer Networks & Security', code: 'CS504', attended: 31, total: 33 },
      { id: 'sub-5', name: 'Theory of Computation', code: 'CS505', attended: 19, total: 28 }, // 67.8% - Critical!
      { id: 'sub-6', name: 'Full Stack Web Lab', code: 'CS506L', attended: 15, total: 16 },
    ];

    // Compute subject metrics (percentage, safe bunks, recovery needed)
    const subjectsWithMetrics = sampleSubjects.map(sub => {
      const percentage = Math.round((sub.attended / sub.total) * 1000) / 10;
      
      // Bunk Calculation:
      // Safe bunks: floor((attended - 0.75 * total) / 0.75)
      // If percentage >= 75%, how many can be missed:
      let safeBunks = 0;
      if (sub.attended / sub.total >= 0.75) {
        safeBunks = Math.floor((sub.attended - 0.75 * sub.total) / 0.75);
      }

      // Required classes if below 75%:
      // (attended + X) / (total + X) >= 0.75 => X >= (0.75 * total - attended) / 0.25
      let requiredClasses = 0;
      if (sub.attended / sub.total < 0.75) {
        requiredClasses = Math.ceil((0.75 * sub.total - sub.attended) / 0.25);
      }

      const status = percentage >= 75 ? 'safe' : percentage >= 65 ? 'warning' : 'critical';

      return {
        ...sub,
        percentage,
        safeBunks,
        requiredClasses,
        status,
      };
    });

    const totalAttended = subjectsWithMetrics.reduce((sum, s) => sum + s.attended, 0);
    const totalConducted = subjectsWithMetrics.reduce((sum, s) => sum + s.total, 0);
    const overallPercentage = Math.round((totalAttended / totalConducted) * 1000) / 10;

    const recentLogs = [
      { id: 'log-1', date: '2026-09-04', slot: '09:00 - 10:00', subject: 'Design & Analysis of Algorithms', status: 'present', room: 'LT-402' },
      { id: 'log-2', date: '2026-09-04', slot: '10:15 - 11:15', subject: 'Database Management Systems', status: 'present', room: 'CS-Lab 2' },
      { id: 'log-3', date: '2026-09-03', slot: '11:30 - 12:30', subject: 'Operating Systems & Architecture', status: 'absent', room: 'LT-401' },
      { id: 'log-4', date: '2026-09-03', slot: '14:00 - 16:00', subject: 'Full Stack Web Lab', status: 'present', room: 'Computing Center 1' },
      { id: 'log-5', date: '2026-09-02', slot: '09:00 - 10:00', subject: 'Theory of Computation', status: 'absent', room: 'LT-402' },
      { id: 'log-6', date: '2026-09-02', slot: '10:15 - 11:15', subject: 'Computer Networks & Security', status: 'present', room: 'LT-403' },
      { id: 'log-7', date: '2026-09-01', slot: '11:30 - 12:30', subject: 'Database Management Systems', status: 'present', room: 'LT-402' },
    ];

    const enrolledStudents = [
      { id: 'std-1', roll_no: '21CS001', name: 'Aarav Sharma', attendance: '88.4%' },
      { id: 'std-2', roll_no: '21CS002', name: 'Ananya Verma', attendance: '92.1%' },
      { id: 'std-3', roll_no: '21CS003', name: 'Devansh Patel', attendance: '74.2%' },
      { id: 'std-4', roll_no: '21CS004', name: 'Ishita Gupta', attendance: '81.5%' },
      { id: 'std-5', roll_no: '21CS005', name: 'Kabir Mehta', attendance: '68.0%' },
      { id: 'std-6', roll_no: '21CS006', name: 'Priya Nair', attendance: '95.0%' },
      { id: 'std-7', roll_no: '21CS007', name: 'Rohan Deshmukh', attendance: '71.4%' },
      { id: 'std-8', roll_no: '21CS008', name: 'Sneha Kulkarni', attendance: '84.0%' },
    ];

    return NextResponse.json({
      isDemo: true,
      overallPercentage,
      totalAttended,
      totalConducted,
      totalAbsent: totalConducted - totalAttended,
      subjects: subjectsWithMetrics,
      recentLogs,
      enrolledStudents,
    });
  } catch (error) {
    console.error('Attendance API error:', error);
    return NextResponse.json({ error: 'Failed to fetch attendance' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const supabase = createServiceClient();
  try {
    const user = await requestUser(request, supabase);
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    if (!hasStaffAccess(user))
      return NextResponse.json({ error: 'Faculty access required.' }, { status: 403 });

    const body = await request.json().catch(() => null);
    const records = body?.records;
    const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
    if (!Array.isArray(records) || !records.length || records.length > 1000 ||
        typeof body.subject_id !== 'string' || !uuid.test(body.subject_id) ||
        typeof body.lecture_date !== 'string' || !recordDate(body.lecture_date) ||
        body.lecture_date > campusToday() || !timeSlots.includes(body.slot_time) ||
        !records.every(row => typeof row?.student_id === 'string' && uuid.test(row.student_id) &&
          ['present', 'absent', 'late', 'excused'].includes(row.status))) {
      return NextResponse.json({ error: 'Choose a course, class date, time and valid marks.' }, { status: 400 });
    }
    const [course, students, prior] = await Promise.all([
      supabase.from('subjects').select('department, semester').eq('id', body.subject_id).maybeSingle(),
      supabase.from('profiles').select('id, department, semester', { count: 'exact' }).eq('role', 'student'),
      supabase.from('attendance_records').select('id').eq('subject_id', body.subject_id)
        .eq('lecture_date', body.lecture_date).eq('slot_time', body.slot_time).limit(1),
    ]);
    if (course.error || students.error || prior.error) throw Error('Cannot verify register');
    if (prior.data.length) return NextResponse.json({ error: 'Attendance already recorded.' }, { status: 409 });
    const ids = new Set(records.map(row => row.student_id));
    const cohort = students.data.filter(student => course.data && inCohort(student, course.data));
    if (students.count !== students.data.length || ids.size !== records.length ||
        ids.size !== cohort.length || !cohort.every(student => ids.has(student.id))) {
      return NextResponse.json({ error: 'The roster has changed. Reload before marking attendance.' }, { status: 422 });
    }
    const { error } = await supabase.from('attendance_records').insert(
      records.map(row => ({
        // A retry or simultaneous submission collides on the primary key.
        id: createHash('sha256').update(JSON.stringify([
          row.student_id, body.subject_id, body.lecture_date, body.slot_time,
        ])).digest('hex').slice(0, 32),
        student_id: row.student_id,
        subject_id: body.subject_id,
        lecture_date: body.lecture_date,
        slot_time: body.slot_time,
        status: row.status,
        marked_by: user.id,
      }))
    );
    if (error?.code === '23505') return NextResponse.json({ error: 'Attendance already recorded.' }, { status: 409 });
    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: `Roll-call attendance recorded successfully for ${records.length} students.`,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Attendance submit error:', error);
    return NextResponse.json({ error: 'Failed to record attendance' }, { status: 500 });
  }
}
