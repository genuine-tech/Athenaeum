// Feature flags (§72, §39) — toggle P2 features in one place
// Set to false to disable any feature that threatens demo stability

export const FEATURE_FLAGS = {
  // P2 — 3D & Visual
  KNOWLEDGE_GALAXY: true,       // F-11: 3D particle hero on landing
  RESOURCE_CONSTELLATION: true, // F-12: similarity visualization
  VOICE_INPUT: true,            // F-13: Web Speech API mic input

  // P1-Flex — Management features
  MODERATION_QUEUE: true,       // F-14: faculty moderation
  SUBJECT_CREATION: true,       // F-15: in-app subject creation
  SUPERSEDE_PICKER: true,       // F-16: resource versioning

  // P1 — Important features
  FRESHNESS_DETECTION: true,    // F-07: freshness/duplicate detection
  VOTING: true,                 // F-08: upvote/downvote
  STUDY_AIDS: true,             // F-09: AI study aid generation
  ANALYTICS: true,              // F-10: faculty analytics dashboard
} as const;
