const networks = {
  "code": "CN301",
  "lessons": [
    {
      "title": "Sliding windows and reliable delivery",
      "concept": "A sliding window lets a sender transmit several frames before waiting for acknowledgments. With cumulative acknowledgments, the receiver names the next frame it expects. The sender advances its left edge only when all earlier frames are acknowledged.",
      "example": "With a window of four frames, send frames 0 through 3. An acknowledgment for 2 confirms frames 0 and 1. The sender can now send frames 4 and 5 while 2 and 3 remain outstanding.",
      "question": "What limits the sender if the receiver advertises a smaller window?",
      "answer": "The sender must respect the receiver's available buffer space even when the path could carry more data.",
      "exam": "A sender has a five-frame window starting at frame 10. It receives a cumulative acknowledgment for 13. Which new frames may enter the window?",
      "solution": "The window now spans 13 through 17. Frames 13 and 14 were already sent, so 15, 16 and 17 are new."
    },
    {
      "title": "Packet delay and the bandwidth-delay product",
      "concept": "Transmission delay is packet length in bits divided by link rate. Propagation delay depends on distance and signal speed. Increasing link speed reduces serialization time but leaves propagation time unchanged for a fixed path.",
      "example": "A 1500-byte frame contains 12000 bits. At 12 megabits per second it takes 1 ms to send. If the signal travels for 4 ms, the last bit reaches the far end after 5 ms, excluding processing and queuing.",
      "question": "How many bits fill a 10 megabit per second path with a 40 ms round trip?",
      "answer": "Multiply 10000000 bits per second by 0.04 seconds to get 400000 bits, or 50000 bytes.",
      "exam": "Compare total delay for a 1000-byte packet at 8 and 16 megabits per second with 3 ms propagation.",
      "solution": "Transmission takes 1 ms and 0.5 ms respectively. Total delay is 4 ms versus 3.5 ms."
    },
    {
      "title": "Queueing and link utilization",
      "concept": "A router temporarily buffers packets when arrivals exceed its outgoing service rate. Utilization is the mean offered load divided by link capacity. An average below one does not prevent short queues when traffic arrives in bursts.",
      "example": "A link serves 1000 packets per second. A burst of 120 packets arrives in a tenth of a second. Only 100 can depart during that interval, leaving 20 queued if the link remains busy throughout.",
      "question": "How long does the queue take to drain if arrivals stop?",
      "answer": "At 1000 packets per second, the remaining 20 take 20 ms.",
      "exam": "An empty link serves 600 packets per second. It receives 750 per second for two seconds and then 500 per second. Estimate the backlog and drain time.",
      "solution": "The excess of 150 per second builds 300 packets. Spare capacity of 100 per second clears this in three seconds."
    },
    {
      "title": "Packet switching and store-and-forward paths",
      "concept": "A store-and-forward router receives the entire packet before forwarding it to the next link. With multiple packets, different links can work at the same time. The slowest link sets the steady delivery rate.",
      "example": "Two identical links each take 2 ms to serialize a packet. With no other delays, packet one arrives at 4 ms. The second packet crossed link one while packet one crossed link two, so it arrives at 6 ms.",
      "question": "What changes if only one packet is sent?",
      "answer": "There is no benefit from pipelining. The single packet incurs transmission on every link.",
      "exam": "Four packets travel over three identical links. Each transmission takes 3 ms with no other delays. Find the last arrival time.",
      "solution": "The first arrives at 9 ms. Three more arrive 3 ms apart, giving 18 ms in total."
    }
  ]
};

export default networks;
