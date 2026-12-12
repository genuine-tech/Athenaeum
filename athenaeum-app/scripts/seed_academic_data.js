/**
 * Seed comprehensive realistic academic dummy data into Athenaeum
 * - 17 diverse academic resources across 5 subjects
 * - Outdated 2019 syllabus (freshness = 0.32) for F-07 demo
 * - Pending approval & needs review items for F-14 Moderation demo
 * - Real 768-dim vector embeddings via Gemini for semantic search & RAG
 * - Pre-cached study aids (quiz, flashcards, summary)
 */

import { createClient } from '@supabase/supabase-js';
import { GoogleGenerativeAI } from '@google/generative-ai';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const geminiKey = process.env.GEMINI_API_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const genAI = new GoogleGenerativeAI(geminiKey || '');

// A missing vector keeps the passage readable without distorting semantic rankings.
async function getEmbedding(text) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-embedding-001' });
    const res = await model.embedContent({
      content: { parts: [{ text: text.slice(0, 2000) }] },
      outputDimensionality: 768,
    });
    const values = res.embedding.values;
    if (values.length !== 768 || !values.every(Number.isFinite)) throw Error();
    return values;
  } catch {
    console.warn('Gemini embedding unavailable. Keeping this passage for text search only.');
    return null;
  }
}

