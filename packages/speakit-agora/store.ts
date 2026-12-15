import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
 SpeakItCompass,
 SpeakItInsightView,
 SpeakItLens,
 SpeakItPostView,
 SpeakItRoomView,
} from './types.js';

const LENSES: SpeakItLens[] = ['tech', 'social', 'sustain', 'opinion'];

export class SpeakItStore {
 readonly db: DatabaseSync;
 private readonly defaultAliasPrefix: string;

 constructor(dbPath: string, opts?: {defaultAliasPrefix?: string}) {
  this.defaultAliasPrefix = opts?.defaultAliasPrefix?.trim() || 'Participant';
  if (dbPath !== ':memory:') {
   fs.mkdirSync(path.dirname(dbPath), {recursive: true});
  }
  this.db = new DatabaseSync(dbPath);
  this.db.exec(`
   PRAGMA journal_mode=WAL;
   PRAGMA synchronous=NORMAL;
   PRAGMA foreign_keys=ON;
   PRAGMA busy_timeout=5000;

   CREATE TABLE IF NOT EXISTS speakit_rooms (
    session_id TEXT PRIMARY KEY,
    scene_id TEXT NOT NULL,
    chat_muted INTEGER NOT NULL DEFAULT 0,
    frozen INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
   );

   CREATE TABLE IF NOT EXISTS speakit_aliases (
    session_id TEXT NOT NULL,
    person_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    alias TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (session_id, person_id)
   );

   CREATE TABLE IF NOT EXISTS speakit_posts (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    scene_id TEXT NOT NULL,
    parent_id TEXT,
    person_id TEXT NOT NULL,
    author_alias TEXT NOT NULL,
    text TEXT NOT NULL,
    declared_lens TEXT,
    suggested_lens TEXT,
    effective_lens TEXT NOT NULL,
    stance_cluster TEXT,
    minority_flag INTEGER NOT NULL DEFAULT 0,
    flagged_for_president INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    hidden_reason TEXT,
    created_at INTEGER NOT NULL
   );

   CREATE INDEX IF NOT EXISTS speakit_posts_session_idx
    ON speakit_posts(session_id, created_at);

   CREATE TABLE IF NOT EXISTS speakit_reactions (
    post_id TEXT NOT NULL,
    person_id TEXT NOT NULL,
    lens TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (post_id, person_id, lens),
    FOREIGN KEY (post_id) REFERENCES speakit_posts(id) ON DELETE CASCADE
   );

   CREATE TABLE IF NOT EXISTS speakit_ai_insights (
    post_id TEXT NOT NULL,
    lens TEXT NOT NULL,
    text TEXT NOT NULL,
    source TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (post_id, lens),
    FOREIGN KEY (post_id) REFERENCES speakit_posts(id) ON DELETE CASCADE
   );
  `);
 }

 ensureRoom(sessionId: string, sceneId: string): SpeakItRoomView {
  const existing = this.db
   .prepare('SELECT session_id, scene_id, chat_muted, frozen, updated_at FROM speakit_rooms WHERE session_id = ?')
   .get(sessionId) as any;
  const now = Date.now();
  if (!existing) {
   this.db
    .prepare('INSERT INTO speakit_rooms (session_id, scene_id, chat_muted, frozen, updated_at) VALUES (?, ?, 0, 0, ?)')
    .run(sessionId, sceneId, now);
   return {sessionId, sceneId, chatMuted: false, frozen: false, updatedAt: now};
  }
  if (existing.scene_id !== sceneId) {
   this.db.prepare('UPDATE speakit_rooms SET scene_id = ?, updated_at = ? WHERE session_id = ?').run(sceneId, now, sessionId);
  }
  return {
   sessionId: existing.session_id,
   sceneId,
   chatMuted: Boolean(existing.chat_muted),
   frozen: Boolean(existing.frozen),
   updatedAt: existing.scene_id !== sceneId ? now : Number(existing.updated_at),
  };
 }

