import './speakit.css';
import React, {useEffect, useMemo, useState} from 'react';
import {
 EditIcon,
 LayoutIcon,
 LensIcon,
 ReplyIcon,
 SendIcon,
 SparkIcon,
} from './LensIcon.js';
import {
 SPEAKIT_LENSES,
 type SpeakItCompass,
 type SpeakItLens,
 type SpeakItPostView,
 type SpeakItRoomView,
 type SpeakItStateResponse,
 type SpeakItSynthesisPreview,
} from '../types.js';

export interface SpeakItForumProps {
 sessionId: string;
 topicId: string;
 paused?: boolean;
 online?: boolean;
 apiBasePath?: string;
}

const emptyCompass: SpeakItCompass = {
 totalPosts: 0,
 totalReactions: 0,
 counts: {tech: 0, social: 0, sustain: 0, opinion: 0},
 ratios: {tech: 0, social: 0, sustain: 0, opinion: 0},
 missingLenses: ['tech', 'social', 'sustain', 'opinion'],
};

const COMPASS_PLAIN_HINTS: Record<SpeakItLens, string> = {
 tech: 'Evidence & mechanics',
 social: 'Human impact & access',
 sustain: 'Precedent & durability',
 opinion: 'Values & hesitation',
};

function lensMeta(id: SpeakItLens) {
 return SPEAKIT_LENSES.find(l => l.id === id) || SPEAKIT_LENSES[3];
}

