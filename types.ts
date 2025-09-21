
export enum AppStep {
    Upload = 'upload',
    Analyzing = 'analyzing',
    Result = 'result',
}

export interface Language {
    code: string;
    name: string;
}

export interface Clause {
    title: string;
    explanation: string;
}

export interface NegotiationSuggestion {
    suggestion: string;
}

export interface RiskFactor {
    riskLevel: 'Low' | 'Medium' | 'High';
    description: string;
    suggestions?: NegotiationSuggestion[];
    isFetchingSuggestions?: boolean;
}

export type LinkSafetyStatus = 'Safe' | 'Suspicious' | 'Malicious';

export interface LinkSafetyResult {
    url: string;
    safety: LinkSafetyStatus;
    explanation: string;
}

export interface GroundingSource {
    uri: string;
    title: string;
}

export interface Deadline {
    title: string;
    date: string; // YYYY-MM-DD
    description: string;
}

export interface AnalysisResult {
    summary: string;
    clauses: Clause[];
    riskFactors: RiskFactor[];
    riskScore: number;
    linkSafetyAnalysis?: LinkSafetyResult[];
    groundingSources?: GroundingSource[];
    deadlines?: Deadline[];
}

export type Emotion = 'Frustrated' | 'Confused' | 'Curious' | 'Positive' | 'Neutral';

export interface ChatMessage {
    sender: 'user' | 'bot';
    text: string;
    emotion?: Emotion;
}