 getOrCreateAlias(sessionId: string, personId: string): string {
  const row = this.db
   .prepare('SELECT alias FROM speakit_aliases WHERE session_id = ? AND person_id = ?')
   .get(sessionId, personId) as {alias: string} | undefined;
  if (row) return row.alias;
  const maxRow = this.db
   .prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM speakit_aliases WHERE session_id = ?')
   .get(sessionId) as {max_seq: number};
  const seq = Number(maxRow?.max_seq || 0) + 1;
  const alias = `${this.defaultAliasPrefix} #${seq}`;
  this.db
   .prepare('INSERT OR IGNORE INTO speakit_aliases (session_id, person_id, seq, alias, updated_at) VALUES (?, ?, ?, ?, ?)')
   .run(sessionId, personId, seq, alias, Date.now());
  const stored = this.db
   .prepare('SELECT alias FROM speakit_aliases WHERE session_id = ? AND person_id = ?')
   .get(sessionId, personId) as {alias: string} | undefined;
  return stored?.alias || alias;
 }

 setAlias(sessionId: string, personId: string, alias: string): string {
  const current = this.getOrCreateAlias(sessionId, personId);
  const clean = alias.trim().slice(0, 32);
  if (!clean) return current;
  this.db
   .prepare('UPDATE speakit_aliases SET alias = ?, updated_at = ? WHERE session_id = ? AND person_id = ?')
   .run(clean, Date.now(), sessionId, personId);
  return clean;
 }

 createPost(input: {
  sessionId: string;
  sceneId: string;
  parentId: string | null;
  personId: string;
  text: string;
  declaredLens: SpeakItLens | null;
  suggestedLens: SpeakItLens | null;
  effectiveLens: SpeakItLens;
  stanceCluster: string | null;
  minorityFlag: boolean;
 }): {post: SpeakItPostView; alias: string} {
  const alias = this.getOrCreateAlias(input.sessionId, input.personId);
  const id = randomUUID();
  const createdAt = Date.now();
  this.db
   .prepare(`
    INSERT INTO speakit_posts (
     id, session_id, scene_id, parent_id, person_id, author_alias,
     text, declared_lens, suggested_lens, effective_lens, stance_cluster,
     minority_flag, flagged_for_president, hidden, hidden_reason, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?)
   `)
   .run(
    id,
    input.sessionId,
    input.sceneId,
    input.parentId,
    input.personId,
    alias,
    input.text,
    input.declaredLens,
    input.suggestedLens,
    input.effectiveLens,
    input.stanceCluster,
    input.minorityFlag ? 1 : 0,
    createdAt
   );
  const post = this.getPost(id, input.personId)!;
  return {post, alias};
 }

 getPostRaw(postId: string) {
  return this.db.prepare('SELECT * FROM speakit_posts WHERE id = ?').get(postId) as any | undefined;
 }

 getPost(postId: string, viewerPersonId?: string | null): SpeakItPostView | null {
  const row = this.getPostRaw(postId);
  if (!row) return null;
  const views = this.hydratePosts([row], viewerPersonId);
  return views[0] || null;
 }

 toggleReaction(postId: string, personId: string, lens: SpeakItLens): {active: boolean; post: SpeakItPostView} | null {
  const raw = this.getPostRaw(postId);
  if (!raw || raw.hidden) return null;
  const existing = this.db
   .prepare('SELECT 1 FROM speakit_reactions WHERE post_id = ? AND person_id = ? AND lens = ?')
   .get(postId, personId, lens);
  let active = false;
  if (existing) {
   this.db.prepare('DELETE FROM speakit_reactions WHERE post_id = ? AND person_id = ? AND lens = ?').run(postId, personId, lens);
  } else {
   this.db
    .prepare('INSERT INTO speakit_reactions (post_id, person_id, lens, created_at) VALUES (?, ?, ?, ?)')
    .run(postId, personId, lens, Date.now());
   active = true;
  }
  return {active, post: this.getPost(postId, personId)!};
 }

 getInsight(postId: string, lens: SpeakItLens): SpeakItInsightView | null {
  const row = this.db
   .prepare('SELECT lens, text, source, created_at FROM speakit_ai_insights WHERE post_id = ? AND lens = ?')
   .get(postId, lens) as {lens: SpeakItLens; text: string; source: string; created_at: number} | undefined;
  if (!row) return null;
  return {
   lens: row.lens,
   text: row.text,
   source: row.source,
   createdAt: Number(row.created_at),
   cached: true,
  };
 }

