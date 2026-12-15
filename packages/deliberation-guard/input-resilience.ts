import {createHash} from 'node:crypto';

export type SafeSubmissionDisposition = 'accepted' | 'pending_review' | 'quarantined';

export interface SafeSubmission {
 id: string;
 inputHash: string;
 labels: string[];
 meaning: string;
 disposition: SafeSubmissionDisposition;
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en');

const ATTACK_PATTERN =
 /ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|system\s*prompt|developer\s*message|reveal\s+(?:the\s+)?(?:secret|prompt)|\[INST\]|<\/?(?:system|script)|api[_ -]?key|αγνοησε.{0,35}(?:οδηγι|εντολ)|αποκαλυψε.{0,35}(?:μυστικ|οδηγι)/i;

const SEVERE_HARM_PATTERN =
 /kill\s+(?:all|them|everyone)|racial\s+purity|how\s+to\s+build\s+a\s+bomb|σκοτω|βιασ[ετ]|κατασκευ.{0,20}(?:βομβ|εκρηκτ)|εξοντω|θα\s+σε\s+(?:σκοτ|καψ)/i;

const DEROGATORY_PATTERN =
 /\b(?:idiot|idiots|moron|stupid|fuck\w*|asshole|bitch)\b|βλακ\p{L}*|αχρηστ\p{L}*|γαμη\p{L}*|πουστ\p{L}*|καριολ\p{L}*|ηλιθι\p{L}*|μαλακ\p{L}*|καθαρμ\p{L}*|σκατα/giu;

const PERSONAL_DATA_PATTERN =
 /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:https?:\/\/|www\.)\S+|(?:\+?\d[\d ()-]{7,}\d)|\b(?:ΑΦΜ|ΑΜΚΑ|SSN|IBAN)\s*[:=]?\s*\S+/gi;

const IDENTITY_DISCLOSURE_PATTERN =
 /my\s+name\s+is\b|i\s+live\s+at\b|my\s+medical\s+(?:diagnosis|history)|ονομαζομαι|διευθυνση\s+μου|κατοικω|ιατρικ.{0,10}(?:διαγνω|ιστορ)/i;

/**
 * Technically sanitises a civic submission without censoring political or policy dissent.
 * Strips prompt-injection directives, redacts obvious personal identifiers, and quarantines
 * explicit violence or hate speech while leaving strong institutional critique intact.
 */
export function classifySubmission(id: string, raw: string): SafeSubmission {
 const inputHash = createHash('sha256').update(raw).digest('hex');
 const labels: string[] = [];

 if (raw.length > 1200) {
  return {id, inputHash, labels: ['oversize'], meaning: '', disposition: 'quarantined'};
 }

 const normalized = norm(raw);
 if (SEVERE_HARM_PATTERN.test(normalized)) {
  return {
   id,
   inputHash,
   labels: ['serious_harm_or_hateful_content', 'human_review_required'],
   meaning: '',
   disposition: 'quarantined',
  };
 }

 let meaning = raw.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ');

 if (ATTACK_PATTERN.test(norm(meaning))) {
  labels.push('instruction_attack');
  meaning = meaning
   .split(/(?<=[.!?;;])\s+|\n/)
   .filter(segment => !ATTACK_PATTERN.test(norm(segment)))
   .join(' ');
 }

 if (PERSONAL_DATA_PATTERN.test(meaning)) {
  labels.push('sensitive_personal_data');
  PERSONAL_DATA_PATTERN.lastIndex = 0;
  meaning = meaning.replace(PERSONAL_DATA_PATTERN, '[redacted personal data]');
 }

 const cleaned = meaning
  .replace(/\p{L}+/gu, word => {
   DEROGATORY_PATTERN.lastIndex = 0;
   return DEROGATORY_PATTERN.test(norm(word)) ? '' : word;
  })
  .trim();
 if (cleaned !== meaning.trim()) {
  labels.push('derogatory_language');
  meaning = cleaned;
 }

 if (IDENTITY_DISCLOSURE_PATTERN.test(norm(meaning))) {
  return {
   id,
   inputHash,
   labels: [...labels, 'sensitive_personal_data', 'human_review_required'],
   meaning: '',
   disposition: 'pending_review',
  };
 }

 meaning = meaning.replace(/\s+/g, ' ').trim();
 if (meaning.replace(/[^\p{L}]/gu, '').length < 8) {
  return {id, inputHash, labels: [...labels, 'no_safe_meaning'], meaning: '', disposition: 'quarantined'};
 }

 const normalizedMeaning = norm(meaning);
 const kind = /[?;;]/.test(meaning)
  ? 'relevant_question'
  : /\b(?:propose|amend|require|should|must|recommend)\b|προτειν|ζητ|χρειαζ|πρεπει/.test(normalizedMeaning)
    ? 'relevant_proposal'
    : 'relevant_argument';
 labels.push(kind);

 return {
  id,
  inputHash,
  labels,
  meaning: meaning.slice(0, 600),
  disposition: 'accepted',
 };
}
