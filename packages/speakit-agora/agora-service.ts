import {randomUUID} from 'node:crypto';
import type {DecisionEngine} from '../deliberation-guard/decisions.js';
import {SpeakItStore} from './store.js';
import {
 SPEAKIT_LENSES,
 type SpeakItCompass,
 type SpeakItInsightView,
 type SpeakItLens,
 type SpeakItModeratorState,
 type SpeakItPostView,
 type SpeakItRoomView,
 type SpeakItStateResponse,
 type SpeakItSynthesisPreview,
} from './types.js';

const LENS_SET = new Set<SpeakItLens>(['tech', 'social', 'sustain', 'opinion']);

export class SpeakItError extends Error {
 constructor(readonly statusCode: number, message: string) {
  super(message);
  this.name = 'SpeakItError';
 }
}

function assertCondition(cond: unknown, statusCode: number, message: string): asserts cond {
 if (!cond) throw new SpeakItError(statusCode, message);
}

export interface AgoraServiceOptions {
 store: SpeakItStore;
 decisions: DecisionEngine;
 cooldownMs?: number;
 aiInsightsEnabled?: boolean;
 generateInsight?: (input: {
  postText: string;
  lens: SpeakItLens;
  lensLabel: string;
  topicTitle: string;
 }) => Promise<{text: string; source: string}>;
 generateSynthesis?: (input: {
  posts: SpeakItPostView[];
  missingLenses: SpeakItLens[];
  topicTitle: string;
 }) => Promise<{text: string; source: 'live' | 'fallback'}>;
}

function deterministicInsight(postText: string, lens: SpeakItLens): string {
 const excerpt = postText.trim().slice(0, 90);
 const suffix = postText.trim().length > 90 ? '…' : '';
 switch (lens) {
  case 'tech':
   return `Under the Technical & Evidence lens, this intervention ("${excerpt}${suffix}") highlights verifiable dossier evidence, procedural feasibility, and error safeguards.`;
  case 'social':
   return `Under the Social & Relational lens, this intervention ("${excerpt}${suffix}") foregrounds lived human impact, barriers to participation, and risk of group exclusion.`;
  case 'sustain':
   return `Under the Institutional & Long-Term lens, this intervention ("${excerpt}${suffix}") evaluates rule durability, precedent, and accountability over time.`;
  case 'opinion':
   return `Under the Values & Personal Judgement lens, this intervention ("${excerpt}${suffix}") states a principled priority or hesitation open to community response.`;
 }
}

function deterministicSynthesis(
 posts: SpeakItPostView[],
 missingLenses: SpeakItLens[],
 topicTitle: string
): string {
 if (!posts.length) {
  return `No interventions have been posted yet in the Agora for "${topicTitle}". Participants may contribute under any of the four thematic lenses.`;
 }
 const byLens = new Map<SpeakItLens, SpeakItPostView[]>();
 for (const p of posts) {
  const arr = byLens.get(p.effectiveLens) || [];
  arr.push(p);
  byLens.set(p.effectiveLens, arr);
 }
 const parts: string[] = [];
 for (const def of SPEAKIT_LENSES) {
  const items = byLens.get(def.id) || [];
  if (!items.length) continue;
  const lead = items.find(x => x.flaggedForPresident) || items.find(x => x.minorityFlag) || items[0];
  const sample = lead.text.slice(0, 80);
  parts.push(`${def.label} (${items.length}): "${sample}${lead.text.length > 80 ? '…' : ''}".`);
 }
 const minorities = posts.filter(p => p.minorityFlag);
 if (minorities.length) {
  parts.push(`Preserved ${minorities.length} distinct minority objection(s) warning of overlooked impacts or exclusion.`);
 }
 if (missingLenses.length) {
  const labels = missingLenses.map(id => SPEAKIT_LENSES.find(l => l.id === id)?.label || id).join(', ');
  parts.push(`Unrepresented dimension(s): ${labels}.`);
 }
 return parts.join(' ').split(/\s+/).slice(0, 120).join(' ');
}

/**
 * Framework-agnostic service for SpeakIt ("The Four-Lens Agora").
 * Manages public posting, non-censoring triage, minority-objection preservation,
 * cached AI-on-lens inspection, and chair-controlled room synthesis.
 */
export class SpeakItAgoraService {
 private readonly lastPostAt = new Map<string, number>();
 private currentSynthesis: SpeakItSynthesisPreview | null = null;

 constructor(private readonly opts: AgoraServiceOptions) {}

 getState(sessionId: string, topicId: string, viewerPersonId?: string | null): SpeakItStateResponse {
  const room = this.opts.store.ensureRoom(sessionId, topicId);
  return {
   enabled: true,
   aiInsightsEnabled: this.opts.aiInsightsEnabled ?? true,
   room,
   myAlias: viewerPersonId ? this.opts.store.getOrCreateAlias(sessionId, viewerPersonId) : null,
   compass: this.opts.store.computeCompass(sessionId),
   clusterCounts: this.opts.store.clusterCounts(sessionId),
   posts: this.opts.store.listPosts(sessionId, {includeHidden: false, viewerPersonId}),
   synthesis: this.currentSynthesis && this.currentSynthesis.sessionId === sessionId ? this.currentSynthesis : null,
  };
 }

