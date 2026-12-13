import { NextResponse } from 'next/server';

import { createServiceClient, requestUser } from '@/lib/supabase/server';

async function liveCampus(request: Request) {
  const db = createServiceClient();
  const user = await requestUser(request, db);
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const profile = await db.from('profiles').select('department,semester').eq('id', user.id).single();
  if (profile.error) throw profile.error;
  const { department, semester } = profile.data;
  const cohort = department?.trim().toLowerCase();
  const [schedule, results, notices, catalog] = await Promise.all([
    cohort && semester ? db.from('timetable_slots')
      .select('day_of_week,start_time,end_time,subject_id,faculty_name,room,department', { count: 'exact' })
      .eq('semester', semester).order('start_time') : null,
    db.from('student_grades').select('id,semester,subject_id,internal_marks,end_term_marks,grade,credits')
      .eq('student_id', user.id).order('semester', { ascending: false }).order('created_at'),
    db.from('college_notices').select('id,title,category,urgent,published_at,published_by,content')
      .lte('published_at', new Date().toISOString()).order('published_at', { ascending: false }),
    db.from('subjects').select('id,name,code'),
  ]);
  if (schedule?.error || results.error || notices.error || catalog.error) throw Error('Campus records unavailable');

  const courses = new Map(catalog.data.map(course => [course.id, course]));
  function subject(id: string) {
    const course = courses.get(id);
    return { code: course?.code ?? '', subject: course?.name ?? 'Course unavailable' };
  }
  if (schedule && schedule.count !== schedule.data.length) throw Error('Incomplete timetable');
  const slots = (schedule?.data ?? []).filter(row => row.department?.trim().toLowerCase() === cohort);
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
  return NextResponse.json({
    isDemo: false,
    hasCohort: Boolean(schedule),
    timetable: [...new Set(slots.map(row => row.day_of_week))].map(day => ({
      day,
      slots: slots.filter(row => row.day_of_week === day).map(row => ({
        ...subject(row.subject_id), faculty: row.faculty_name, room: row.room, type: 'Class',
        time: row.start_time.slice(0, 5) + ' - ' + row.end_time.slice(0, 5),
      })),
    })),
    marksheets: [...new Set(results.data.map(row => row.semester))].map(semester => ({
      semester,
      rows: results.data.filter(row => row.semester === semester).map(row => ({
        id: row.id, ...subject(row.subject_id), internal: row.internal_marks ?? '—', endTerm: row.end_term_marks ?? '—',
        total: row.internal_marks == null || row.end_term_marks == null ? '—'
          : Math.round((Number(row.internal_marks) + Number(row.end_term_marks)) * 100) / 100,
        grade: row.grade || '—', credits: row.credits ?? '—', status: row.grade ? 'Published' : 'Pending',
      })),
    })),
    notices: notices.data.map(row => ({
      id: row.id, title: row.title, urgent: Boolean(row.urgent), category: row.category || 'general',
      date: date.format(new Date(row.published_at)), department: row.published_by || 'Campus', summary: row.content,
    })),
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function GET(request: Request) {
  try {
    if (request.headers.has('authorization')) return await liveCampus(request);
    // 1. Weekly Timetable
    const timetable = [
      {
        day: 'Monday',
        slots: [
          { time: '09:00 - 10:00', code: 'CS501', subject: 'Design & Analysis of Algorithms', room: 'LT-402', faculty: 'Dr. Ramesh Kulkarni', type: 'Lecture' },
          { time: '10:15 - 11:15', code: 'CS502', subject: 'Database Management Systems', room: 'LT-401', faculty: 'Prof. Sunita Rao', type: 'Lecture' },
          { time: '11:30 - 12:30', code: 'CS504', subject: 'Computer Networks & Security', room: 'LT-402', faculty: 'Dr. Anand Iyer', type: 'Lecture' },
          { time: '14:00 - 16:00', code: 'CS506L', subject: 'Full Stack Web Lab', room: 'Computing Center 2', faculty: 'Prof. Vivek Sharma', type: 'Lab' },
        ],
      },
      {
        day: 'Tuesday',
        slots: [
          { time: '09:00 - 10:00', code: 'CS503', subject: 'Operating Systems & Architecture', room: 'LT-401', faculty: 'Prof. Meera Sen', type: 'Lecture' },
          { time: '10:15 - 11:15', code: 'CS505', subject: 'Theory of Computation', room: 'LT-403', faculty: 'Dr. Vikram Joshi', type: 'Lecture' },
          { time: '11:30 - 12:30', code: 'CS501', subject: 'Design & Analysis of Algorithms', room: 'LT-402', faculty: 'Dr. Ramesh Kulkarni', type: 'Tutorial' },
          { time: '14:00 - 16:00', code: 'CS502L', subject: 'DBMS Implementation Lab', room: 'Database Lab 1', faculty: 'Prof. Sunita Rao', type: 'Lab' },
        ],
      },
      {
        day: 'Wednesday',
        slots: [
          { time: '09:00 - 10:00', code: 'CS502', subject: 'Database Management Systems', room: 'LT-401', faculty: 'Prof. Sunita Rao', type: 'Lecture' },
          { time: '10:15 - 11:15', code: 'CS504', subject: 'Computer Networks & Security', room: 'LT-402', faculty: 'Dr. Anand Iyer', type: 'Lecture' },
          { time: '11:30 - 12:30', code: 'CS503', subject: 'Operating Systems & Architecture', room: 'LT-401', faculty: 'Prof. Meera Sen', type: 'Lecture' },
          { time: '14:00 - 15:30', code: 'OE501', subject: 'Technical Communication & Seminars', room: 'Seminar Hall 3', faculty: 'Dr. Shalini Menon', type: 'Seminar' },
        ],
      },
      {
        day: 'Thursday',
        slots: [
          { time: '09:00 - 10:00', code: 'CS505', subject: 'Theory of Computation', room: 'LT-403', faculty: 'Dr. Vikram Joshi', type: 'Lecture' },
          { time: '10:15 - 11:15', code: 'CS501', subject: 'Design & Analysis of Algorithms', room: 'LT-402', faculty: 'Dr. Ramesh Kulkarni', type: 'Lecture' },
          { time: '11:30 - 12:30', code: 'CS503', subject: 'Operating Systems & Architecture', room: 'LT-401', faculty: 'Prof. Meera Sen', type: 'Lecture' },
          { time: '14:00 - 16:00', code: 'CS507P', subject: 'Mini-Project Lab', room: 'Innovation Lab', faculty: 'Dr. Ramesh Kulkarni', type: 'Project' },
        ],
      },
      {
        day: 'Friday',
        slots: [
          { time: '09:00 - 10:00', code: 'CS504', subject: 'Computer Networks & Security', room: 'LT-402', faculty: 'Dr. Anand Iyer', type: 'Lecture' },
          { time: '10:15 - 11:15', code: 'CS502', subject: 'Database Management Systems', room: 'LT-401', faculty: 'Prof. Sunita Rao', type: 'Lecture' },
          { time: '11:30 - 12:30', code: 'CS505', subject: 'Theory of Computation', room: 'LT-403', faculty: 'Dr. Vikram Joshi', type: 'Tutorial' },
          { time: '14:00 - 16:00', code: 'CS508', subject: 'Placement Preparation & Mock OA', room: 'Auditorium 2', faculty: 'Training & Placement Cell', type: 'Workshop' },
        ],
      },
      {
        day: 'Saturday',
        slots: [
          { time: '09:30 - 11:30', code: 'CLUB', subject: 'Competitive Programming & Hackathons', room: 'CS Lab 4', faculty: 'ACM Student Chapter', type: 'Club' },
          { time: '11:45 - 13:00', code: 'EXT', subject: 'Open Source Mentorship Circle', room: 'Online / Lab 1', faculty: 'Alumni Network', type: 'Mentorship' },
        ],
      },
    ];

    // 2. Grades & Marksheet
    const gradesData = {
      cgpa: 8.74,
      totalCreditsEarned: 104,
      degreeCreditsRequired: 160,
      totalSemesters: 5,
      currentSemester: 5,
      semesters: [
        { semester: 1, sgpa: 8.42, credits: 20 },
        { semester: 2, sgpa: 8.65, credits: 22 },
        { semester: 3, sgpa: 8.80, credits: 21 },
        { semester: 4, sgpa: 9.05, credits: 21 },
        { semester: 5, sgpa: 8.78, credits: 20 },
      ],
      currentMarksheet: [
        { code: 'CS501', subject: 'Design & Analysis of Algorithms', internal: 28, endTerm: 64, total: 92, grade: 'O', credits: 4, status: 'Passed' },
        { code: 'CS502', subject: 'Database Management Systems', internal: 27, endTerm: 61, total: 88, grade: 'A+', credits: 4, status: 'Passed' },
        { code: 'CS503', subject: 'Operating Systems & Architecture', internal: 24, endTerm: 58, total: 82, grade: 'A', credits: 4, status: 'Passed' },
        { code: 'CS504', subject: 'Computer Networks & Security', internal: 29, endTerm: 65, total: 94, grade: 'O', credits: 4, status: 'Passed' },
        { code: 'CS505', subject: 'Theory of Computation', internal: 22, endTerm: 54, total: 76, grade: 'B+', credits: 4, status: 'Passed' },
        { code: 'CS506L', subject: 'Full Stack Web Lab', internal: 29, endTerm: 68, total: 97, grade: 'O', credits: 2, status: 'Passed' },
      ],
    };

    // 3. Fees & Dues
    const feesData = {
      academicYear: '2026 - 2027',
      totalDue: 0,
      tuitionFee: { amount: 65000, status: 'Paid', receiptNo: 'REC-2026-CS-0842', paidOn: '2026-07-24' },
      examFee: { amount: 3500, status: 'Paid', receiptNo: 'REC-2026-EX-1290', paidOn: '2026-08-10' },
      libraryDues: { amount: 0, status: 'No Dues', clearDate: '2026-08-30' },
      hostelFee: { amount: 45000, status: 'Paid', receiptNo: 'REC-2026-HS-0421', paidOn: '2026-07-26' },
      transactions: [
        { id: 'tx-1', date: '2026-08-10', desc: 'Semester 5 Examination & Grade Card Fee', amount: '₹3,500', method: 'UPI / NetBanking', status: 'Success' },
        { id: 'tx-2', date: '2026-07-26', desc: 'Hostel & Mess Maintenance Fee (Odd Sem)', amount: '₹45,000', method: 'Debit Card', status: 'Success' },
        { id: 'tx-3', date: '2026-07-24', desc: 'Semester 5 Tuition & Laboratory Infrastructure', amount: '₹65,000', method: 'NEFT / RTGS', status: 'Success' },
      ],
    };

    // 4. College Circulars & Notices
    const notices = [
      {
        id: 'not-1',
        title: 'Mid-Semester Examinations Schedule & Seating Allotment (Fall 2026)',
        category: 'exam',
        urgent: true,
        date: '2026-09-03',
        department: 'Controller of Examinations',
        summary: 'Mid-term exams commence on September 24, 2026. Hall tickets will be downloadable from the portal starting Sept 18. Strict 75% attendance criteria applies.',
      },
      {
        id: 'not-2',
        title: 'Google & Microsoft Campus Placement Drive Registration Deadline Extension',
        category: 'placement',
        urgent: true,
        date: '2026-09-02',
        department: 'Training & Placement Cell',
        summary: 'Eligible students for SWE roles must submit resumes and verify their CGPA by September 18, 11:59 PM.',
      },
      {
        id: 'not-3',
        title: 'National Hackathon & Innovation Expo 2026 — Project Registrations Open',
        category: 'event',
        urgent: false,
        date: '2026-08-31',
        department: 'Center for Innovation & Research',
        summary: 'Inter-collegiate 36-hour hackathon with cash prizes up to ₹5,00,000. Submit team abstracts by September 15.',
      },
      {
        id: 'not-4',
        title: 'Central Library Extended Hours During Examination Preparation Period',
        category: 'academic',
        urgent: false,
        date: '2026-08-28',
        department: 'Central University Library',
        summary: 'Library study rooms and digital terminals will remain open 24x7 from September 10 through October 15.',
      },
      {
        id: 'not-5',
        title: 'Institutional Holiday Notification: Gandhi Jayanti & University Foundation Day',
        category: 'holiday',
        urgent: false,
        date: '2026-08-25',
        department: 'Registrar Office',
        summary: 'Classes will remain suspended on October 2nd. Regular lectures resume October 3rd according to Friday timetable.',
      },
    ];

    // 5. Exam Hall Ticket / Admit Card
    const hallTicket = {
      examTitle: 'Fall 2026 Mid-Semester Regular Examination',
      sessionName: 'Odd Semester 2026 - 2027',
      rollNo: '2023BCSE042',
      regNo: 'REG/2023/8492',
      studentName: 'Priyanshu Sharma',
      degree: 'Bachelor of Technology (B.Tech)',
      department: 'Computer Science & Engineering',
      semester: 5,
      examCenter: 'Academic Block 4, South Campus Center (LT-400 Wing)',
      seatNo: 'Desk B-204-18',
      clearanceStatus: 'ELIGIBLE (Attendance 81.2% > 75% Statutory Cutoff)',
      provostClearance: 'NO DUES CLEARED',
      barcode: 'ATH-EXAM-2026-BCSE042-HT',
      issueDate: '2026-09-04',
      schedule: [
        { code: 'CS501', subject: 'Design & Analysis of Algorithms', date: '2026-09-24', time: '09:30 AM - 12:30 PM', room: 'LT-402', session: 'Morning', status: 'Scheduled' },
        { code: 'CS502', subject: 'Database Management Systems', date: '2026-09-26', time: '09:30 AM - 12:30 PM', room: 'LT-401', session: 'Morning', status: 'Scheduled' },
        { code: 'CS503', subject: 'Operating Systems & Architecture', date: '2026-09-28', time: '09:30 AM - 12:30 PM', room: 'LT-401', session: 'Morning', status: 'Scheduled' },
        { code: 'CS504', subject: 'Computer Networks & Security', date: '2026-09-30', time: '09:30 AM - 12:30 PM', room: 'LT-402', session: 'Morning', status: 'Scheduled' },
        { code: 'CS505', subject: 'Theory of Computation', date: '2026-10-03', time: '09:30 AM - 12:30 PM', room: 'LT-403', session: 'Morning', status: 'Scheduled' },
      ],
      rules: [
        'Candidates MUST carry this printed Admit Card and their official Athenaeum Smart Student ID card to all examination halls.',
        'Reporting time is strictly 30 minutes before exam commencement. Gates close 15 minutes after session starts.',
        'Calculators (unless explicitly permitted by paper setter), smart watches, and mobile phones are strictly prohibited.',
        'Violation of instructions will invite immediate rustication under the University Examination Disciplinary Code.',
      ],
    };

    // 6. Central Digital Library Catalog & Active Loans
    const library = {
      stats: {
        borrowLimit: 6,
        currentlyIssued: 2,
        fineDue: 0,
        readingHoursLogged: 48,
      },
      issued: [
        { 
          id: 'lib-iss-1', 
          bookTitle: 'Introduction to Algorithms (CLRS 4th Edition)', 
          author: 'Thomas H. Cormen, Charles E. Leiserson', 
          accessionNo: 'CS-ALGO-4029', 
          issueDate: '2026-08-20', 
          dueDate: '2026-09-19', 
          status: 'Active Loan', 
          renewable: true 
        },
        { 
          id: 'lib-iss-2', 
          bookTitle: 'Database System Concepts (7th Edition)', 
          author: 'Abraham Silberschatz, Henry F. Korth', 
          accessionNo: 'CS-DBMS-1092', 
          issueDate: '2026-08-22', 
          dueDate: '2026-09-21', 
          status: 'Active Loan', 
          renewable: true 
        },
      ],
      catalog: [
        { 
          id: 'lib-cat-1', 
          title: 'Introduction to Algorithms (4th Edition)', 
          authors: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest', 
          isbn: '978-0262046305', 
          callNo: '005.1 COR', 
          rack: 'Stack 4, Bay B, Shelf 2', 
          availableCopies: 4, 
          totalCopies: 10, 
          category: 'Computer Science', 
          courseCode: 'CS501' 
        },
        { 
          id: 'lib-cat-2', 
          title: 'Operating System Concepts (10th Edition)', 
          authors: 'Abraham Silberschatz, Peter B. Galvin, Greg Gagne', 
          isbn: '978-1119800361', 
          callNo: '005.43 SIL', 
          rack: 'Stack 4, Bay C, Shelf 1', 
          availableCopies: 2, 
          totalCopies: 8, 
          category: 'Systems', 
          courseCode: 'CS503' 
        },
        { 
          id: 'lib-cat-3', 
          title: 'Computer Networking: A Top-Down Approach', 
          authors: 'James Kurose, Keith Ross', 
          isbn: '978-0136681557', 
          callNo: '004.6 KUR', 
          rack: 'Stack 5, Bay A, Shelf 3', 
          availableCopies: 6, 
          totalCopies: 12, 
          category: 'Networks', 
          courseCode: 'CS504' 
        },
        { 
          id: 'lib-cat-4', 
          title: 'Database System Concepts (7th Edition)', 
          authors: 'Abraham Silberschatz, Henry F. Korth, S. Sudarshan', 
          isbn: '978-0078022159', 
          callNo: '005.74 SIL', 
          rack: 'Stack 3, Bay D, Shelf 4', 
          availableCopies: 1, 
          totalCopies: 9, 
          category: 'Databases', 
          courseCode: 'CS502' 
        },
        { 
          id: 'lib-cat-5', 
          title: 'Introduction to the Theory of Computation', 
          authors: 'Michael Sipser', 
          isbn: '978-1133187790', 
          callNo: '511.3 SIP', 
          rack: 'Stack 2, Bay A, Shelf 1', 
          availableCopies: 5, 
          totalCopies: 7, 
          category: 'Theoretical CS', 
          courseCode: 'CS505' 
        },
        { 
          id: 'lib-cat-6', 
          title: 'Designing Data-Intensive Applications', 
          authors: 'Martin Kleppmann', 
          isbn: '978-1449373320', 
          callNo: '005.75 KLE', 
          rack: 'Stack 6, Bay B, Shelf 2', 
          availableCopies: 3, 
          totalCopies: 6, 
          category: 'Distributed Systems', 
          courseCode: 'CS506L' 
        },
        { 
          id: 'lib-cat-7', 
          title: 'Cracking the Coding Interview', 
          authors: 'Gayle Laakmann McDowell', 
          isbn: '978-0984782857', 
          callNo: '005.1076 MCD', 
          rack: 'Reference Section, Bay R1', 
          availableCopies: 0, 
          totalCopies: 5, 
          category: 'Career & Placement', 
          courseCode: 'CS508' 
        },
        { 
          id: 'lib-cat-8', 
          title: 'Deep Learning', 
          authors: 'Ian Goodfellow, Yoshua Bengio, Aaron Courville', 
          isbn: '978-0262035613', 
          callNo: '006.31 GOO', 
          rack: 'Stack 7, Bay C, Shelf 3', 
          availableCopies: 4, 
          totalCopies: 5, 
          category: 'Artificial Intelligence', 
          courseCode: 'AI601' 
        },
      ],
    };

    return NextResponse.json({
      isDemo: true,
      timetable,
      grades: gradesData,
      fees: feesData,
      notices,
      hallTicket,
      library,
    });
  } catch (error) {
    console.error('ERP API error:', error);
    return NextResponse.json({ error: 'Failed to fetch ERP data' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json().catch(() => null);
    if (request.headers.has('authorization') || payload?.demo !== true) {
      return NextResponse.json({ error: 'Sample requests only. Use the signed-in library for real loans.' }, { status: 400 });
    }
    const { action } = payload;

    if (action === 'reserve-book') {
      return NextResponse.json({
        success: true,
        message: 'Sample hold recorded for this session.',
        reservationId: `RES-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        pickupWindow: '24 Hours',
      });
    }

    if (action === 'renew-book') {
      return NextResponse.json({
        success: true,
        message: 'Sample loan extended by 14 days.',
        newDueDate: '2026-10-05',
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('ERP POST error:', err);
    return NextResponse.json({ error: 'Unable to process this library action.' }, { status: 500 });
  }
}
