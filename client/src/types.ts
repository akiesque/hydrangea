export interface SourceCitation {
  source: string;
  page_content: string;
  metadata: Record<string, any>;
}

export interface QueryResponse {
  answer: string;
  sources: SourceCitation[];
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  sources?: SourceCitation[];
  timestamp: string;
}