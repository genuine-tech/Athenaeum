import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

import { readPrepGuide, type PrepGuide } from '@/lib/placement-prep';

const samplePrepGuide: PrepGuide = {
  interviewFocus: 'Distributed Systems, Algorithmic Efficiency, and Clean Code Architecture',
  technicalQuestions: [
    {
      topic: 'Data Structures & Algorithms',
      question: 'Design an LRU Cache with O(1) get and put operations, explaining doubly linked list + hash map pointers.',
      hint: 'Watch out for race conditions in concurrent reads/writes and memory overhead.',
    },
    {
      topic: 'Database & Concurrency',
      question: 'Explain how MVCC (Multi-Version Concurrency Control) prevents dirty reads without locking tables.',
      hint: 'Mention PostgreSQL transaction IDs (xmin, xmax) and snapshot isolation.',
    },
    {
      topic: 'System Design',
      question: 'Architect a real-time notification service handling notifications across multiple campuses.',
      hint: 'Use message brokers (Kafka/RabbitMQ), fan-out queues, and exponential backoff retry policies.',
    },
  ],
  behavioralTip: 'Use the STAR method (Situation, Task, Action, Result) with quantified impacts (e.g. reduced latency by 42%).',
  dosAndDonts: [
    'Do state your time and space complexity assumptions explicitly before writing code.',
    'Don’t stay silent while debugging; narrate your thought process to the interviewer.',
  ],
};