 saveInsight(postId: string, lens: SpeakItLens, text: string, source: string): SpeakItInsightView {
  const now = Date.now();
  this.db
   .prepare(`
    INSERT INTO speakit_ai_insights (post_id, lens, text, source, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(post_id, lens) DO UPDATE SET text = excluded.text, source = excluded.source, created_at = excluded.created_at
   `)
   .run(postId, lens, text, source, now);
  return {lens, text, source, createdAt: now, cached: false};
 }

 setHidden(postId: string, hidden: boolean, reason?: string): SpeakItPostView | null {
  const raw = this.getPostRaw(postId);
  if (!raw) return null;
  this.db
   .prepare('UPDATE speakit_posts SET hidden = ?, hidden_reason = ? WHERE id = ?')
   .run(hidden ? 1 : 0, hidden ? (reason || 'Hidden by moderator').slice(0, 140) : null, postId);
  return this.getPost(postId);
 }

 setFlagged(postId: string, flagged: boolean): SpeakItPostView | null {
  const raw = this.getPostRaw(postId);
  if (!raw) return null;
  this.db.prepare('UPDATE speakit_posts SET flagged_for_president = ? WHERE id = ?').run(flagged ? 1 : 0, postId);
  return this.getPost(postId);
 }

 setChatMuted(sessionId: string, sceneId: string, muted: boolean): SpeakItRoomView {
  this.ensureRoom(sessionId, sceneId);
  const now = Date.now();
  this.db.prepare('UPDATE speakit_rooms SET chat_muted = ?, updated_at = ? WHERE session_id = ?').run(muted ? 1 : 0, now, sessionId);
  return this.ensureRoom(sessionId, sceneId);
 }

 setFrozen(sessionId: string, sceneId: string, frozen: boolean): SpeakItRoomView {
  this.ensureRoom(sessionId, sceneId);
  const now = Date.now();
  this.db.prepare('UPDATE speakit_rooms SET frozen = ?, updated_at = ? WHERE session_id = ?').run(frozen ? 1 : 0, now, sessionId);
  return this.ensureRoom(sessionId, sceneId);
 }

 listPosts(sessionId: string, opts?: {includeHidden?: boolean; viewerPersonId?: string | null; limit?: number}): SpeakItPostView[] {
  const includeHidden = Boolean(opts?.includeHidden);
  const limit = Math.max(1, Math.min(400, opts?.limit ?? 250));
  const rows = (
   includeHidden
    ? this.db.prepare('SELECT * FROM speakit_posts WHERE session_id = ? ORDER BY created_at DESC LIMIT ?').all(sessionId, limit)
    : this.db.prepare('SELECT * FROM speakit_posts WHERE session_id = ? AND hidden = 0 ORDER BY created_at DESC LIMIT ?').all(sessionId, limit)
  ) as any[];
  return this.hydratePosts(rows, opts?.viewerPersonId);
 }

 computeCompass(sessionId: string): SpeakItCompass {
  const counts: Record<SpeakItLens, number> = {tech: 0, social: 0, sustain: 0, opinion: 0};
  const postRows = this.db
   .prepare('SELECT effective_lens, COUNT(*) AS cnt FROM speakit_posts WHERE session_id = ? AND hidden = 0 GROUP BY effective_lens')
   .all(sessionId) as Array<{effective_lens: SpeakItLens; cnt: number}>;
  let totalPosts = 0;
  for (const r of postRows) {
   if (LENSES.includes(r.effective_lens)) {
    counts[r.effective_lens] += Number(r.cnt);
    totalPosts += Number(r.cnt);
   }
  }

  const reactRows = this.db
   .prepare(`
    SELECT r.lens, COUNT(*) AS cnt
    FROM speakit_reactions r
    JOIN speakit_posts p ON p.id = r.post_id
    WHERE p.session_id = ? AND p.hidden = 0
    GROUP BY r.lens
   `)
   .all(sessionId) as Array<{lens: SpeakItLens; cnt: number}>;
  let totalReactions = 0;
  const weighted: Record<SpeakItLens, number> = {...counts};
  for (const r of reactRows) {
   if (LENSES.includes(r.lens)) {
    weighted[r.lens] += Number(r.cnt);
    totalReactions += Number(r.cnt);
   }
  }

  const totalWeight = LENSES.reduce((acc, lens) => acc + weighted[lens], 0);
  const ratios: Record<SpeakItLens, number> = {tech: 0, social: 0, sustain: 0, opinion: 0};
  for (const lens of LENSES) {
   ratios[lens] = totalWeight > 0 ? Number((weighted[lens] / totalWeight).toFixed(3)) : 0;
  }

  const missingLenses = LENSES.filter(lens => weighted[lens] === 0 || (totalWeight >= 6 && ratios[lens] < 0.08));

  return {
   totalPosts,
   totalReactions,
   counts,
   ratios,
   missingLenses,
  };
 }