 getModeratorState(sessionId: string, topicId: string): SpeakItModeratorState {
  const room = this.opts.store.ensureRoom(sessionId, topicId);
  return {
   enabled: true,
   room,
   compass: this.opts.store.computeCompass(sessionId),
   posts: this.opts.store.listPosts(sessionId, {includeHidden: true}),
   synthesis: this.currentSynthesis && this.currentSynthesis.sessionId === sessionId ? this.currentSynthesis : null,
  };
 }

 async setAlias(sessionId: string, topicId: string, personId: string, rawAlias: string): Promise<string> {
  const cleaned = rawAlias.trim().slice(0, 32);
  assertCondition(cleaned.length >= 2, 400, 'Alias must contain at least 2 characters.');
  const mod = await this.opts.decisions.moderationGuard(cleaned, {topicTitle: topicId});
  assertCondition(!mod.is_abusive && !mod.attempts_prompt_injection, 400, 'Proposed alias violates technical safety rules.');
  this.opts.store.ensureRoom(sessionId, topicId);
  return this.opts.store.setAlias(sessionId, personId, cleaned);
 }

 async submitPost(input: {
  sessionId: string;
  topicId: string;
  topicTitle?: string;
  personId: string;
  text: string;
  lens?: SpeakItLens | 'auto' | null;
  parentId?: string | null;
  requiredCriteria?: string[];
 }): Promise<{post: SpeakItPostView; compass: SpeakItCompass}> {
  const room = this.opts.store.ensureRoom(input.sessionId, input.topicId);
  assertCondition(!room.chatMuted, 403, 'Agora posting is temporarily muted by the moderator.');
  assertCondition(!room.frozen, 409, 'Agora is temporarily frozen while the chair reviews synthesis.');

  const cooldownMs = this.opts.cooldownMs ?? 0;
  const key = `${input.sessionId}|${input.personId}`;
  const now = Date.now();
  const prev = this.lastPostAt.get(key) || 0;
  assertCondition(now - prev >= cooldownMs, 429, 'Please wait a few seconds before posting again.');

  const text = input.text.trim().slice(0, 500);
  assertCondition(text.length >= 3, 400, 'Intervention must contain at least 3 characters.');

  const parentId = input.parentId?.trim() || null;
  if (parentId) {
   const parent = this.opts.store.getPostRaw(parentId);
   assertCondition(parent && parent.session_id === input.sessionId && !parent.hidden, 404, 'Parent post is unavailable.');
  }

  let declaredLens: SpeakItLens | null = null;
  if (input.lens && input.lens !== 'auto') {
   assertCondition(LENS_SET.has(input.lens), 400, 'Invalid thematic lens.');
   declaredLens = input.lens;
  }

  const mod = await this.opts.decisions.moderationGuard(text, {topicTitle: input.topicTitle || input.topicId});
  assertCondition(!mod.attempts_prompt_injection, 400, 'Submission rejected by prompt-injection filter.');
  assertCondition(!mod.is_abusive, 400, 'Please express your disagreement without personal abuse.');
  assertCondition(mod.is_on_topic, 400, 'Please submit a substantive contribution relevant to the topic.');

  const existingClusters = this.opts.store.clusterCounts(input.sessionId);
  const [suggested, triage] = await Promise.all([
   declaredLens ? Promise.resolve(null) : this.opts.decisions.lensSuggestion(text),
   this.opts.decisions.deliberationTriage(text, {
    topicId: input.topicId,
    requiredCriteria: input.requiredCriteria,
    existingClusters,
   }),
  ]);

  const effectiveLens: SpeakItLens = declaredLens || suggested?.primary_lens || 'opinion';
  this.lastPostAt.set(key, now);

  const {post} = this.opts.store.createPost({
   sessionId: input.sessionId,
   sceneId: input.topicId,
   parentId,
   personId: input.personId,
   text,
   declaredLens,
   suggestedLens: suggested?.primary_lens || null,
   effectiveLens,
   stanceCluster: triage.stance_cluster,
   minorityFlag: triage.minority_objection,
  });

  return {
   post,
   compass: this.opts.store.computeCompass(input.sessionId),
  };
 }

 toggleReaction(
  sessionId: string,
  postId: string,
  personId: string,
  lens: SpeakItLens
 ): {active: boolean; post: SpeakItPostView; compass: SpeakItCompass} {
  assertCondition(LENS_SET.has(lens), 400, 'Invalid reaction lens.');
  const updated = this.opts.store.toggleReaction(postId, personId, lens);
  assertCondition(updated && updated.post.sessionId === sessionId, 404, 'Post is unavailable.');
  return {
   ...updated,
   compass: this.opts.store.computeCompass(sessionId),
  };
 }

