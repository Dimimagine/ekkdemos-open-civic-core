import type {SpeakItLens} from '../deliberation-guard/decisions.js';

export type {SpeakItLens};

export interface LensDefinition {
 id: SpeakItLens;
 label: string;
 shortLabel: string;
 color: string;
 symbol: string;
 description: string;
}

export const SPEAKIT_LENSES: LensDefinition[] = [
 {
  id: 'tech',
  label: 'Technical & Evidence',
  shortLabel: 'Cyan · Technical',
  color: '#6ed3c0',
  symbol: '◈',
  description: 'Empirical evidence, legal framing, technical mechanisms, and feasibility',
 },
 {
  id: 'social',
  label: 'Social & Relational',
  shortLabel: 'Coral · Social',
  color: '#ff5a5f',
  symbol: '●',
  description: 'Human impact, equity, accessibility, and community cohesion',
 },
 {
  id: 'sustain',
  label: 'Institutional & Long-Term',
  shortLabel: 'Green · Institutional',
  color: '#4ade80',
  symbol: '▲',
  description: 'Long-term sustainability, legal precedent, and institutional resilience',
 },
 {
  id: 'opinion',
  label: 'Values & Personal Judgement',
  shortLabel: 'Ochre · Values',
  color: '#d2bd8e',
  symbol: '◆',
  description: 'Ethical priorities, lived experience, and principled hesitation',
 },
];

export interface SpeakItInsightView {
 lens: SpeakItLens;
 text: string;
 source: string;
 createdAt: number;
 cached?: boolean;
}

export interface SpeakItPostView {
 id: string;
 sessionId: string;
 sceneId: string;
 parentId: string | null;
 authorAlias: string;
 text: string;
 declaredLens: SpeakItLens | null;
 suggestedLens: SpeakItLens | null;
 effectiveLens: SpeakItLens;
 minorityFlag: boolean;
 flaggedForPresident: boolean;
 hidden: boolean;
 hiddenReason: string | null;
 createdAt: number;
 reactions: Record<SpeakItLens, number>;
 myReactions: SpeakItLens[];
 insights: Partial<Record<SpeakItLens, SpeakItInsightView>>;
}

export interface SpeakItCompass {
 totalPosts: number;
 totalReactions: number;
 counts: Record<SpeakItLens, number>;
 ratios: Record<SpeakItLens, number>;
 missingLenses: SpeakItLens[];
}

export interface SpeakItSynthesisPreview {
 previewId: string;
 sessionId: string;
 sceneId: string;
 text: string;
 source: 'live' | 'fallback';
 status: 'preview' | 'spoken' | 'cancelled';
 createdAt: number;
 autoSpeakAt: number;
 missingLenses: SpeakItLens[];
 postCount: number;
 minorityHighlights: number;
 flaggedCount: number;
}

export interface SpeakItRoomView {
 sessionId: string;
 sceneId: string;
 chatMuted: boolean;
 frozen: boolean;
 updatedAt: number;
}

export interface SpeakItStateResponse {
 enabled: boolean;
 aiInsightsEnabled: boolean;
 room: SpeakItRoomView;
 myAlias: string | null;
 compass: SpeakItCompass;
 clusterCounts: Record<string, number>;
 posts: SpeakItPostView[];
 synthesis: SpeakItSynthesisPreview | null;
}

export interface SpeakItModeratorState {
 enabled: boolean;
 room: SpeakItRoomView;
 compass: SpeakItCompass;
 posts: SpeakItPostView[];
 synthesis: SpeakItSynthesisPreview | null;
}
