export type AssistantRole = 'general' | 'legal' | 'technical' | 'social' | 'institutional';
export type EqualizerLocale = 'en' | 'el';

export const ASSISTANT_ROLES: readonly AssistantRole[] = [
 'general',
 'legal',
 'technical',
 'social',
 'institutional',
];

const ROLE_INSTRUCTIONS: Record<EqualizerLocale, Record<AssistantRole, string>> = {
 en: {
  general: '',
  legal:
   'Legal Counsel lens: focus on applicable statutes, procedural legality, burden of proof, due-process safeguards, and the boundary between inherited law and new assembly resolutions.',
  technical:
   'Technical Analyst lens: clarify operational mechanisms, quantitative tolerances, failure modes, verification protocols, and cost/resource constraints strictly grounded in the dossier.',
  social:
   'Social & Relational lens: surface lived human impact, barriers to access, exclusion risks for non-digital or minority groups, and distribution of civic responsibility.',
  institutional:
   'Institutional Designer lens: examine long-term precedent, rule resilience, accountability chains, and the preservation of human oversight.',
 },
 el: {
  general: '',
  legal:
   'Ρόλος Νομικού Συμβούλου: εστίασε στις εφαρμοστέες διατάξεις, τις προϋποθέσεις νομιμότητας, το βάρος απόδειξης και τις εγγυήσεις, διακρίνοντας το κληροδοτημένο δίκαιο από τις αποφάσεις της Συνέλευσης.',
  technical:
   'Ρόλος Τεχνικού Αναλυτή: εξήγησε με σαφήνεια τους τεχνικούς μηχανισμούς, τις μετρήσεις, τα πρωτόκολλα ελέγχου και τις δικλείδες σφάλματος βάσει του φακέλου.',
  social:
   'Ρόλος Κοινωνικού-Ηθικού Παρατηρητή: ανάδειξε τον αντίκτυπο στους πολίτες, τον κίνδυνο αποκλεισμού και τη συλλογική ευθύνη.',
  institutional:
   'Ρόλος Θεσμικού Σχεδιαστή: εξέτασε το θεσμικό προηγούμενο, την ανθεκτικότητα των κανόνων και την ισορροπία ανθρώπινης εποπτείας.',
 },
};

/**
 * Returns the explicit analytical lens directive for a personal civic advisor.
 */
export function assistantRoleInstruction(
 role: AssistantRole = 'general',
 locale: EqualizerLocale = 'en'
): string {
 return ROLE_INSTRUCTIONS[locale][role] || '';
}

/**
 * Composes a base grounding policy with a selected role perspective.
 */
export function withRolePolicy(
 basePolicy: string,
 role: AssistantRole = 'general',
 locale: EqualizerLocale = 'en'
): string {
 const hint = assistantRoleInstruction(role, locale);
 return hint ? `${basePolicy.trim()} ${hint}` : basePolicy.trim();
}

/**
 * Builds a structured "Strongest Counterargument" prompt so participants can stress-test
 * any consensus claim or draft proposal against dossier evidence.
 */
export function buildCounterargumentPrompt(
 claim: string,
 dossierExcerpt: string,
 locale: EqualizerLocale = 'en'
): string {
 if (locale === 'el') {
  return [
   'Διατύπωσε τον ισχυρότερο, πιο τεκμηριωμένο αντίλογο απέναντι στον παρακάτω ισχυρισμό, αξιοποιώντας μόνο τα στοιχεία του φακέλου.',
   'Μην αναπαράγεις ρητορικές κοινοτοπίες: ανάδειξε ποιο κόστος, ποιος κίνδυνος αποκλεισμού ή ποιο τεκμήριο αμφισβητεί τη θέση.',
   `Ισχυρισμός: ${claim.trim()}`,
   `Απόσπασμα φακέλου: ${dossierExcerpt.trim()}`,
  ].join('\n');
 }
 return [
  'Articulate the strongest, evidence-grounded counterargument to the claim below using only the supplied dossier excerpt.',
  'Avoid generic filler: identify concrete operational trade-offs, exclusion risks, or evidentiary gaps that challenge the claim.',
  `Claim: ${claim.trim()}`,
  `Dossier excerpt: ${dossierExcerpt.trim()}`,
 ].join('\n');
}

/**
 * Builds a concrete "Everyday Example" prompt translating specialised jargon into
 * an ordinary institutional situation without stripping procedural accuracy.
 */
export function buildEverydayExamplePrompt(
 topic: string,
 role: AssistantRole = 'general',
 locale: EqualizerLocale = 'en'
): string {
 const lens = assistantRoleInstruction(role, locale);
 if (locale === 'el') {
  return [
   'Δώσε ένα απτό, καθημερινό παράδειγμα που εξηγεί πώς επηρεάζει στην πράξη τους πολίτες το παρακάτω ζήτημα, διατηρώντας την ακρίβεια των όρων.',
   lens ? `Οπτική: ${lens}` : '',
   `Θέμα: ${topic.trim()}`,
  ]
   .filter(Boolean)
   .join('\n');
 }
 return [
  'Provide one concrete everyday example illustrating how the issue below affects ordinary participants in practice while preserving procedural accuracy.',
  lens ? `Perspective: ${lens}` : '',
  `Topic: ${topic.trim()}`,
 ]
  .filter(Boolean)
  .join('\n');
}
