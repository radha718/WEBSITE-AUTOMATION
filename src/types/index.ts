export type LeadStatus = 'new' | 'interested' | 'follow_up' | 'converted';
export type BusinessType = 'coaching' | 'salon' | 'retail' | 'general';
export type KbCategory = 'faq' | 'services' | 'pricing_and_fees';

export interface KnowledgeItem {
  id: string;
  category: KbCategory;
  categoryLabel: string;
  title: string;
  content: string;
  updatedAt: string;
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
  groundedIn?: string;
}

export interface Conversation {
  id: string;
  contactName: string;
  phoneNumber: string;
  rawPhone?: string;
  whatsappId?: string;
  status: LeadStatus;
  needsAttention: boolean;
  isHumanAssigned: boolean;
  assignedTo: string;
  lastMessagePreview: string;
  lastMessageTime: string;
  messages: ChatMessage[];
}

export interface BusinessProfile {
  id: string;
  name: string;
  industry: string;
  supportEmail: string;
  supportEmailVerified?: boolean;
  supportPhone: string;
  timezone: string;
  businessHours: string;
  currency: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'owner' | 'manager' | 'agent' | 'viewer';
  isEmailVerified?: boolean;
  emailVerifiedAt?: string | null;
}

export interface VerificationRecord {
  id: string;
  email: string;
  rawEmail?: string;
  purpose: string;
  status: 'pending' | 'verified' | 'expired' | 'max_attempts_exceeded' | 'superseded';
  attempts: number;
  maxAttempts: number;
  resendEmailId?: string;
  createdAt: string;
  verifiedAt?: string | null;
  expiresAt: string;
}

export interface VerificationStatus {
  email: string;
  isVerified: boolean;
  isUserVerified: boolean;
  isBusinessVerified: boolean;
  pendingCode: boolean;
  cooldownRemaining: number;
  expiresRemaining: number;
  verifiedAt?: string | null;
}

export interface WhatsAppConnection {
  status: 'not_connected' | 'connected' | 'pending_verification';
  provider: 'meta_cloud_api';
  phoneNumber: string;
  phoneNumberId: string;
  wabaId: string;
  webhookVerified: boolean;
  isSandbox?: boolean;
  lastConnectedAt: string | null;
  graphApiVersion: string;
}

export interface AutomationSettings {
  autoReplyEnabled: boolean;
  welcomeMessage: string;
  followupDelayHours: number;
  followupMessage: string;
  confidenceThreshold: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'Active' | 'Pending';
}

export interface GroundedAiResponse {
  replyText: string;
  matchedKbTitle: string | null;
  category: string;
  confidence: number;
}

// Legacy interfaces to maintain backward compatibility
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