 async requestInsight(
  sessionId: string,
  topicTitle: string,
  postId: string,
  lens: SpeakItLens
 ): Promise<{cached: boolean; insight: SpeakItInsightView}> {
  assertCondition(this.opts.aiInsightsEnabled ?? true, 503, 'AI-on-lens analysis is disabled.');
  assertCondition(LENS_SET.has(lens), 400, 'Select a valid thematic lens.');
  const post = this.opts.store.getPostRaw(postId);
  assertCondition(post && post.session_id === sessionId && !post.hidden, 404, 'Post is unavailable.');

  const cached = this.opts.store.getInsight(postId, lens);
  if (cached) {
   return {cached: true, insight: cached};
  }

  const lensDef = SPEAKIT_LENSES.find(l => l.id === lens)!;
  let text = '';
  let source = 'fallback';
  if (this.opts.generateInsight) {
   try {
    const out = await this.opts.generateInsight({
     postText: post.text,
     lens,
     lensLabel: lensDef.label,
     topicTitle,
    });
    if (out.text.trim().length >= 10) {
     text = out.text.trim().slice(0, 700);
     source = out.source || 'live';
    }
   } catch {
    // Fall through to deterministic lens framing.
   }
  }
  if (!text) {
   text = deterministicInsight(post.text, lens);
   source = 'fallback';
  }
  const saved = this.opts.store.saveInsight(postId, lens, text, source);
  return {cached: false, insight: saved};
 }

 async beginSynthesis(sessionId: string, topicId: string, topicTitle: string): Promise<{room: SpeakItRoomView; preview: SpeakItSynthesisPreview}> {
  const room = this.opts.store.setFrozen(sessionId, topicId, true);
  const posts = this.opts.store.snapshotForSynthesis(sessionId, 60);
  const compass = this.opts.store.computeCompass(sessionId);

  let text = '';
  let source: 'live' | 'fallback' = 'fallback';
  if (this.opts.generateSynthesis && posts.length) {
   try {
    const out = await this.opts.generateSynthesis({
     posts,
     missingLenses: compass.missingLenses,
     topicTitle,
    });
    if (out.text.trim().length >= 12) {
     text = out.text.trim();
     source = out.source;
    }
   } catch {
    // Deterministic fallback preserves synthesis reliability.
   }
  }
  if (!text) {
   text = deterministicSynthesis(posts, compass.missingLenses, topicTitle);
   source = 'fallback';
  }

  const now = Date.now();
  this.currentSynthesis = {
   previewId: randomUUID(),
   sessionId,
   sceneId: topicId,
   text,
   source,
   status: 'preview',
   createdAt: now,
   autoSpeakAt: now + 5000,
   missingLenses: compass.missingLenses,
   postCount: compass.totalPosts,
   minorityHighlights: posts.filter(p => p.minorityFlag).length,
   flaggedCount: posts.filter(p => p.flaggedForPresident).length,
  };

  return {room, preview: this.currentSynthesis};
 }

 completeSynthesis(previewId: string, editedText?: string): {room: SpeakItRoomView; synthesis: SpeakItSynthesisPreview} {
  assertCondition(this.currentSynthesis && this.currentSynthesis.previewId === previewId, 404, 'Active synthesis preview not found.');
  assertCondition(this.currentSynthesis.status === 'preview', 409, 'Synthesis preview already finalised.');
  const finalText = typeof editedText === 'string' && editedText.trim() ? editedText.trim().slice(0, 1400) : this.currentSynthesis.text;
  this.currentSynthesis = {
   ...this.currentSynthesis,
   text: finalText,
   status: 'spoken',
  };
  const room = this.opts.store.setFrozen(this.currentSynthesis.sessionId, this.currentSynthesis.sceneId, false);
  return {room, synthesis: this.currentSynthesis};
 }

 cancelSynthesis(previewId: string): {room: SpeakItRoomView; synthesis: SpeakItSynthesisPreview} {
  assertCondition(this.currentSynthesis && this.currentSynthesis.previewId === previewId, 404, 'Synthesis preview not found.');
  this.currentSynthesis = {...this.currentSynthesis, status: 'cancelled'};
  const room = this.opts.store.setFrozen(this.currentSynthesis.sessionId, this.currentSynthesis.sceneId, false);
  return {room, synthesis: this.currentSynthesis};
 }

 moderateHide(sessionId: string, postId: string, hidden: boolean, reason?: string) {
  const post = this.opts.store.setHidden(postId, hidden, reason);
  assertCondition(post && post.sessionId === sessionId, 404, 'Post not found.');
  return {post, compass: this.opts.store.computeCompass(sessionId)};
 }

 moderateFlag(sessionId: string, postId: string, flagged: boolean) {
  const post = this.opts.store.setFlagged(postId, flagged);
  assertCondition(post && post.sessionId === sessionId, 404, 'Post not found.');
  return post;
 }

 moderateMute(sessionId: string, topicId: string, muted: boolean): SpeakItRoomView {
  return this.opts.store.setChatMuted(sessionId, topicId, muted);
 }
}