async function seed() {
  console.log('🚀 Starting Athenaeum Academic Data Seeding...');

  // 1. Fetch existing subjects and profiles
  const { data: subjects } = await supabase.from('subjects').select('*');
  const { data: profiles } = await supabase.from('profiles').select('*');

  if (!subjects || subjects.length === 0) {
    console.error('No subjects found in database! Please seed subjects first.');
    return;
  }

  const uploaderId = profiles?.[0]?.id || null;

  const subMap = {};
  subjects.forEach(s => {
    subMap[s.name] = s.id;
  });

  const dsId = subMap['Data Structures'];
  const dbmsId = subMap['Database Management Systems'];
  const cnId = subMap['Computer Networks'];
  const osId = subMap['Operating Systems'];
  const mlId = subMap['Machine Learning'];

  console.log('Subjects mapped:', { dsId, dbmsId, cnId, osId, mlId });

  // 2. Define resources
  const resourcesToSeed = [
    // --- Data Structures ---
    {
      subject_id: dsId,
      title: 'Complete AVL Tree & Red-Black Tree Self-Balancing Guide',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/avl-rbt-guide.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Comprehensive analysis of height-balanced binary search trees. Covers AVL balance factor calculations (-1, 0, 1), LL, RR, LR, and RL rotation mechanics with step-by-step illustrations. Details Red-Black tree properties (root black property, red node black children property, black height invariance) and insertion fixup algorithms. Compares search vs insertion trade-offs: AVL provides faster O(log n) lookups due to strict balancing, while Red-Black trees offer faster insertions and deletions.',
      ai_tags: ['AVL Trees', 'Red-Black Trees', 'Rotations', 'Binary Search Trees', 'Tree Rebalancing', 'Time Complexity'],
      ai_confidence: 0.96,
      status: 'ready',
      freshness_score: 1.0,
      upvotes: 28,
      downvotes: 1,
      chunks: [
        'An AVL tree is a self-balancing binary search tree where the difference between heights of left and right subtrees (balance factor) cannot be more than 1 for all nodes. When an insertion or deletion unbalances a node, four rotation cases restore balance: Left-Left (LL Single Right Rotation), Right-Right (RR Single Left Rotation), Left-Right (LR Double Rotation: Left child rotate left, then root rotate right), and Right-Left (RL Double Rotation). Search time complexity is strictly O(log n).',
        'Red-Black trees maintain logarithmic height balance using color rules: Every node is either red or black, root is always black, red nodes cannot have red children (no two consecutive red nodes), and every path from a node to descendant leaves contains the exact same number of black nodes (black height). Red-Black trees require at most 2 rotations during insertion and at most 3 during deletion, making them ideal for Linux kernel scheduler and C++ std::map.',
      ],
      aid: {
        summary: {
          tldr: 'Master AVL and Red-Black tree rebalancing with precise rotation rules and asymptotic complexity comparisons.',
          keyFormulas: [
            'Balance Factor = Height(Left Subtree) - Height(Right Subtree)',
            'Maximum AVL Height: h < 1.44 log2(N + 2) - 0.328',
            'Red-Black Tree Max Height: h <= 2 log2(N + 1)',
          ],
          examTips: [
            'For AVL questions, always recalculate balance factors bottom-up from the newly inserted leaf to the root.',
            'Double rotations (LR and RL) always bring the grandchild to the sub-root position.',
          ],
        },
        quiz: [
          {
            question: 'What is the maximum allowed balance factor in a valid AVL tree?',
            options: ['0 only', '-1, 0, or 1', 'Up to 2', 'Any positive integer'],
            correctIndex: 1,
            explanation: 'In AVL trees, the balance factor of every node must be in the set {-1, 0, +1}. Any node exceeding this range requires rotation.',
          },
          {
            question: 'Which rotation is required when a node is inserted into the right subtree of a left child (LR case)?',
            options: ['Single Left Rotation', 'Single Right Rotation', 'Double Rotation: Left then Right', 'Triple Rotation'],
            correctIndex: 2,
            explanation: 'An LR imbalance is corrected by first rotating the left child left, followed by rotating the parent right.',
          },
          {
            question: 'In a Red-Black Tree, what is the maximum height relative to node count N?',
            options: ['log2(N)', '2 * log2(N + 1)', 'N / 2', 'sqrt(N)'],
            correctIndex: 1,
            explanation: 'Because no path can have two consecutive red nodes and all paths have equal black height, the longest path is at most twice the shortest, giving max height 2 * log2(N + 1).',
          },
        ],
        flashcards: [
          { front: 'AVL Balance Factor Formula', back: 'Balance Factor = Height(Left Subtree) - Height(Right Subtree)' },
          { front: 'When is AVL preferred over Red-Black Tree?', back: 'When lookup/search frequency far exceeds insertion and deletion operations (AVL has tighter height bound).' },
          { front: 'Red-Black Tree Root Property', back: 'The root of every valid Red-Black Tree must ALWAYS be colored Black.' },
        ],
      },
    },
    {
      subject_id: dsId,
      title: 'Graph Algorithms Master Notes: Dijkstra, Bellman-Ford & Floyd-Warshall',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/graph-algorithms.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Rigorous breakdown of single-source and all-pairs shortest path graph algorithms. Analyzes Dijkstra greedy strategy with min-heap priority queues O((V+E) log V). Covers Bellman-Ford dynamic relaxation O(V*E) and negative cycle detection. Explains Floyd-Warshall all-pairs dynamic programming O(V^3) with recurrence matrix relations.',
      ai_tags: ['Graph Algorithms', 'Dijkstra', 'Bellman-Ford', 'Floyd-Warshall', 'Shortest Path', 'Dynamic Programming'],
      ai_confidence: 0.95,
      status: 'ready',
      freshness_score: 0.95,
      upvotes: 22,
      downvotes: 0,
      chunks: [
        'Dijkstra algorithm finds the shortest path from a single source node to all other vertices in a weighted graph with non-negative edge weights. Using an adjacency list and a binary min-heap priority queue, its time complexity is O((V + E) log V). If negative weight edges exist, Dijkstra fails because it assumes once a vertex is marked visited with minimum distance, no shorter path can exist.',
        'Bellman-Ford handles graphs with negative edge weights and detects negative weight cycles. It operates by relaxing all edges |V| - 1 times. If a further relaxation reduces any distance on the |V|-th iteration, a negative weight cycle exists reachable from the source. Time complexity is O(V * E).',
      ],
    },
    {
      subject_id: dsId,
      title: 'Data Structures End-Semester Examination 2024 (Question Paper with Solution Key)',
      resource_type: 'question_paper',
      academic_year: '2023-2024',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/ds-endsem-2024.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Official End-Semester Examination paper for Data Structures (Course Code CS201). Features sections on asymptotic notation proofs, AVL tree construction from keys [50, 20, 60, 10, 8, 15], Dijkstra execution traces, and B-tree split operations. Includes full solution keys with step-by-step marking rubrics.',
      ai_tags: ['Question Paper', 'PYQ', 'Exam Solutions', 'End-Semester', 'Marking Scheme', 'CS201'],
      ai_confidence: 0.98,
      status: 'ready',
      freshness_score: 0.92,
      upvotes: 41,
      downvotes: 1,
      chunks: [
        'Question 1 (10 Marks): Construct an AVL tree by inserting keys 50, 20, 60, 10, 8, 15 sequentially. Identify each rotation required and draw the intermediate tree states. Solution: Insertion of 8 causes LL imbalance at 20, requiring Single Right Rotation. Insertion of 15 causes LR imbalance at 50, requiring double rotation.',
        'Question 3 (10 Marks): State the Master Theorem for divide-and-conquer recurrences T(n) = a*T(n/b) + f(n). Solve T(n) = 2*T(n/2) + n*log(n) and state whether standard Master Theorem applies or extended case is needed.',
      ],
    },
    {
      subject_id: dsId,
      title: 'Data Structures & Algorithms Official Syllabus & Teaching Plan (2025-2026)',
      resource_type: 'syllabus',
      academic_year: '2025-2026',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/ds-syllabus-2026.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Accredited university syllabus and lecture roadmap for Data Structures and Algorithms. Outlines 5 modules: Linear Structures, Advanced Tree Structures (AVL, Red-Black, B-Trees), Graph Theory & Traversals, Dynamic Programming & Greedy Paradigms, and Hashing with Collision Resolution techniques.',
      ai_tags: ['Syllabus', 'Curriculum', '2025-2026', 'Accredited', 'Lecture Plan'],
      ai_confidence: 0.99,
      status: 'ready',
      freshness_score: 1.0,
      upvotes: 15,
      downvotes: 0,
      chunks: [
        'Module 1: Analysis of Algorithms, Stacks, Queues, Deques. Module 2: Non-Linear Structures: Binary Trees, Threaded Binary Trees, Binary Search Trees, AVL Trees, Splay Trees, B-Trees and B+ Trees. Module 3: Priority Queues and Disjoint Sets. Module 4: Graph Algorithms, Topological Sort, Shortest Paths, Minimum Spanning Trees (Prim and Kruskal). Module 5: Dynamic Programming and String Matching.',
      ],
    },

    // --- Database Management Systems ---
    {
      subject_id: dbmsId,
      title: 'DBMS Normalization Masterclass: 1NF to BCNF with Exam Decomposition Problems',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/dbms-normalization.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Comprehensive guide to relational database design anomalies and normal forms. Walks through 1NF (atomic attributes), 2NF (removal of partial dependencies), 3NF (removal of transitive dependencies), and Boyce-Codd Normal Form (BCNF: determinant must be superkey). Covers lossless-join decomposition tests and dependency preservation algorithms with worked exam problems.',
      ai_tags: ['Normalization', '1NF', '2NF', '3NF', 'BCNF', 'Functional Dependencies', 'Lossless Join'],
      ai_confidence: 0.97,
      status: 'ready',
      freshness_score: 0.96,
      upvotes: 35,
      downvotes: 1,
      chunks: [
        'First Normal Form (1NF) mandates that domain values of attributes must be atomic with no repeating groups. Second Normal Form (2NF) requires the relation to be in 1NF and every non-prime attribute must be fully functionally dependent on every candidate key (no partial dependency X -> Y where X is a proper subset of a candidate key).',
        'A relation R is in 3NF if for every functional dependency X -> A, either X is a superkey of R or A is a prime attribute (part of some candidate key). BCNF is a stricter form: for every non-trivial functional dependency X -> A, X MUST be a superkey. Every BCNF relation is in 3NF, but not all 3NF relations are in BCNF. BCNF guarantees zero redundancy from functional dependencies, but does not always preserve dependencies.',
      ],
      aid: {
        summary: {
          tldr: 'Complete criteria and testing methodologies for 1NF, 2NF, 3NF, and BCNF relational decomposition.',
          keyFormulas: [
            '2NF condition: No non-prime attribute partially dependent on any candidate key',
            '3NF condition: For X -> A, X is superkey OR A is prime attribute',
            'BCNF condition: For non-trivial X -> A, X MUST be superkey',
          ],
          examTips: [
            'Always find candidate keys FIRST using attribute closure X+ before testing normal forms.',
            'A 3NF decomposition is ALWAYS lossless and dependency-preserving; a BCNF decomposition is always lossless but may NOT preserve dependencies.',
          ],
        },
        quiz: [
          {
            question: 'What defines a relation as being in 2NF?',
            options: [
              'No multi-valued attributes',
              'Relation is in 1NF and contains no partial functional dependencies on candidate keys',
              'Every determinant is a candidate key',
              'All transitive dependencies are eliminated',
            ],
            correctIndex: 1,
            explanation: '2NF requires 1NF compliance plus the complete absence of partial dependencies (non-prime attributes depending on a proper subset of a composite candidate key).',
          },
          {
            question: 'Which of the following is true regarding BCNF vs 3NF decomposition?',
            options: [
              'BCNF decomposition always preserves functional dependencies',
              '3NF decomposition is always lossless and preserves dependencies',
              '3NF relations cannot have redundant data',
              'BCNF allows prime attributes on the right side without superkey determinant',
            ],
            correctIndex: 1,
            explanation: '3NF synthesis guarantees both lossless-join decomposition and complete functional dependency preservation, whereas BCNF may fail dependency preservation.',
          },
        ],
        flashcards: [
          { front: 'Definition of Prime Attribute', back: 'An attribute that is a member of at least one candidate key of the relation.' },
          { front: 'Lossless Join Condition for R1 and R2', back: '(R1 ∩ R2) -> R1 OR (R1 ∩ R2) -> R2 must hold in F+ (the common attribute must be a superkey in at least one sub-relation).' },
        ],
      },
    },
    {
      subject_id: dbmsId,
      title: 'DBMS Mid-Semester Examination 2024: SQL Queries, Triggers & Relational Algebra',
      resource_type: 'question_paper',
      academic_year: '2023-2024',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/dbms-midsem-2024.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Official Mid-Semester examination paper for CS301 Database Systems. Features complex SQL queries with nested subqueries, GROUP BY HAVING aggregates, relational algebra division operator queries, and ACID isolation anomaly scenarios (Dirty Read, Non-Repeatable Read, Phantom Read).',
      ai_tags: ['Question Paper', 'PYQ', 'SQL', 'Relational Algebra', 'ACID', 'Mid-Term'],
      ai_confidence: 0.94,
      status: 'ready',
      freshness_score: 0.88,
      upvotes: 19,
      downvotes: 0,
      chunks: [
        'Section A (SQL Queries): Write SQL queries for schema: Student(roll, name, dept), Enrolled(roll, course_id, marks). Find names of students enrolled in all courses offered by the Computer Science department using relational division and NOT EXISTS.',
        'Section B (Transactions & Concurrency): Differentiate between Read Committed and Serializable isolation levels. Provide an execution schedule showing how Phantom Read occurs under Repeatable Read isolation.',
      ],
    },
    {
      subject_id: dbmsId,
      title: 'B+ Tree Indexing & Hash Index Performance Benchmark Lab Sheet',
      resource_type: 'assignment',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/dbms-btree-lab.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Hands-on lab experiment manual for implementing B+ Tree disk-based indexing in C++/Python. Measures block I/O access counts for point lookups vs range scans compared to linear scans and hash indexes. Includes node split and merge algorithms under order d.',
      ai_tags: ['Assignment', 'B+ Tree', 'Indexing', 'Lab Manual', 'Storage Engine'],
      ai_confidence: 0.91,
      status: 'ready',
      freshness_score: 0.92,
      upvotes: 11,
      downvotes: 0,
      chunks: [
        'Lab Assignment 4: Implement a disk-backed B+ tree of order 4. All leaf nodes must be doubly linked for sequential range scans. Benchmark retrieval of 100,000 records: compare B+ tree index range query latency against unindexed full table scan.',
      ],
    },

    // --- Computer Networks ---
    {
      subject_id: cnId,
      title: 'TCP 3-Way Handshake, Sliding Window Protocol & Congestion Control',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/tcp-congestion-control.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Comprehensive analysis of Transport Layer connection establishment, teardown, and reliability mechanics. Diagrams TCP 3-way handshake (SYN, SYN-ACK, ACK) and 4-way FIN teardown with TIME_WAIT state rationale. Details TCP Reno and Tahoe congestion control phases: Slow Start (exponential cwnd growth), Congestion Avoidance (linear AIMD growth), Fast Retransmit (3 duplicate ACKs), and Fast Recovery.',
      ai_tags: ['Computer Networks', 'TCP/IP', 'Handshake', 'Congestion Control', 'AIMD', 'Sliding Window'],
      ai_confidence: 0.97,
      status: 'ready',
      freshness_score: 0.98,
      upvotes: 32,
      downvotes: 1,
      chunks: [
        'TCP connection establishment uses a 3-way handshake: 1. Client sends SYN with random Initial Sequence Number (ISN_c). 2. Server responds with SYN-ACK, acknowledging ISN_c + 1 and providing ISN_s. 3. Client replies with ACK for ISN_s + 1. The TIME_WAIT state lasts 2*MSL (Maximum Segment Lifetime) to ensure delayed duplicate packets dissipate and server receives final ACK.',
        'TCP Congestion Control regulates sending rate using Congestion Window (cwnd) and Receiver Advertised Window (rwnd). In Slow Start, cwnd doubles every RTT until ssthresh (slow start threshold) is reached. Above ssthresh, Congestion Avoidance increments cwnd by 1 MSS per RTT (Additive Increase). When 3 duplicate ACKs occur, Fast Retransmit immediately resends the missing segment without waiting for RTO timeout, setting ssthresh = cwnd / 2.',
      ],
      aid: {
        summary: {
          tldr: 'Master TCP connection lifecycle, reliability guarantees, and Reno/Tahoe congestion control dynamics.',
          keyFormulas: [
            'Effective Window Size = min(cwnd, rwnd)',
            'Additive Increase: cwnd = cwnd + (1 / cwnd) per ACK',
            'Multiplicative Decrease: ssthresh = cwnd / 2 on loss',
          ],
          examTips: [
            'Remember that TIME_WAIT is entered by the endpoint that initiates the active close, NOT passive close.',
            '3 duplicate ACKs trigger Fast Retransmit; timeout triggers Slow Start reset (cwnd = 1 MSS in Tahoe).',
          ],
        },
        quiz: [
          {
            question: 'What triggers Fast Retransmit in TCP Reno?',
            options: [
              'Retransmission Timeout (RTO) timer expiry',
              'Arrival of 3 duplicate ACKs for the same sequence number',
              'A reset (RST) packet from receiver',
              'Zero window advertisement',
            ],
            correctIndex: 1,
            explanation: 'Receiving 3 duplicate ACKs indicates packet loss while subsequent packets arrived out-of-order, prompting immediate retransmission without waiting for RTO timer.',
          },
          {
            question: 'Why does the active closer remain in TIME_WAIT state for 2*MSL?',
            options: [
              'To download remaining payload',
              'To ensure the final ACK reached the remote peer and flush old duplicate segments from the network',
              'To renegotiate MTU size',
              'To allow SYN cookies to be validated',
            ],
            correctIndex: 1,
            explanation: '2*MSL allows enough time for the final ACK to reach the receiver, or if lost, handle the retransmitted FIN while preventing stale packets from interfering with new connections.',
          },
        ],
        flashcards: [
          { front: 'TCP Handshake Sequence', back: 'SYN (client) -> SYN-ACK (server) -> ACK (client)' },
          { front: 'AIMD Principle in TCP', back: 'Additive Increase (probe bandwidth slowly), Multiplicative Decrease (cut window in half upon packet loss detection).' },
        ],
      },
    },
    {
      subject_id: cnId,
      title: 'Computer Networks PYQ 2023-2024: Subnetting, CIDR & Routing Protocols',
      resource_type: 'question_paper',
      academic_year: '2023-2024',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/cn-pyq-2024.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Comprehensive past year question paper covering IP addressing, VLSM subnetting calculations, Link-State (OSPF Dijkstra) vs Distance-Vector (RIP Bellman-Ford count-to-infinity problem), and BGP path vector peering.',
      ai_tags: ['Question Paper', 'PYQ', 'Subnetting', 'CIDR', 'OSPF', 'BGP', 'Computer Networks'],
      ai_confidence: 0.95,
      status: 'ready',
      freshness_score: 0.89,
      upvotes: 21,
      downvotes: 1,
      chunks: [
        'Problem 2 (VLSM): An ISP allocates network block 192.168.10.0/24. Subnet this block to accommodate 4 departments requiring 60, 28, 14, and 12 hosts respectively. Provide the network address, broadcast address, and usable IP range for each subnet.',
        'Problem 4 (Routing): Explain the Count-to-Infinity problem in Distance Vector Routing and how Split Horizon with Poison Reverse mitigates routing loops.',
      ],
    },
    {
      subject_id: cnId,
      title: 'Application Layer Protocols: HTTP/2, HTTP/3 (QUIC), DNS & TLS 1.3 Architecture',
      resource_type: 'ppt',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/application-layer-protocols.pptx',
      file_type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ai_summary: 'Slide presentation reviewing evolution of web protocols from HTTP/1.1 head-of-line blocking to HTTP/2 binary framing and HTTP/3 UDP-based QUIC transport. Explains TLS 1.3 0-RTT handshakes and DNS hierarchical name resolution with iterative vs recursive queries.',
      ai_tags: ['Presentation', 'HTTP/3', 'QUIC', 'TLS 1.3', 'DNS', 'Application Layer'],
      ai_confidence: 0.92,
      status: 'ready',
      freshness_score: 0.94,
      upvotes: 16,
      downvotes: 0,
      chunks: [
        'HTTP/2 introduced binary framing, multiplexed streams over a single TCP connection, and HPACK header compression. However, packet loss in TCP causes transport-level head-of-line blocking affecting all concurrent streams. HTTP/3 replaces TCP with QUIC over UDP, ensuring packet loss in one stream never stalls independent streams.',
      ],
    },

    // --- Operating Systems ---
    {
      subject_id: osId,
      title: 'Virtual Memory, Inverted Page Tables, TLB & Page Replacement Algorithms',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/os-virtual-memory.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Detailed study notes on memory management architectures. Covers logical vs physical address translation via Translation Lookaside Buffer (TLB), multi-level hierarchical paging, and inverted page tables with hash anchors. Evaluates page replacement algorithms: FIFO (Belady anomaly demonstration), Optimal (OPT / Belady min), Least Recently Used (LRU with hardware stack/counter), and Second-Chance Clock algorithm.',
      ai_tags: ['Operating Systems', 'Virtual Memory', 'TLB', 'Paging', 'Page Replacement', 'Belady Anomaly'],
      ai_confidence: 0.98,
      status: 'ready',
      freshness_score: 0.96,
      upvotes: 39,
      downvotes: 0,
      chunks: [
        'Virtual memory decouples the process logical address space from physical RAM, enabling processes larger than physical memory and protected address isolation. A virtual address is split into page number (p) and page offset (d). The TLB acts as a fast associative hardware cache for page table entries. Effective Memory Access Time (EMAT) = Hit_ratio * (TLB_access + RAM_access) + (1 - Hit_ratio) * (TLB_access + 2 * RAM_access).',
        'Belady Anomaly is the counter-intuitive phenomenon where increasing the number of page frames results in an increased number of page faults under certain page replacement policies like FIFO. Stack algorithms, including LRU and Optimal, are mathematically proven to be immune to Belady anomaly because the set of pages in an n-frame allocation is always a subset of the pages in an (n+1)-frame allocation.',
      ],
      aid: {
        summary: {
          tldr: 'Complete breakdown of address translation, TLB caching calculations, and replacement policies.',
          keyFormulas: [
            'EMAT = α * (t + m) + (1 - α) * (t + 2m)',
            'Page Fault Rate (p): EAT = (1 - p) * m + p * (fault_service_time)',
          ],
          examTips: [
            'Always verify whether the page table lookup requires single or multi-level access when calculating miss penalty.',
            'Clock algorithm uses a reference bit: 0 means victim found; 1 resets to 0 and advances pointer.',
          ],
        },
        quiz: [
          {
            question: 'Which page replacement algorithm suffers from Belady Anomaly?',
            options: ['Least Recently Used (LRU)', 'Optimal (OPT)', 'First-In First-Out (FIFO)', 'Least Frequently Used (LFU)'],
            correctIndex: 2,
            explanation: 'FIFO is not a stack algorithm and can experience more page faults when allocated additional physical page frames.',
          },
          {
            question: 'What is the purpose of an Inverted Page Table?',
            options: [
              'To speed up TLB miss handling',
              'To index by physical frame number rather than process virtual page number, reducing page table RAM overhead',
              'To allow page tables to be swapped out to disk',
              'To prevent dirty page write-backs',
            ],
            correctIndex: 1,
            explanation: 'Inverted page tables maintain one entry per physical frame in RAM instead of millions of entries per process, dramatically saving memory.',
          },
        ],
        flashcards: [
          { front: 'Definition of Belady Anomaly', back: 'Phenomenon where increasing frame count leads to more page faults (occurs in FIFO, not in LRU).' },
          { front: 'TLB Hit Ratio Impact on EMAT', back: 'Higher hit ratio bypasses multi-level page table traversals in RAM, bringing access latency close to single-cycle cache speed.' },
        ],
      },
    },
    {
      // F-07 OUTDATED RESOURCE DEMO (< 0.5 freshness score)
      subject_id: osId,
      title: '[OUTDATED] Operating Systems Course Syllabus 2019-2020 (Superseded Curriculum)',
      resource_type: 'syllabus',
      academic_year: '2019-2020',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/os-syllabus-2019.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Legacy university course syllabus from 2019-2020 academic year. Contains superseded 32-bit architecture lab experiments, obsolete Windows XP kernel case studies, and deprecated monolithic kernel assignments.',
      ai_tags: ['Syllabus', 'Outdated', 'Legacy', 'Archived', 'Superseded'],
      ai_confidence: 0.95,
      status: 'ready',
      freshness_score: 0.32, // CRITICAL: < 0.5 triggers F-07 Freshness Decay Warning Badge!
      upvotes: 2,
      downvotes: 6,
      chunks: [
        'Outdated Syllabus for OS (2019). Includes legacy 32-bit segment-based memory architectures, floppy disk bootloaders, and outdated Unix System V IPC mechanisms that are no longer part of current semester university exams.',
      ],
    },
    {
      subject_id: osId,
      title: 'Operating Systems End-Semester 2024: CPU Scheduling & Banker Algorithm Solved Paper',
      resource_type: 'question_paper',
      academic_year: '2023-2024',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/os-endsem-2024.pdf',
      file_type: 'application/pdf',
      ai_summary: 'End-semester solved examination paper. Features gantt charts for Round Robin (quantum=3), Preemptive Shortest Job First (SRTF), and full safety algorithm trace for Banker Algorithm with 5 processes and 3 resource classes.',
      ai_tags: ['Question Paper', 'PYQ', 'Bankers Algorithm', 'Round Robin', 'Deadlock', 'Solved'],
      ai_confidence: 0.97,
      status: 'ready',
      freshness_score: 0.91,
      upvotes: 25,
      downvotes: 1,
      chunks: [
        'Problem 3 (Banker Algorithm): Consider 5 processes P0 to P4 and resources A(10), B(5), C(7). Given Allocation and Max matrices, calculate Need matrix (Need = Max - Allocation) and determine if the current state is in a Safe State. Find the complete safe sequence.',
      ],
    },

    // --- Machine Learning ---
    {
      subject_id: mlId,
      title: 'Deep Learning Foundations: Backpropagation Calculus & Gradient Descent Optimization',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/deep-learning-backprop.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Mathematical formulation of artificial neural networks. Derives backpropagation partial derivatives using the multivariate chain rule across dense layers. Compares activation functions (Sigmoid vanishing gradient problem, ReLU dying unit problem, Leaky ReLU, GELU). Analyzes optimization algorithms: SGD with Momentum, RMSprop adaptive learning rates, and Adam (Adaptive Moment Estimation) with bias correction.',
      ai_tags: ['Machine Learning', 'Deep Learning', 'Backpropagation', 'Calculus', 'Adam Optimizer', 'Neural Networks'],
      ai_confidence: 0.98,
      status: 'ready',
      freshness_score: 1.0,
      upvotes: 46,
      downvotes: 1,
      chunks: [
        'Backpropagation computes the gradient of the loss function with respect to every weight in the network via the multivariate chain rule. For weight w_ij in layer l, dL/dw_ij = delta_j^(l) * a_i^(l-1), where delta represents the error term propagated backward from subsequent layers. In deep networks, Sigmoid activations saturate near 0 and 1, causing the gradient product to decay exponentially to 0 (Vanishing Gradient Problem), which ReLU mitigates with constant gradient 1 for positive inputs.',
        'The Adam optimizer computes individual adaptive learning rates for different parameters from estimates of first and second raw moments of the gradients. It maintains exponential moving averages m_t (first moment, mean) and v_t (second uncentered moment, variance) with bias correction: m_hat = m_t / (1 - beta1^t) and v_hat = v_t / (1 - beta2^t). Parameter update: theta = theta - lr * m_hat / (sqrt(v_hat) + eps).',
      ],
      aid: {
        summary: {
          tldr: 'Rigorous derivation of backpropagation gradients and adaptive moment optimizers.',
          keyFormulas: [
            'Chain Rule: ∂L/∂w = (∂L/∂a) * (∂a/∂z) * (∂z/∂w)',
            'Adam Update: θ = θ - η * m̂_t / (√(v̂_t) + ε)',
          ],
          examTips: [
            'Know the mathematical reasons why ReLU solves vanishing gradients but introduces dying ReLU neurons.',
            'Adam bias correction is critical in early iterations when m_0 and v_0 are initialized to zero.',
          ],
        },
        quiz: [
          {
            question: 'Why does the Sigmoid activation function contribute to vanishing gradients in deep networks?',
            options: [
              'Because its derivative has a maximum value of 0.25',
              'Because it produces negative output values',
              'Because its computation requires exponential operations',
              'Because it is non-differentiable at the origin',
            ],
            correctIndex: 0,
            explanation: 'The derivative σ\'(z) = σ(z)(1 - σ(z)) peaks at only 0.25 (at z=0). Multiplying many values <= 0.25 across deep layers exponentially shrinks the backpropagated gradient toward 0.',
          },
          {
            question: 'What does the second moment v_t track in the Adam optimizer?',
            options: ['Momentum of gradients', 'Exponential moving average of squared gradients (variance)', 'Hessian curvature', 'Learning rate decay schedule'],
            correctIndex: 1,
            explanation: 'v_t tracks the exponentially decaying average of past squared gradients, scaling step sizes inversely with gradient magnitudes.',
          },
        ],
        flashcards: [
          { front: 'Vanishing Gradient Cause', back: 'Repeated chain rule multiplication of derivatives < 1 across many hidden layers during backpropagation.' },
          { front: 'Adam Bias Correction Purpose', back: 'Corrects moment estimates initialized at zero from being artificially biased toward zero in initial epochs.' },
        ],
      },
    },
    {
      subject_id: mlId,
      title: 'Machine Learning Model Evaluation & Cross-Validation Comprehensive Cheatsheet',
      resource_type: 'reference',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/ml-evaluation-cheatsheet.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Comprehensive reference card for ML performance evaluation. Defines Confusion Matrix metrics: Accuracy, Precision, Recall/Sensitivity, Specificity, and F1-Score. Covers ROC-AUC curves under imbalanced classes, stratified K-Fold cross-validation, and bias-variance tradeoff diagnostics.',
      ai_tags: ['Reference', 'Cheatsheet', 'ROC-AUC', 'Precision-Recall', 'Cross-Validation', 'Evaluation'],
      ai_confidence: 0.96,
      status: 'ready',
      freshness_score: 0.95,
      upvotes: 31,
      downvotes: 0,
      chunks: [
        'In imbalanced classification datasets (e.g. disease diagnosis or fraud detection), standard Accuracy is misleading. Precision = TP / (TP + FP) measures exactness (false positive cost), whereas Recall = TP / (TP + FN) measures completeness (false negative cost). The F1-Score provides the harmonic mean: 2 * (Precision * Recall) / (Precision + Recall).',
      ],
    },

    // --- Moderation Queue Demos (F-14) ---
    {
      subject_id: osId,
      title: '[STUDENT UPLOAD] Distributed Systems & Raft Consensus Algorithm Quick Revision Notes',
      resource_type: 'notes',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/student-raft-notes.pdf',
      file_type: 'application/pdf',
      ai_summary: 'Student-submitted quick revision guide summarizing Raft consensus protocol: Leader Election, Log Replication, Safety Invariants, and Split Vote resolution via randomized election timers.',
      ai_tags: ['Distributed Systems', 'Raft', 'Consensus', 'Leader Election', 'Pending Verification'],
      ai_confidence: 0.88,
      status: 'pending_approval', // CRITICAL: Appears in F-14 Moderation Queue!
      freshness_score: 1.0,
      upvotes: 0,
      downvotes: 0,
      chunks: [
        'Raft achieves consensus via an elected leader. Nodes exist in one of three states: Follower, Candidate, or Leader. If followers receive no heartbeats within an election timeout (150-300ms randomized), they become Candidates and request votes. Once elected, the leader manages log entries across all followers.',
      ],
    },
    {
      subject_id: cnId,
      title: '[STUDENT UPLOAD] Raw Socket Packet Sniffer Lab Prototype Code',
      resource_type: 'assignment',
      academic_year: '2024-2025',
      file_url: 'https://btpjooilsufrelxbasss.supabase.co/storage/v1/object/public/resources/demo/socket-sniffer.c',
      file_type: 'text/plain',
      ai_summary: 'C implementation of low-level packet capture using AF_PACKET raw sockets under Linux. Dissects Ethernet, IPv4, and TCP header byte offsets. Flagged for low confidence review due to non-standard format.',
      ai_tags: ['Raw Sockets', 'C', 'Packet Sniffer', 'Networking', 'Needs Review'],
      ai_confidence: 0.54, // Low confidence -> status: needs_review
      status: 'needs_review', // CRITICAL: Appears in F-14 Needs Review Tab!
      freshness_score: 1.0,
      upvotes: 0,
      downvotes: 0,
      chunks: [
        'int sock_raw = socket(AF_PACKET, SOCK_RAW, htons(ETH_P_ALL)); captures raw data link frames. Parses struct ethhdr, struct iphdr, and struct tcphdr by shifting buffer pointer offsets.',
      ],
    },
  ];

  console.log(`📦 Seeding ${resourcesToSeed.length} resources with vector embeddings...`);

  for (let i = 0; i < resourcesToSeed.length; i++) {
    const item = resourcesToSeed[i];
    console.log(`[${i + 1}/${resourcesToSeed.length}] Seeding: "${item.title}"`);

    // Insert resource
    const { data: resRow, error: resErr } = await supabase
      .from('resources')
      .insert({
        uploader_id: uploaderId,
        subject_id: item.subject_id,
        title: item.title,
        resource_type: item.resource_type,
        academic_year: item.academic_year,
        file_url: item.file_url,
        file_type: item.file_type,
        ai_summary: item.ai_summary,
        ai_tags: item.ai_tags,
        ai_confidence: item.ai_confidence,
        is_academic_content: true,
        status: item.status,
        freshness_score: item.freshness_score,
        upvotes: item.upvotes,
        downvotes: item.downvotes,
      })
      .select()
      .single();

    if (resErr) {
      console.error(`❌ Failed to insert resource "${item.title}":`, resErr.message);
      continue;
    }

    const resId = resRow.id;

    // Seed chunks & embeddings
    if (item.chunks && item.chunks.length > 0) {
      let indexed = 0;
      for (let cIdx = 0; cIdx < item.chunks.length; cIdx++) {
        const chunkText = item.chunks[cIdx];
        const embedding = await getEmbedding(chunkText);

        const { error: chunkErr } = await supabase
          .from('resource_chunks')
          .insert({
            resource_id: resId,
            chunk_index: cIdx,
            content: chunkText,
            embedding: embedding,
          });

        if (!chunkErr && embedding) indexed++;
        if (chunkErr) {
          console.error(`   ⚠️ Chunk ${cIdx} insert error:`, chunkErr.message);
        }
      }
      console.log(`   Indexed ${indexed} of ${item.chunks.length} passages with Gemini.`);
    }

    // Seed pre-generated study aids if present
    if (item.aid) {
      if (item.aid.summary) {
        await supabase.from('generated_aids').insert({
          resource_id: resId,
          aid_type: 'summary',
          content: item.aid.summary,
        });
      }
      if (item.aid.quiz) {
        await supabase.from('generated_aids').insert({
          resource_id: resId,
          aid_type: 'quiz',
          content: item.aid.quiz,
        });
      }
      if (item.aid.flashcards) {
        await supabase.from('generated_aids').insert({
          resource_id: resId,
          aid_type: 'flashcards',
          content: item.aid.flashcards,
        });
      }
      console.log('   ✅ Inserted cached AI Study Aids (summary, quiz, flashcards).');
    }
  }

  console.log('\n🎉 ALL ACADEMIC DUMMY DATA SEEDED SUCCESSFULLY!');
}

seed()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Fatal seed error:', err);
    process.exit(1);
  });
