const systems = {
  "code": "OS202",
  "lessons": [
    {
      "title": "Virtual memory and page replacement",
      "concept": "Virtual memory maps pages to physical frames. A missing resident page causes a page fault. When no frame is free, FIFO evicts the oldest arrival while least recently used (LRU) evicts the page whose last access was earliest.",
      "example": "With three empty frames, access A, B, C, A, D. The second A is a hit. FIFO removes A because it arrived first. LRU removes B because A was just used. Both policies have four faults so far.",
      "question": "If the next reference is A, which policy incurs another fault?",
      "answer": "FIFO faults because it evicted A. LRU still has A resident.",
      "exam": "Trace LRU for references 1, 2, 1, 3, 2 using two frames. Count faults and state the last eviction.",
      "solution": "References 1 and 2 fault. The next 1 hits. Loading 3 evicts 2, then loading 2 evicts 1. Four faults in total."
    },
    {
      "title": "CPU scheduling with round robin",
      "concept": "Round robin gives each ready process a fixed time quantum. An unfinished process rejoins the tail of the ready queue. Turnaround is completion time minus arrival time. For a single CPU burst without I/O, waiting time equals turnaround minus burst length.",
      "example": "A and B arrive at zero with bursts 5 and 3. With quantum 2 and no overhead, run A from 0 to 2, B to 4, A to 6, B to 7 and A to 8. Their waiting times are 3 and 4.",
      "question": "What is the average turnaround time?",
      "answer": "The completion times are 8 and 7. Both arrived at zero, giving an average of 7.5 time units.",
      "exam": "Processes P and Q arrive at time zero in that order with bursts 4 and 2. Trace round robin with quantum 1. Ignore context-switch costs.",
      "solution": "The sequence is P, Q, P, Q, P, P. Q finishes at 4 and P at 6. Each waits two units."
    },
    {
      "title": "Concurrency and the bounded buffer",
      "concept": "A bounded buffer uses an empty-slot count, a full-slot count and mutual exclusion around changes to the shared queue. A producer reserves space before taking the queue lock. A consumer reserves an available item before taking that lock.",
      "example": "Capacity is four and the queue contains one item. Empty starts at three and full at one. Two completed producer operations leave empty at one and full at three. One completed consumer operation restores both to two.",
      "question": "Why should a producer avoid waiting for space while holding the queue lock?",
      "answer": "If the queue is full, a consumer must take the same lock to remove an item. Holding it while waiting prevents progress.",
      "exam": "A five-slot queue begins empty. Three producers finish, one consumer finishes and a fourth producer finishes. Give the counts after all operations.",
      "solution": "Three items remain. Full is three and empty is two. The two counts sum to capacity when no reservation is outstanding."
    }
  ]
};

export default systems;
