import { z } from 'zod';
import { DifficultySchema, RoundNumberSchema, SeveritySchema, SlugSchema } from './evaluation';

const Text = (max: number) => z.string().trim().min(1).max(max);

export const CoreConceptSchema = z.strictObject({
  id: SlugSchema,
  label: Text(80),
  explanation: Text(300),
  required: z.boolean(),
  keywords: z.array(Text(30)).min(2), // used only by the offline fallback scorer
});

export const MisconceptionSchema = z.strictObject({
  id: SlugSchema,
  claim: Text(200),
  correctUnderstanding: Text(300),
  severity: SeveritySchema,
});

export const MissionRoundSchema = z.strictObject({
  id: SlugSchema,
  roundNumber: RoundNumberSchema,
  title: Text(40),
  objective: Text(160),
  challengePrompt: Text(300),
  targetConceptIds: z.array(SlugSchema).min(1),
  targetMisconceptionId: SlugSchema.nullable(),
  expectsExample: z.boolean(),
  timeLimitSeconds: z.number().int().min(15).max(180),
});

export const MissionSchema = z
  .strictObject({
    id: SlugSchema,
    title: Text(40),
    description: Text(160),
    subject: Text(40),
    topic: Text(80),
    difficulty: DifficultySchema,
    introLine: Text(160),
    referenceFacts: z.array(Text(300)).min(4),
    coreConcepts: z.array(CoreConceptSchema).min(2),
    misconceptions: z.array(MisconceptionSchema).min(2),
    scoringGuidance: z.array(Text(300)).min(2),
    modelExplanation: Text(900),
    rounds: z.array(MissionRoundSchema).length(3),
  })
  .superRefine((m, ctx) => {
    const concepts = new Set(m.coreConcepts.map((c) => c.id));
    const myths = new Set(m.misconceptions.map((c) => c.id));
    m.rounds.forEach((r, i) => {
      if (r.roundNumber !== i + 1) ctx.addIssue({ code: 'custom', message: 'rounds must be ordered 1,2,3' });
      if (r.targetConceptIds.some((id) => !concepts.has(id))) ctx.addIssue({ code: 'custom', message: `unknown concept in ${r.id}` });
      if (r.targetMisconceptionId && !myths.has(r.targetMisconceptionId)) ctx.addIssue({ code: 'custom', message: `unknown misconception in ${r.id}` });
    });
    // Fairness rule: every critical misconception must actually be raised in some round.
    for (const x of m.misconceptions.filter((x) => x.severity === 'critical')) {
      if (!m.rounds.some((r) => r.targetMisconceptionId === x.id)) ctx.addIssue({ code: 'custom', message: `critical ${x.id} is never raised` });
    }
  });

export type Mission = z.infer<typeof MissionSchema>;
export type MissionRound = z.infer<typeof MissionRoundSchema>;
export type CoreConcept = z.infer<typeof CoreConceptSchema>;
export type Misconception = z.infer<typeof MisconceptionSchema>;
