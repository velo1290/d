
export interface FeatureScore {
  score: number;
  valueRange?: string; // e.g. "5.5-6.0"
  comment: string;
}

export interface Recommendation {
  category: string; // broadened from specific union to string to allow dynamic categories
  title: string;
  description: string;
  howToImprove: string; 
}

export interface Flaw {
  feature: string;
  issue: string;
  improvement: string;
}

export interface AnalysisResult {
  overallScore: number;
  confidenceScore: number;
  faceShape?: string; // e.g. "Oval", "Square"
  reliabilityNote: string;
  summary: string;
  attributes: {
    jawline: FeatureScore;
    cheekbones: FeatureScore;
    skinQuality: FeatureScore;
    symmetry: FeatureScore;
    potential: FeatureScore;
    masculinity: FeatureScore;
  };
  recommendations: Recommendation[];
  flaws?: Flaw[];
}

export interface StructuralInsights {
  intro: string;
  observations: {
    feature: string;
    analysis: string;
    technicalDetail: string;
  }[];
  closing: string;
}

export interface ChartDataPoint {
  subject: string;
  A: number;
  fullMark: number;
}

export interface HistoryItem {
  id: string;
  timestamp: string;
  result: AnalysisResult;
  userData: { age: string; gender: string };
  frontImagePreview?: string;
}
