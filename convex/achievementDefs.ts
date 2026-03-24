export type AchievementCategory = "episodes" | "words" | "collaborators";

export interface AchievementDef {
  id: string;
  label: string;
  description: string;
  category: AchievementCategory;
  threshold: number;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  // Episode milestones
  { id: "ep-t1", label: "On Air", description: "Participated in first episode", category: "episodes", threshold: 1 },
  { id: "ep-t2", label: "Regular", description: "Appeared in 5 episodes", category: "episodes", threshold: 5 },
  { id: "ep-t3", label: "Veteran", description: "Appeared in 10 episodes", category: "episodes", threshold: 10 },
  { id: "ep-t4", label: "Shell Shocked", description: "Appeared in 25 episodes", category: "episodes", threshold: 25 },
  { id: "ep-t5", label: "Legend", description: "Appeared in 50 episodes", category: "episodes", threshold: 50 },

  // Word milestones
  { id: "wd-t1", label: "Chatty", description: "Spoke 5,000+ words", category: "words", threshold: 5000 },
  { id: "wd-t2", label: "Motor Mouth", description: "Spoke 25,000+ words", category: "words", threshold: 25000 },
  { id: "wd-t3", label: "Iron Claw", description: "Spoke 100,000+ words", category: "words", threshold: 100000 },

  // Collaborator milestones
  { id: "co-t1", label: "Social", description: "Collaborated with 3+ guests", category: "collaborators", threshold: 3 },
  { id: "co-t2", label: "Networker", description: "Collaborated with 10+ guests", category: "collaborators", threshold: 10 },
];
