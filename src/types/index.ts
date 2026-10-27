export type LeadStatus = 'new' | 'interested' | 'follow_up' | 'converted';

export type BusinessType = 'coaching' | 'salon' | 'retail' | 'general';

export interface Lead {
  id: string;
  contactName: string;
  phone: string;
  businessType: BusinessType;
  interest: string;
  source: string;
  status: LeadStatus;
  confidenceScore: number;
  timestamp: string;
  lastMessagePreview: string;
  estimatedValue?: string;
  assignedStaff?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'ai' | 'human';
  text: string;
  timestamp: string;
  deliveryStatus?: 'sent' | 'delivered' | 'read';
  confidenceScore?: number;
  sourceKBTitle?: string;
  isApprovalPending?: boolean;
}

export interface SampleScenario {
  id: string;
  businessType: BusinessType;
  badgeLabel: string;
  customerName: string;
  phone: string;
  avatarBg: string;
  enquiryText: string;
  initialLeadStatus: LeadStatus;
  aiReplyDraft: string;
  kbMatchTitle: string;
  kbCategory: string;
  confidenceScore: number;
  suggestedFollowup: string;
  estimatedValue: string;
}

export interface AnalyticsSummary {
  totalEnquiries: number;
  responseRatePercent: number;
  avgResponseTimeSeconds: number;
  activeLeadsCount: number;
  statusCounts: {
    new: number;
    interested: number;
    follow_up: number;
    converted: number;
  };
}

export interface AutomationRulePreview {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  active: boolean;
}

export interface PricingPlan {
  id: string;
  name: string;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  description: string;
  features: string[];
  isPopular?: boolean;
  ctaText: string;
  ctaStyle: 'primary' | 'secondary' | 'outline';
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}
