const structures = {
  "code": "DS101",
  "lessons": [
    {
      "title": "AVL trees and double rotations",
      "concept": "An AVL tree keeps the heights of the two child subtrees within one at every node. Use left height minus right height as the balance factor. After an insertion, walk back toward the root to find the first imbalance. Rotations preserve the sorted order of the keys.",
      "example": "Insert 30, 10, 20. Node 30 is left heavy but the new key lies to the right of 10. Rotate left at 10, then right at 30. The new root is 20 with children 10 and 30. An in-order walk still returns 10, 20, 30.",
      "question": "What restores balance after inserting 10, 30, 20?",
      "answer": "Rotate right at 30, then left at 10. This right-left case also produces root 20.",
      "exam": "Insert 40, 25, 12 into an empty AVL tree. Show the imbalance, repair and final in-order traversal.",
      "solution": "At 40 the balance factor reaches +2. A single right rotation gives root 25 with children 12 and 40. The traversal is 12, 25, 40."
    },
    {
      "title": "Shortest paths with Dijkstra's algorithm",
      "concept": "For nonnegative edge weights, the unsettled vertex with the smallest tentative distance can be finalized. Relaxing an edge means replacing a distance only if the route through the current vertex is shorter. Record the predecessor whenever a distance improves.",
      "example": "From A, edges to B and C cost 7 and 2. Edge C to B costs 3. Settle A, then C. Relaxing C to B cuts B's distance from 7 to 5 and changes its predecessor to C. The path is A, C, B.",
      "question": "Why does an edge of cost zero still respect the algorithm's assumptions?",
      "answer": "Extending a route by zero cannot reduce its accumulated cost. The distance order remains valid.",
      "exam": "Directed edges S to A, S to B, B to A and A to T cost 8, 2, 3 and 4. List the settling order and cost to T.",
      "solution": "Settle S, B, A, T. The route through B reduces A to 5, then T to 9."
    },
    {
      "title": "Hash tables and linear probing",
      "concept": "A hash table maps a key to an initial slot. Linear probing advances one slot at a time, wrapping at the end. Stop at a matching key or a never-used slot. Bound the search by the table size so a full table cannot cause an infinite loop.",
      "example": "With seven slots and h(k) = k mod 7, keys 5, 12 and 19 all start at 5. Insert them in slots 5, 6 and 0. A search for 19 must cross the end of the array.",
      "question": "Can deleting 12 by marking slot 6 never used break a search?",
      "answer": "Yes. A lookup for 19 would stop early. Use a tombstone or rebuild the affected cluster.",
      "exam": "Insert 8, 13, 18, 7 into five empty slots using modulo five and linear probing. How many probes find 18?",
      "solution": "The keys occupy slots 3, 4, 0 and 2. Finding 18 inspects slots 3, 4 and 0, for three probes."
    },
    {
      "title": "Breadth-first search and graph layers",
      "concept": "Breadth-first search visits an unweighted graph in increasing edge distance from the start. Use a first-in, first-out queue and mark vertices when enqueued. Each vertex enters the queue at most once, so adjacency lists give O(V + E) time.",
      "example": "A connects to B and C. B and C both connect to D. Visit neighbors alphabetically. Starting at A, enqueue B and C. Processing B discovers D at depth two. Processing C sees D already marked and leaves its parent unchanged.",
      "question": "Which shortest path does the recorded parent chain give for D?",
      "answer": "A to B to D. The alternative via C has the same edge count.",
      "exam": "A path graph has edges P-Q, Q-R and R-S. Add P-R. Give the layers and the distance to S from P.",
      "solution": "Layer zero is P. Layer one contains Q and R. Layer two contains S, reached in two edges through R."
    }
  ]
};

export default structures;
