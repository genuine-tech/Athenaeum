const databases = {
  "code": "DBMS201",
  "lessons": [
    {
      "title": "Normalization from functional dependencies to BCNF",
      "concept": "A functional dependency X determines Y when any two rows agreeing on X must agree on Y. Boyce-Codd normal form requires every determinant of a nontrivial dependency to be a superkey. Splitting a relation can remove repeated facts and update anomalies.",
      "example": "In Enrollment(student, course, instructor), each course has one instructor. The key is (student, course). Course alone determines instructor but cannot identify a student. Split into Takes(student, course) and Teaching(course, instructor). The shared course determines the entire Teaching row, so the join is lossless.",
      "question": "What anomaly occurs if the last student drops a course in the original table?",
      "answer": "Deleting the enrollment also deletes the only record of who teaches the course.",
      "exam": "For R(A,B,C) with A determining B and B determining C, find the key and a lossless BCNF split.",
      "solution": "A determines all three attributes. B is not a superkey. Split into AB and BC. Their intersection B determines BC."
    },
    {
      "title": "SQL joins and grouped counts",
      "concept": "An inner join drops unmatched rows. A left join preserves every left-side row and supplies nulls for missing right-side values. COUNT(*) counts rows while COUNT(column) counts only non-null values. Group by a stable identifier so people with identical names remain distinct.",
      "example": "Courses A and B have two and zero enrolments. A left join from courses to enrolments produces three rows. Group by course code and count a non-null enrolment ID to obtain A = 2 and B = 0.",
      "question": "Why would COUNT(*) return one for course B?",
      "answer": "The outer join emits a placeholder row even when the right table has no match.",
      "exam": "Write a query that lists every course code and its number of enrolments, including empty courses. Use Course(code) and Enrolment(id, code).",
      "solution": "SELECT c.code, COUNT(e.id) FROM Course c LEFT JOIN Enrolment e ON e.code = c.code GROUP BY c.code;"
    },
    {
      "title": "Transactions and conflict serializability",
      "concept": "Two operations conflict when they belong to different transactions, access the same item and at least one writes. Draw an edge from the earlier transaction to the later one for each conflict. A cycle prevents a conflict-equivalent serial order.",
      "example": "T1 writes X, T2 reads X, T2 writes Y, then T1 reads Y. The first pair implies T1 before T2. The second implies T2 before T1. The two edges form a cycle even though each item has only one writer.",
      "question": "Do two reads on the same record create a dependency edge?",
      "answer": "No. Reordering reads alone does not change the observed item.",
      "exam": "Analyze R1(A), W2(A), R3(A). Draw the edges and give a valid serial order if possible.",
      "solution": "T1 precedes T2 and T2 precedes T3. There is no cycle, so T1, T2, T3 is a valid serial order."
    },
    {
      "title": "B+ tree indexes and range scans",
      "concept": "B+ trees keep search separators in internal nodes and data entries in linked leaves. A range query descends to the first relevant key and then follows leaf links until it crosses the upper bound. High fan-out reduces the number of page reads.",
      "example": "Leaves contain [2,4,6], [8,10,12] and [14,16,18]. A scan from 5 through 14 returns 6, 8, 10, 12 and 14. It reads three leaves after following the index to the starting leaf.",
      "question": "Why does a hash index usually struggle with the same range predicate?",
      "answer": "Hash buckets do not preserve key order. Nearby values can map to unrelated buckets.",
      "exam": "A tree has a root and one internal level above its leaves. A query touches four contiguous leaves. Estimate page reads with no cache or table lookups.",
      "solution": "One root, one internal page and four leaves give six reads. Linked leaves avoid repeating the descent."
    }
  ]
};

export default databases;
