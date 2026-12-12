// The shapes of docs/CONTRACT.md.

export type Bucket = "exists" | "doubt" | "new";
export type DecisionKind = "confirm" | "reject" | "new";
export type JudgeRecommendation = "match" | "geen_match" | "twijfel";
export type JudgeAdvice = { recommendation: JudgeRecommendation; bc_no: string | null; explanation: string };

export type CandidateDto = {
  bc_no: string;
  description: string;
  ean: string | null;
  score: number;
  reasons: string[];
  vetoes: string[];
};

export type OldArticle = { number: string; description: string; ean: string | null; unit: string | null };

export type Item = {
  old_key: string;
  old: OldArticle;
  bucket: Bucket;
  score: number;
  explanation: string;
  judge_advice?: JudgeAdvice;
  decision: DecisionKind | null;
  decision_bc_no?: string | null;
  candidates: CandidateDto[];
};

export type Metrics = {
  precision: number | null;
  recall: number | null;
  wrong_auto: number | null;
  review_share: number;
  seconds: number;
  tokens: number;
};