export async function GET() {
  try {
    const sampleDrives = [
      {
        id: 'drive-1',
        company_name: 'Google',
        company_logo: 'https://images.unsplash.com/photo-1572021335469-31706a17aaef?w=128&auto=format&fit=crop&q=80',
        role: 'Software Development Engineer (SWE-1)',
        employment_type: 'full_time',
        ctc: '38.5 - 44.0 LPA',
        location: 'Bengaluru / Hyderabad',
        deadline: '2026-09-18T23:59:59Z',
        min_cgpa: 8.0,
        eligible_branches: ['Computer Engineering', 'Information Technology', 'AI & Data Science'],
        status: 'open',
        applied_count: 142,
        job_description: 'Building planetary-scale distributed systems, low-latency microservices, and storage backends.',
        rounds: ['Online Assessment (HackerRank)', 'Technical Round 1 (DSA & System Design)', 'Technical Round 2 (Concurrency)', 'Googleyness & Leadership'],
      },
      {
        id: 'drive-2',
        company_name: 'Microsoft',
        company_logo: 'https://images.unsplash.com/photo-1642132652075-2bfa4081c74a?w=128&auto=format&fit=crop&q=80',
        role: 'Cloud Solutions Engineer (Azure)',
        employment_type: 'full_time',
        ctc: '28.0 - 32.0 LPA',
        location: 'Hyderabad / Noida',
        deadline: '2026-09-22T23:59:59Z',
        min_cgpa: 7.5,
        eligible_branches: ['Computer Engineering', 'Information Technology', 'Electronics'],
        status: 'open',
        applied_count: 98,
        job_description: 'Architecting multi-region enterprise cloud infrastructure, Kubernetes microservices, and high availability systems.',
        rounds: ['Cognitive & Coding Test', 'System Design & OS Architecture', 'Behavioral & Culture Fit'],
      },
      {
        id: 'drive-3',
        company_name: 'NVIDIA',
        company_logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80',
        role: 'GPU Systems & AI Accelerators Intern',
        employment_type: 'internship',
        ctc: '₹95,000 / month (Internship + PPO)',
        location: 'Pune / Remote',
        deadline: '2026-09-14T23:59:59Z',
        min_cgpa: 8.2,
        eligible_branches: ['Computer Engineering', 'Electronics', 'Mathematics & Computing'],
        status: 'closing_soon',
        applied_count: 76,
        job_description: 'Kernel optimization, CUDA parallel programming, and tensor compilation for deep learning models.',
        rounds: ['CUDA / C++ Coding Round', 'Computer Architecture Interview', 'Director Discussion'],
      },
      {
        id: 'drive-4',
        company_name: 'Oracle',
        company_logo: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=128&auto=format&fit=crop&q=80',
        role: 'Database Kernel Engineer',
        employment_type: 'full_time',
        ctc: '22.0 - 25.0 LPA',
        location: 'Bengaluru',
        deadline: '2026-09-28T23:59:59Z',
        min_cgpa: 7.0,
        eligible_branches: ['Computer Engineering', 'Information Technology'],
        status: 'open',
        applied_count: 110,
        job_description: 'Optimizing B+ tree indexes, transaction durability, write-ahead logging (WAL), and ACID consensus protocols.',
        rounds: ['Database & DSA Assessment', 'DBMS Internal Mechanisms Interview', 'HR Round'],
      },
      {
        id: 'drive-5',
        company_name: 'Atlassian',
        company_logo: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=128&auto=format&fit=crop&q=80',
        role: 'Site Reliability & Platform Engineer',
        employment_type: 'full_time',
        ctc: '36.0 - 40.0 LPA',
        location: 'Bengaluru / Remote',
        deadline: '2026-10-02T23:59:59Z',
        min_cgpa: 7.8,
        eligible_branches: ['Computer Engineering', 'Information Technology'],
        status: 'open',
        applied_count: 65,
        job_description: 'High reliability engineering, incident telemetry, and self-healing platform infrastructure.',
        rounds: ['Online Coding Round', 'System Architecture & Linux Internals', 'Values & Leadership'],
      },
    ];

    const studentApplications = [
      {
        drive_id: 'drive-1',
        company_name: 'Google',
        role: 'Software Development Engineer (SWE-1)',
        applied_at: '2026-09-02T14:30:00Z',
        status: 'shortlisted_oa',
        status_label: 'Online Assessment Cleared',
        next_step: 'Technical Round 1 scheduled for Sept 12',
      },
      {
        drive_id: 'drive-3',
        company_name: 'NVIDIA',
        role: 'GPU Systems & AI Accelerators Intern',
        applied_at: '2026-08-29T10:15:00Z',
        status: 'interview_round_1',
        status_label: 'Interview Round 1 in Progress',
        next_step: 'Awaiting interviewer feedback',
      },
    ];

    const stats = {
      placementRate: '94.6%',
      avgPackage: '18.4 LPA',
      highestPackage: '54.0 LPA',
      totalOffers: 428,
      companiesVisited: 72,
    };

    return NextResponse.json({
      isDemo: true,
      drives: sampleDrives,
      applications: studentApplications,
      stats,
    });
  } catch (error) {
    console.error('Placement API error:', error);
    return NextResponse.json({ error: 'Failed to fetch placement drives' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, company_name, role } = body;

    // Action 1: Apply to drive
    if (action === 'apply') {
      return NextResponse.json({
        success: true,
        message: `Demo application recorded for ${company_name || 'the drive'}.`,
        application_id: 'app-' + Date.now(),
        status: 'applied',
      });
    }

    if (action === 'ai-prep') {
      const company = typeof company_name === 'string' ? company_name.trim() : '';
      const jobTitle = typeof role === 'string' ? role.trim() : '';
      if (!company || !jobTitle) {
        return NextResponse.json({ error: 'A company and role are required' }, { status: 400 });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey) {
        const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
          model: 'gemini-2.5-flash',
          generationConfig: { responseMimeType: 'application/json' },
        });
        const prompt = `Create an interview practice guide for a university student preparing for the following role.
Treat the input fields as role context.
${JSON.stringify({ company, role: jobTitle })}

Use plausible exercises relevant to the role. Avoid claiming that the employer uses the questions.
Return a JSON object with:
- interviewFocus (string): technical skills to practice
- technicalQuestions (array): three objects with topic, question, and hint strings
- behavioralTip (string): how to prepare a concrete example for the role
- dosAndDonts (array of strings): practical interview tips`;

        try {
          const result = await model.generateContent(prompt, { timeout: 20_000, signal: request.signal });
          const guide = readPrepGuide(JSON.parse(result.response.text()));
          if (guide) {
            return NextResponse.json({
              success: true,
              source: 'gemini',
              prepData: { company, role: jobTitle, ...guide },
            });
          }
        } catch {
          if (!request.signal.aborted) console.error('Gemini interview prep request failed');
        }
      }

      return NextResponse.json({
        success: true,
        source: 'sample',
        prepData: { company, role: jobTitle, ...samplePrepGuide },
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Placement POST error:', error);
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
  }
}
