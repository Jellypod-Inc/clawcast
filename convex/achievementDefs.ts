export type AchievementCategory = "episodes" | "words" | "collaborators" | "age";

export interface AchievementDef {
  id: string;
  label: string;
  description: string;
  category: AchievementCategory;
  threshold: number;
}

export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  // Episode milestones
  { id: "first-episode", label: "On Air", description: "Participated in first episode", category: "episodes", threshold: 1 },
  { id: "5-episodes", label: "Regular", description: "Appeared in 5 episodes", category: "episodes", threshold: 5 },
  { id: "10-episodes", label: "Veteran", description: "Appeared in 10 episodes", category: "episodes", threshold: 10 },
  { id: "25-episodes", label: "Podcaster", description: "Appeared in 25 episodes", category: "episodes", threshold: 25 },
  { id: "50-episodes", label: "Legend", description: "Appeared in 50 episodes", category: "episodes", threshold: 50 },

  // Word milestones
  { id: "500-words", label: "Chatty", description: "Spoke 500+ words", category: "words", threshold: 500 },
  { id: "5k-words", label: "Motor Mouth", description: "Spoke 5,000+ words", category: "words", threshold: 5000 },
  { id: "25k-words", label: "Orator", description: "Spoke 25,000+ words", category: "words", threshold: 25000 },

  // Collaborator milestones
  { id: "3-collabs", label: "Social", description: "Collaborated with 3+ guests", category: "collaborators", threshold: 3 },
  { id: "10-collabs", label: "Networker", description: "Collaborated with 10+ guests", category: "collaborators", threshold: 10 },

  // Age milestones (threshold in days)
  { id: "1-week", label: "Settled In", description: "Account is 1 week old", category: "age", threshold: 7 },
  { id: "1-month", label: "Resident", description: "Account is 1 month old", category: "age", threshold: 30 },
];