function initialsOf(alias: string) {
 const clean = alias.trim();
 if (!clean) return 'P';
 const parts = clean.split(/[\s_#-]+/).filter(Boolean);
 if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
 return clean.slice(0, 2).toUpperCase();
}

function lensDescription(lens: SpeakItLens | 'auto') {
 if (lens === 'auto') return 'Automatic lens suggestion on post (or pick an explicit lens above).';
 return lensMeta(lens).description;
}

/**
 * Standalone React UI for SpeakIt ("The Four-Lens Agora").
 * Replaces single-axis "like" dynamics with multi-perspective epistemic tagging.
 */
export function SpeakItForum({
 sessionId,
 topicId,
 paused = false,
 online = true,
 apiBasePath = '/api/speakit',
}: SpeakItForumProps) {
 const [room, setRoom] = useState<SpeakItRoomView>({
  sessionId,
  sceneId: topicId,
  chatMuted: false,
  frozen: false,
  updatedAt: Date.now(),
 });
 const [alias, setAlias] = useState('Participant');
 const [aliasDraft, setAliasDraft] = useState('');
 const [aliasOpen, setAliasOpen] = useState(false);
 const [posts, setPosts] = useState<SpeakItPostView[]>([]);
 const [compass, setCompass] = useState<SpeakItCompass>(emptyCompass);
 const [aiInsightsOn, setAiInsightsOn] = useState(true);
 const [synthesis, setSynthesis] = useState<SpeakItSynthesisPreview | null>(null);

 const [declaredLens, setDeclaredLens] = useState<SpeakItLens | 'auto'>('auto');
 const [text, setText] = useState('');
 const [filterLens, setFilterLens] = useState<SpeakItLens | 'all'>('all');
 const [layout, setLayout] = useState<'stream' | 'zones'>('stream');

 const [replyTo, setReplyTo] = useState<string | null>(null);
 const [replyText, setReplyText] = useState('');
 const [replyLens, setReplyLens] = useState<SpeakItLens | 'auto'>('auto');
 const [openInsightsFor, setOpenInsightsFor] = useState<Record<string, boolean>>({});

 const [busy, setBusy] = useState(false);
 const [insightBusyKey, setInsightBusyKey] = useState('');
 const [notice, setNotice] = useState('');
 const [error, setError] = useState('');

 async function fetchForum() {
  try {
   const res = await fetch(`${apiBasePath}/state`, {cache: 'no-store'});
   if (!res.ok) return;
   const data = (await res.json()) as SpeakItStateResponse;
   setRoom(data.room);
   setAlias(data.myAlias || 'Participant');
   setAliasDraft(prev => prev || data.myAlias || '');
   setPosts(data.posts);
   setCompass(data.compass);
   setAiInsightsOn(data.aiInsightsEnabled);
   setSynthesis(data.synthesis);
  } catch {
   // Network offline; keep local state.
  }
 }

 useEffect(() => {
  void fetchForum();
 }, [sessionId, topicId]);

 async function saveAlias(e: React.FormEvent) {
  e.preventDefault();
  if (!aliasDraft.trim()) return;
  setBusy(true);
  setError('');
  setNotice('');
  try {
   const res = await fetch(`${apiBasePath}/alias`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({alias: aliasDraft}),
   });
   const data = await res.json();
   if (!res.ok) throw new Error(data.error || 'Could not save alias.');
   setAlias(data.alias);
   setAliasOpen(false);
   setNotice(`Display pseudonym updated to "${data.alias}".`);
  } catch (err) {
   setError((err as Error).message);
  } finally {
   setBusy(false);
  }
 }

 async function submitPost(e: React.FormEvent, parentId: string | null = null) {
  e.preventDefault();
  const bodyText = (parentId ? replyText : text).trim();
  const lens = parentId ? replyLens : declaredLens;
  if (bodyText.length < 3) return;
  setBusy(true);
  setError('');
  setNotice('');
  try {
   const res = await fetch(`${apiBasePath}/posts`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({text: bodyText, lens, parentId}),
   });
   const data = await res.json();
   if (!res.ok) throw new Error(data.error || 'Could not publish post.');
   setPosts(prev => (prev.some(p => p.id === data.post.id) ? prev : [data.post, ...prev]));
   setCompass(data.compass);
   if (parentId) {
    setReplyText('');
    setReplyTo(null);
   } else {
    setText('');
   }
  } catch (err) {
   setError((err as Error).message);
  } finally {
   setBusy(false);
  }
 }

 async function react(postId: string, lens: SpeakItLens) {
  setError('');
  try {
   const res = await fetch(`${apiBasePath}/posts/${encodeURIComponent(postId)}/react`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({lens}),
   });
   const data = await res.json();
   if (!res.ok) throw new Error(data.error || 'Could not record lens tag.');
   setPosts(prev =>
    prev.map(p => {
     if (p.id !== postId) return p;
     const currentMine = Array.isArray(p.myReactions) ? p.myReactions : [];
     const nextMine = Array.isArray(data.myReactions)
      ? data.myReactions
      : data.active
        ? Array.from(new Set([...currentMine, lens]))
        : currentMine.filter(l => l !== lens);
     return {...p, reactions: data.reactions || p.reactions, myReactions: nextMine};
    })
   );
   setCompass(data.compass);
  } catch (err) {
   setError((err as Error).message);
  }
 }

 async function requestInsight(postId: string, lens: SpeakItLens) {
  const key = `${postId}:${lens}`;
  setInsightBusyKey(key);
  setError('');
  try {
   const res = await fetch(`${apiBasePath}/posts/${encodeURIComponent(postId)}/insight`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({lens}),
   });
   const data = await res.json();
   if (!res.ok) throw new Error(data.error || 'Lens insight unavailable.');
   setPosts(prev => prev.map(p => (p.id === postId ? {...p, insights: {...p.insights, [lens]: data.insight}} : p)));
  } catch (err) {
   setError((err as Error).message);
  } finally {
   setInsightBusyKey('');
  }
 }

 const {topPosts, repliesByParent, lensThreadCounts} = useMemo(() => {
  const replies = new Map<string, SpeakItPostView[]>();
  const tops: SpeakItPostView[] = [];
  for (const p of posts) {
   if (p.parentId) {
    const arr = replies.get(p.parentId) || [];
    arr.push(p);
    replies.set(p.parentId, arr);
   } else {
    tops.push(p);
   }
  }
  for (const list of replies.values()) {
   list.sort((a, b) => a.createdAt - b.createdAt);
  }
  const counts: Record<SpeakItLens, number> = {tech: 0, social: 0, sustain: 0, opinion: 0};
  const visible: SpeakItPostView[] = [];
  for (const p of tops) {
   const children = replies.get(p.id) || [];
   const lensesInThread = new Set<SpeakItLens>([p.effectiveLens]);
   for (const child of children) lensesInThread.add(child.effectiveLens);
   for (const l of lensesInThread) counts[l]++;
   if (filterLens === 'all' || lensesInThread.has(filterLens)) visible.push(p);
  }
  return {topPosts: visible, repliesByParent: replies, lensThreadCounts: counts};
 }, [posts, filterLens]);

 const locked = room.chatMuted || room.frozen || paused || !online;

 function renderLensChoices(value: SpeakItLens | 'auto', onChange: (next: SpeakItLens | 'auto') => void) {
  return (
   <div className="speakit-lens-picker" role="group" aria-label="Select thematic lens">
    <button
     type="button"
     className="speakit-lens-choice"
     aria-pressed={value === 'auto'}
     style={{'--lens-color': '#d2bd8e'} as React.CSSProperties}
     onClick={() => onChange('auto')}
    >
     <LensIcon lens="auto" size={14} />
     <span>Auto</span>
    </button>
    {SPEAKIT_LENSES.map(def => (
     <button
      key={def.id}
      type="button"
      className="speakit-lens-choice"
      aria-pressed={value === def.id}
      style={{'--lens-color': def.color} as React.CSSProperties}
      title={def.description}
      onClick={() => onChange(def.id)}
     >
      <span style={{color: def.color, display: 'inline-flex'}}>
       <LensIcon lens={def.id} size={14} />
      </span>
      <span>{def.shortLabel.split(' · ')[1]}</span>
     </button>
    ))}
   </div>
  );
 }

 function renderPostCard(post: SpeakItPostView, isReply = false) {
  const meta = lensMeta(post.effectiveLens);
  const children = repliesByParent.get(post.id) || [];
  const insightEntries = Object.values(post.insights || {});
  const insightsDrawerOpen = Boolean(openInsightsFor[post.id]);

  return (
   <article
    key={post.id}
    className="speakit-post-card"
    style={{'--lens-color': meta.color} as React.CSSProperties}
   >
    <div className="speakit-post-head">
     <div className="speakit-author-wrap">
      <span className="speakit-avatar" style={{'--lens-color': meta.color} as React.CSSProperties}>
       {initialsOf(post.authorAlias)}
      </span>
      <div className="speakit-author-meta">
       <span className="speakit-post-author">{post.authorAlias}</span>
       <span className="speakit-post-time">
        {new Date(post.createdAt).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'})}
       </span>
      </div>
     </div>
     <div className="speakit-badges">
      <span className="speakit-lens-pill" style={{'--lens-color': meta.color} as React.CSSProperties}>
       <LensIcon lens={post.effectiveLens} size={13} />
       <span>{meta.shortLabel.split(' · ')[1]}</span>
      </span>
      {post.minorityFlag && <span className="speakit-badge-minority">Minority Objection</span>}
      {post.flaggedForPresident && <span className="speakit-badge-flagged">Flagged for Chair</span>}
     </div>
    </div>

    <p className="speakit-post-text">{post.text}</p>

    <div className="speakit-card-actions">
     <div className="speakit-reactions" aria-label="Tag dimension from assembly floor">
      {SPEAKIT_LENSES.map(def => {
       const active = (post.myReactions || []).includes(def.id);
       return (
        <button
         key={def.id}
         type="button"
         className="speakit-react-btn"
         style={{'--lens-color': def.color} as React.CSSProperties}
         aria-pressed={active}
         disabled={locked}
         title={`Tag intervention: ${def.description}`}
         onClick={() => void react(post.id, def.id)}
        >
         <span style={{color: def.color, display: 'inline-flex'}}>
          <LensIcon lens={def.id} size={13} />
         </span>
         <span>{def.shortLabel.split(' · ')[1]}</span>
         <strong>{post.reactions?.[def.id] || 0}</strong>
        </button>
       );
      })}
     </div>

     <div className="speakit-utility-row">
      {!isReply && (
       <button
        type="button"
        className="speakit-action-link"
        aria-expanded={replyTo === post.id}
        disabled={locked}
        onClick={() => setReplyTo(prev => (prev === post.id ? null : post.id))}
       >
        <ReplyIcon size={14} />
        <span>Reply ({children.length})</span>
       </button>
      )}
      {aiInsightsOn && (
       <button
        type="button"
        className="speakit-action-link"
        aria-expanded={insightsDrawerOpen}
        disabled={!online}
        onClick={() => setOpenInsightsFor(prev => ({...prev, [post.id]: !prev[post.id]}))}
       >
        <SparkIcon size={14} />
        <span>AI Lens ({insightEntries.length})</span>
       </button>
      )}
     </div>
    </div>

    {aiInsightsOn && insightsDrawerOpen && (
     <div className="speakit-insight-actions">
      <small style={{color: 'var(--sp-muted)'}}>Inspect via lens:</small>
      {SPEAKIT_LENSES.map(def => (
       <button
        key={def.id}
        type="button"
        className="speakit-react-btn"
        disabled={!online || insightBusyKey === `${post.id}:${def.id}`}
        style={{'--lens-color': def.color} as React.CSSProperties}
        onClick={() => void requestInsight(post.id, def.id)}
       >
        <span style={{color: def.color, display: 'inline-flex'}}>
         <LensIcon lens={def.id} size={13} />
        </span>
        <span>{insightBusyKey === `${post.id}:${def.id}` ? 'Synthesising…' : def.shortLabel.split(' · ')[1]}</span>
       </button>
      ))}
     </div>
    )}

    {insightEntries.length > 0 && (
     <div style={{display: 'flex', flexDirection: 'column', gap: '0.4rem'}}>
      {insightEntries.map(ins => {
       if (!ins) return null;
       const lm = lensMeta(ins.lens);
       return (
        <div key={ins.lens} className="speakit-insight-box">
         <strong style={{color: lm.color, display: 'inline-flex', alignItems: 'center', gap: '0.3rem'}}>
          <LensIcon lens={ins.lens} size={13} /> {lm.label}:
         </strong>{' '}
         {ins.text}
        </div>
       );
      })}
     </div>
    )}

    {replyTo === post.id && (
     <form className="speakit-composer" onSubmit={e => void submitPost(e, post.id)}>
      <textarea
       aria-label="Reply to intervention"
       maxLength={500}
       placeholder={`Reply to ${post.authorAlias}…`}
       value={replyText}
       onChange={e => setReplyText(e.target.value)}
       disabled={busy || locked}
      />
      {renderLensChoices(replyLens, setReplyLens)}
      <div className="speakit-composer-footer">
       <p className="speakit-lens-hint">{lensDescription(replyLens)}</p>
       <button type="submit" className="speakit-btn primary" disabled={busy || locked || replyText.trim().length < 3}>
        <SendIcon size={14} />
        <span>Send Reply</span>
       </button>
      </div>
     </form>
    )}

    {children.length > 0 && (
     <div className="speakit-replies">{children.map(child => renderPostCard(child, true))}</div>
    )}
   </article>
  );
 }

 return (
  <section className="speakit-forum" aria-label="The Four-Lens Agora">
   <div className="speakit-header">
    <div className="speakit-header-title">
     <span className="speakit-eyebrow">EKKDEMOS · CIVIC DIALOGUE</span>
     <h2>The Four-Lens Agora</h2>
     <p className="speakit-subtitle">
      Public deliberation floor. Tag which epistemic dimension each contribution illuminates.
     </p>
    </div>
    <button
     type="button"
     className="speakit-alias-chip"
     aria-expanded={aliasOpen}
     onClick={() => setAliasOpen(v => !v)}
    >
     <EditIcon size={13} />
     <span>
      As: <strong>{alias}</strong>
     </span>
    </button>
   </div>

   {aliasOpen && (
    <form className="speakit-alias-bar" onSubmit={e => void saveAlias(e)}>
     <label htmlFor="speakit-alias-input" style={{fontSize: '0.82rem', color: 'var(--sp-muted)'}}>
      Pseudonym:
     </label>
     <input
      id="speakit-alias-input"
      maxLength={32}
      value={aliasDraft}
      placeholder={alias}
      onChange={e => setAliasDraft(e.target.value)}
      disabled={busy || !online}
     />
     <button type="submit" className="speakit-btn" disabled={busy || !online || aliasDraft.trim().length < 2}>
      Save
     </button>
    </form>
   )}

   <div className="speakit-compass" aria-label="Agora Compass">
    <div className="speakit-compass-head">
     <strong>Agora Compass</strong>
     <span>
      {compass.totalPosts} interventions · {compass.totalReactions} lens tags
     </span>
    </div>
    <div className="speakit-compass-bar" role="img" aria-label="Distribution of four lenses">
     {SPEAKIT_LENSES.map(def => {
      const pct = Math.round((compass.ratios[def.id] || 0) * 100);
      return (
       <span
        key={def.id}
        className="speakit-compass-segment"
        style={{width: `${pct > 0 ? pct : 2}%`, background: def.color}}
        title={`${def.label}: ${pct}%`}
       />
      );
     })}
    </div>
    <div className="speakit-compass-legend">
     {SPEAKIT_LENSES.map(def => (
      <button
       key={def.id}
       type="button"
       className="speakit-legend-chip"
       aria-pressed={filterLens === def.id}
       style={{'--lens-color': def.color} as React.CSSProperties}
       onClick={() => setFilterLens(prev => (prev === def.id ? 'all' : def.id))}
      >
       <span className="speakit-legend-label">
        <span style={{color: def.color, display: 'inline-flex'}}>
         <LensIcon lens={def.id} size={15} />
        </span>
        <span>
         <strong>{def.shortLabel.split(' · ')[1]}</strong>
         <span className="speakit-legend-sub">{COMPASS_PLAIN_HINTS[def.id]}</span>
        </span>
       </span>
       <strong>{compass.counts[def.id] || 0}</strong>
      </button>
     ))}
    </div>
   </div>

   {notice && (
    <p className="speakit-notice" role="status">
     {notice}
    </p>
   )}
   {room.chatMuted && (
    <p className="speakit-notice" role="status">
     Posting is temporarily paused by the moderator.
    </p>
   )}
   {room.frozen && (
    <p className="speakit-notice" role="status">
     The Agora is paused while the chair prepares floor synthesis.
    </p>
   )}
   {synthesis && synthesis.status !== 'cancelled' && (
    <div className="speakit-insight-box" role="status">
     <strong>Agora Synthesis:</strong> {synthesis.text}
    </div>
   )}
   {error && (
    <p className="speakit-error" role="alert">
     {error}
    </p>
   )}

   <form className="speakit-composer" onSubmit={e => void submitPost(e, null)}>
    <textarea
     aria-label="Public intervention in the Agora"
     maxLength={500}
     placeholder="Submit a public argument, question, or minority objection to the assembly…"
     value={text}
     onChange={e => setText(e.target.value)}
     disabled={busy || locked}
    />
    {renderLensChoices(declaredLens, setDeclaredLens)}
    <div className="speakit-composer-footer">
     <p className="speakit-lens-hint">{lensDescription(declaredLens)}</p>
     <button type="submit" className="speakit-btn primary" disabled={busy || locked || text.trim().length < 3}>
      <SendIcon size={14} />
      <span>Publish</span>
     </button>
    </div>
   </form>

   <div className="speakit-filters">
    <div className="speakit-filter-group">
     <button
      type="button"
      className="speakit-filter-btn"
      aria-pressed={filterLens === 'all'}
      onClick={() => setFilterLens('all')}
     >
      All ({posts.filter(p => !p.parentId).length})
     </button>
     {SPEAKIT_LENSES.map(def => (
      <button
       key={def.id}
       type="button"
       className="speakit-filter-btn"
       style={{'--lens-color': def.color} as React.CSSProperties}
       aria-pressed={filterLens === def.id}
       onClick={() => setFilterLens(def.id)}
      >
       <span style={{color: def.color, display: 'inline-flex'}}>
        <LensIcon lens={def.id} size={13} />
       </span>
       <span>
        {def.shortLabel.split(' · ')[1]} ({lensThreadCounts[def.id] || 0})
       </span>
      </button>
     ))}
    </div>
    <button
     type="button"
     className="speakit-filter-btn"
     aria-pressed={layout === 'zones'}
     onClick={() => setLayout(l => (l === 'stream' ? 'zones' : 'stream'))}
    >
     <LayoutIcon mode={layout === 'stream' ? 'zones' : 'stream'} size={14} />
     <span>{layout === 'stream' ? 'Zone Grid' : 'Thread Stream'}</span>
    </button>
   </div>

   <div className="speakit-posts" data-layout={layout}>
    {topPosts.length === 0 ? (
     <p style={{color: 'var(--sp-muted)', margin: '0.4rem 0'}}>No interventions match this filter yet.</p>
    ) : (
     topPosts.map(post => renderPostCard(post, false))
    )}
   </div>
  </section>
 );
}