 clusterCounts(sessionId: string): Record<string, number> {
  const rows = this.db
   .prepare('SELECT stance_cluster, COUNT(*) AS cnt FROM speakit_posts WHERE session_id = ? AND hidden = 0 AND stance_cluster IS NOT NULL GROUP BY stance_cluster')
   .all(sessionId) as Array<{stance_cluster: string; cnt: number}>;
  const out: Record<string, number> = {};
  for (const row of rows) {
   out[row.stance_cluster] = Number(row.cnt);
  }
  return out;
 }

 snapshotForSynthesis(sessionId: string, limit = 60): SpeakItPostView[] {
  const rows = this.db
   .prepare(`
    SELECT * FROM speakit_posts
    WHERE session_id = ? AND hidden = 0
    ORDER BY flagged_for_president DESC, minority_flag DESC, created_at DESC
    LIMIT ?
   `)
   .all(sessionId, limit) as any[];
  return this.hydratePosts(rows, null);
 }

 private hydratePosts(rows: any[], viewerPersonId?: string | null): SpeakItPostView[] {
  if (!rows.length) return [];
  const ids = rows.map(r => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const reactionCounts = new Map<string, Record<SpeakItLens, number>>();
  const myReactions = new Map<string, SpeakItLens[]>();
  const rRows = this.db
   .prepare(`SELECT post_id, person_id, lens FROM speakit_reactions WHERE post_id IN (${placeholders})`)
   .all(...ids) as Array<{post_id: string; person_id: string; lens: SpeakItLens}>;

  for (const r of rRows) {
   if (!LENSES.includes(r.lens)) continue;
   let counts = reactionCounts.get(r.post_id);
   if (!counts) {
    counts = {tech: 0, social: 0, sustain: 0, opinion: 0};
    reactionCounts.set(r.post_id, counts);
   }
   counts[r.lens]++;
   if (viewerPersonId && r.person_id === viewerPersonId) {
    const mine = myReactions.get(r.post_id) || [];
    if (!mine.includes(r.lens)) mine.push(r.lens);
    myReactions.set(r.post_id, mine);
   }
  }

  const insightsMap = new Map<string, Partial<Record<SpeakItLens, SpeakItInsightView>>>();
  const iRows = this.db
   .prepare(`SELECT post_id, lens, text, source, created_at FROM speakit_ai_insights WHERE post_id IN (${placeholders})`)
   .all(...ids) as Array<{post_id: string; lens: SpeakItLens; text: string; source: string; created_at: number}>;

  for (const i of iRows) {
   if (!LENSES.includes(i.lens)) continue;
   const bag = insightsMap.get(i.post_id) || {};
   bag[i.lens] = {
    lens: i.lens,
    text: i.text,
    source: i.source,
    createdAt: Number(i.created_at),
    cached: true,
   };
   insightsMap.set(i.post_id, bag);
  }

  return rows.map(row => ({
   id: row.id,
   sessionId: row.session_id,
   sceneId: row.scene_id,
   parentId: row.parent_id || null,
   authorAlias: row.author_alias,
   text: row.text,
   declaredLens: row.declared_lens || null,
   suggestedLens: row.suggested_lens || null,
   effectiveLens: (LENSES.includes(row.effective_lens) ? row.effective_lens : 'opinion') as SpeakItLens,
   minorityFlag: Boolean(row.minority_flag),
   flaggedForPresident: Boolean(row.flagged_for_president),
   hidden: Boolean(row.hidden),
   hiddenReason: row.hidden_reason || null,
   createdAt: Number(row.created_at),
   reactions: reactionCounts.get(row.id) || {tech: 0, social: 0, sustain: 0, opinion: 0},
   myReactions: myReactions.get(row.id) || [],
   insights: insightsMap.get(row.id) || {},
  }));
 }

 close() {
  try {
   this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } catch {
   // Database may already be closing or read-only during shutdown.
  }
  this.db.close();
 }
}
