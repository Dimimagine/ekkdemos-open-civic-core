import type {SpeakItLens, SpeakItPostView} from '../speakit-agora/types.js';

export interface DossierCitation {
 documentId: string;
 pageOrSection: string;
 quote: string;
 checksumSha256?: string;
}

export interface AgendaItemDraft {
 id: string;
 title: string;
 summary: string;
 citations: DossierCitation[];
 contestedClaims: string[];
}

export type ParametricSceneTemplateId =
 | 'spatial_corridor'
 | 'allocation_network'
 | 'timeline_sequence'
 | 'rights_gate';

export interface ParametricSceneBinding {
 templateId: ParametricSceneTemplateId;
 title: string;
 parameters: Record<string, string | number | boolean>;
 citations: DossierCitation[];
}

export interface PreAssemblyPackage {
 assemblyId: string;
 institutionName: string;
 agenda: AgendaItemDraft[];
 visualBindings: ParametricSceneBinding[];
 chairApproved: boolean;
 chairNotes?: string;
 approvedAt?: number;
}

export interface PreAssemblyValidationResult {
 valid: boolean;
 errors: string[];
}

function isCitationValid(c: DossierCitation): boolean {
 return Boolean(c.documentId.trim() && c.pageOrSection.trim() && c.quote.trim());
}

/**
 * Enforces the Pre-Assembly Verification Gate:
 * No dossier summary or parametric 3D scene parameter can enter live deliberation
 * without explicit source citations and human chair ratification.
 */
export function validatePreAssemblyGate(pkg: PreAssemblyPackage): PreAssemblyValidationResult {
 const errors: string[] = [];

 if (!pkg.assemblyId.trim()) errors.push('Assembly identifier is required.');
 if (!pkg.institutionName.trim()) errors.push('Host institution name is required.');
 if (!pkg.agenda.length) errors.push('At least one agenda item is required.');

 for (const item of pkg.agenda) {
  if (!item.title.trim() || !item.summary.trim()) {
   errors.push(`Agenda item "${item.id || 'unknown'}" must have a title and summary.`);
  }
  if (!item.citations.length || !item.citations.every(isCitationValid)) {
   errors.push(`Agenda item "${item.id || item.title}" lacks complete source citations.`);
  }
 }

 for (const binding of pkg.visualBindings) {
  if (!binding.title.trim()) {
   errors.push(`Parametric visual binding "${binding.templateId}" requires a title.`);
  }
  if (!binding.citations.length || !binding.citations.every(isCitationValid)) {
   errors.push(`Parametric visual binding "${binding.title || binding.templateId}" lacks dossier citations.`);
  }
 }

 if (!pkg.chairApproved) {
  errors.push('Human chair sign-off (chairApproved=true) is mandatory before opening the assembly.');
 }

 return {
  valid: errors.length === 0,
  errors,
 };
}

export interface BlindSpotAuditInput {
 topicTitle: string;
 adoptedOutcomeLabel: string;
 outcomeCitations: DossierCitation[];
 agoraPosts: Pick<SpeakItPostView, 'id' | 'authorAlias' | 'effectiveLens' | 'minorityFlag' | 'text'>[];
 missingLenses: SpeakItLens[];
}

export interface BlindSpotAuditReport {
 topicTitle: string;
 adoptedOutcomeLabel: string;
 advisoryOnly: true;
 humanRatificationRequired: true;
 unresolvedMinorityObjections: Array<{postId: string; authorAlias: string; excerpt: string}>;
 missingLenses: SpeakItLens[];
 uncitedOutcomeWarning: boolean;
 recommendedChairPrompts: string[];
}

/**
 * Post-decision epistemic audit: surfaces unresolved minority objections, unrepresented
 * Agora lenses, and uncited outcomes. Strictly advisory: never prescribes an "AI-optimal" vote.
 */
