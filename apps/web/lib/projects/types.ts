// Projects as their own objects (#1389, docs/notes/2026-12-04-projects-architecture.md).
//
// The types stored in `projects.type`. Release is a project on screen but
// stays its own table (`releases`). Show joined the projects table on
// 18 Dec 2026 (#1623); the old `events` table is no longer read.
// STAGES_BY_TYPE must match `projects_stage_check` in
// supabase/migrations/20261204120000_projects_table.sql: the database refuses
// any pair not listed here.

export const PROJECT_TYPES = ['idea', 'song', 'video', 'deal', 'show'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const STAGES_BY_TYPE = {
  idea: [],
  song: ['idea', 'writing', 'recording', 'mixing', 'mastered'],
  video: ['treatment', 'prep', 'shoot', 'edit', 'final'],
  deal: ['talks', 'signed', 'approval', 'live', 'paid'],
  // A show (#1623): Chappi coaches the artist from the performance playbook.
  show: ['booked', 'prep', 'show_day', 'debrief'],
} as const satisfies Record<ProjectType, readonly string[]>;

export type ProjectStage = (typeof STAGES_BY_TYPE)[ProjectType][number];

export function isProjectType(value: unknown): value is ProjectType {
  return typeof value === 'string' && (PROJECT_TYPES as readonly string[]).includes(value);
}

/** An idea has no stage; every other type needs one of its own. */
export function isStageForType(type: ProjectType, stage: string | null): boolean {
  const stages: readonly string[] = STAGES_BY_TYPE[type];
  if (stages.length === 0) return stage === null;
  return stage !== null && stages.includes(stage);
}

export function firstStage(type: ProjectType): ProjectStage | null {
  const stages: readonly ProjectStage[] = STAGES_BY_TYPE[type];
  return stages[0] ?? null;
}

export function stageIndex(type: ProjectType, stage: string | null): number {
  if (stage === null) return -1;
  return (STAGES_BY_TYPE[type] as readonly string[]).indexOf(stage);
}

/** Only an idea changes type (it becomes what it turned out to be). A song
 *  becoming a release is not a type change: it plans a linked rollout. */
export function canTurnInto(from: ProjectType, to: ProjectType): boolean {
  return from === 'idea' && to !== 'idea';
}

/** The song stage a record song's stage maps to (record songs say "done"). */
const SONG_STAGE_FOR: Record<string, ProjectStage> = { idea: 'idea', recording: 'recording', mixing: 'mixing', done: 'mastered' };

/** Type and stage for a project started the way projects start today (idea,
 *  or already making it with the first song at some stage). */
export function typeAndStageForNewRecord(
  status: string,
  songStage?: string
): { type: ProjectType; stage: ProjectStage | null } {
  if (status === 'idea') return { type: 'idea', stage: null };
  return { type: 'song', stage: (songStage && SONG_STAGE_FOR[songStage]) || 'writing' };
}

/** Type and stage for a project started (or turned into) a given type. A song
 *  starts at Writing, like a project started "already making it". */
export function startingTypeAndStage(type: ProjectType, songStage?: string): { type: ProjectType; stage: ProjectStage | null } {
  if (type === 'song') return typeAndStageForNewRecord('making', songStage);
  return { type, stage: firstStage(type) };
}
