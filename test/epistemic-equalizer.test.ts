import test from 'node:test';
import assert from 'node:assert/strict';
import {
 ASSISTANT_ROLES,
 buildBlindSpotAudit,
 buildCounterargumentPrompt,
 buildEverydayExamplePrompt,
 validateCommunityAdapterScope,
 validatePreAssemblyGate,
 withRolePolicy,
 type PreAssemblyPackage,
} from '../packages/epistemic-equalizer/index.js';

test('four analytical roles and counterargument helpers remain bilingual and structured', () => {
 assert.deepEqual(ASSISTANT_ROLES, ['general', 'legal', 'technical', 'social', 'institutional']);
 const policyEn = withRolePolicy('Ground every answer in the dossier.', 'legal', 'en');
 assert.match(policyEn, /Legal Counsel lens/i);
 const policyEl = withRolePolicy('Στήριξε κάθε απάντηση στον φάκελο.', 'technical', 'el');
 assert.match(policyEl, /Τεχνικού Αναλυτή/);

 const counter = buildCounterargumentPrompt('Digital-only check-in lowers operating costs.', 'Annex B p.14 notes 19% offline users.', 'en');
 assert.match(counter, /Claim:/);
 assert.match(counter, /Dossier excerpt:/);

 const example = buildEverydayExamplePrompt('Mandatory appeal window', 'social', 'en');
 assert.match(example, /Social & Relational lens/);
});

test('validatePreAssemblyGate blocks uncited bindings and unratified drafts', () => {
 const validPkg: PreAssemblyPackage = {
  assemblyId: 'lib-2027-01',
  institutionName: 'Municipal Public Library',
  agenda: [
   {
    id: 'item-1',
    title: 'Access hours and non-digital entry',
    summary: 'Proposed evening access policy backed by usage logs.',
    citations: [{documentId: 'charter-2026.pdf', pageOrSection: 'Section 3.2', quote: 'Stairs at south entrance limit access.'}],
    contestedClaims: ['Main branch serves entire neighbourhood'],
   },
  ],
  visualBindings: [
   {
    templateId: 'spatial_corridor',
    title: 'Branch entry accessibility map',
    parameters: {stepCount: 7, rampInstalled: false},
    citations: [{documentId: 'audit-access.pdf', pageOrSection: 'p. 4', quote: 'Seven steps without ramp at primary door.'}],
   },
  ],
  chairApproved: true,
 };

 assert.equal(validatePreAssemblyGate(validPkg).valid, true);

 const unapproved = validatePreAssemblyGate({...validPkg, chairApproved: false});
 assert.equal(unapproved.valid, false);
 assert.ok(unapproved.errors.some(e => /chairApproved=true/.test(e)));

 const uncitedVisual = validatePreAssemblyGate({
  ...validPkg,
  visualBindings: [{templateId: 'rights_gate', title: 'Uncited visual', parameters: {}, citations: []}],
 });
 assert.equal(uncitedVisual.valid, false);
 assert.ok(uncitedVisual.errors.some(e => /lacks dossier citations/.test(e)));
});

test('buildBlindSpotAudit preserves minority dissent and remains strictly advisory', () => {
 const report = buildBlindSpotAudit({
  topicTitle: 'Heatwave Cooling Shelter Designation',
  adoptedOutcomeLabel: 'Approve Site A conditionally',
  outcomeCitations: [{documentId: 'report.pdf', pageOrSection: 'p. 2', quote: 'Capacity 120 persons.'}],
  agoraPosts: [
   {
    id: 'p1',
    authorAlias: 'Participant #4',
    effectiveLens: 'social',
    minorityFlag: true,
    text: 'However, the only entrance to Site A has seven steps, excluding wheelchair users.',
   },
  ],
  missingLenses: ['sustain'],
 });

 assert.equal(report.advisoryOnly, true);
 assert.equal(report.humanRatificationRequired, true);
 assert.equal(report.unresolvedMinorityObjections.length, 1);
 assert.deepEqual(report.missingLenses, ['sustain']);
 assert.equal(report.uncitedOutcomeWarning, false);
 assert.ok(report.recommendedChairPrompts.length >= 2);
});

test('validateCommunityAdapterScope strictly rejects private citizen Q&A and ballots from LoRA training', () => {
 const cleanCorpus = validateCommunityAdapterScope({
  institutionId: 'uni-senate',
  baseModelId: 'qwen3:14b',
  adapterVersion: 'v0.1.0',
  categories: ['public_statutes', 'institutional_archives', 'domain_glossary'],
  recordCount: 142,
 });
 assert.equal(cleanCorpus.allowed, true);
 assert.equal(cleanCorpus.violations.length, 0);

 const leakyCorpus = validateCommunityAdapterScope({
  institutionId: 'uni-senate',
  baseModelId: 'qwen3:14b',
  adapterVersion: 'v0.1.1',
  categories: ['public_statutes', 'private_citizen_qa', 'individual_ballots'],
  recordCount: 250,
 });
 assert.equal(leakyCorpus.allowed, false);
 assert.equal(leakyCorpus.violations.length, 2);
 assert.ok(leakyCorpus.violations.every(v => /Ephemeral Citizen Memory/.test(v)));
});