export function buildBlindSpotAudit(input: BlindSpotAuditInput): BlindSpotAuditReport {
 const unresolvedMinorityObjections = input.agoraPosts
  .filter(p => p.minorityFlag)
  .map(p => ({
   postId: p.id,
   authorAlias: p.authorAlias,
   excerpt: p.text.trim().slice(0, 140),
  }));

 const uncitedOutcomeWarning =
  input.outcomeCitations.length === 0 || !input.outcomeCitations.every(isCitationValid);

 const recommendedChairPrompts: string[] = [];
 if (unresolvedMinorityObjections.length > 0) {
  recommendedChairPrompts.push(
   `Record and review ${unresolvedMinorityObjections.length} unresolved minority objection(s) before closing the minutes.`
  );
 }
 if (input.missingLenses.length > 0) {
  recommendedChairPrompts.push(
   `Unrepresented perspective(s) detected (${input.missingLenses.join(', ')}); consider inviting brief floor input or scheduling a follow-up session.`
  );
 }
 if (uncitedOutcomeWarning) {
  recommendedChairPrompts.push(
   'Adopted outcome currently lacks a verified dossier citation; attach source evidence or clarify its normative basis.'
  );
 }
 if (recommendedChairPrompts.length === 0) {
  recommendedChairPrompts.push(
   'All four thematic lenses and dossier citations are represented; the assembly may ratify the record.'
  );
 }

 return {
  topicTitle: input.topicTitle,
  adoptedOutcomeLabel: input.adoptedOutcomeLabel,
  advisoryOnly: true,
  humanRatificationRequired: true,
  unresolvedMinorityObjections,
  missingLenses: [...input.missingLenses],
  uncitedOutcomeWarning,
  recommendedChairPrompts,
 };
}

export type CorpusSourceCategory =
 | 'public_statutes'
 | 'institutional_archives'
 | 'anonymised_procedural_templates'
 | 'domain_glossary'
 | 'private_citizen_qa'
 | 'individual_ballots'
 | 'raw_identity_records';

export interface CommunityAdapterCorpus {
 institutionId: string;
 baseModelId: string;
 adapterVersion: string;
 categories: CorpusSourceCategory[];
 recordCount: number;
}

export interface EphemeralMemoryPolicy {
 retainCitizenPrivateQueries: false;
 retainIndividualBallotsForTraining: false;
 allowedCategories: readonly CorpusSourceCategory[];
}

export const DEFAULT_EPHEMERAL_POLICY: EphemeralMemoryPolicy = {
 retainCitizenPrivateQueries: false,
 retainIndividualBallotsForTraining: false,
 allowedCategories: [
  'public_statutes',
  'institutional_archives',
  'anonymised_procedural_templates',
  'domain_glossary',
 ],
};

/**
 * Validates that community LoRA / distillation pipelines train exclusively on public
 * institutional knowledge and never ingest private citizen inquiries or individual votes.
 */
export function validateCommunityAdapterScope(
 corpus: CommunityAdapterCorpus,
 policy: EphemeralMemoryPolicy = DEFAULT_EPHEMERAL_POLICY
): {allowed: boolean; violations: string[]} {
 const violations: string[] = [];
 const forbidden: CorpusSourceCategory[] = [
  'private_citizen_qa',
  'individual_ballots',
  'raw_identity_records',
 ];

 for (const cat of corpus.categories) {
  if (forbidden.includes(cat)) {
   violations.push(`Forbidden training source "${cat}" violates Ephemeral Citizen Memory policy.`);
  } else if (!policy.allowedCategories.includes(cat)) {
   violations.push(`Unauthorised corpus category "${cat}" is outside allowed institutional scope.`);
  }
 }

 if (!corpus.baseModelId.trim()) {
  violations.push('An explicit open-weight baseModelId is required.');
 }
 if (corpus.recordCount <= 0) {
  violations.push('Adapter corpus must contain at least one verified public record.');
 }

 return {
  allowed: violations.length === 0,
  violations,
 };
}
