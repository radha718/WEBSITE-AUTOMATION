export type LeadStatus = 'new' | 'interested' | 'follow_up' | 'converted';
export type BusinessType = 'coaching' | 'salon' | 'retail' | 'general';
export type KbCategory =
  | 'business_info'
  | 'name_description'
  | 'products_services'
  | 'pricing_packages'
  | 'address_location'
  | 'contact_info'
  | 'working_hours'
  | 'faqs'
  | 'customer_support'
  | 'booking_appointments'
  | 'policies_terms'
  | 'additional_info'
  | 'faq'
  | 'services'
  | 'pricing_and_fees';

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
  description?: string;
  industry: string;
  supportEmail: string;
  supportEmailVerified?: boolean;
  supportPhone: string;
  address?: string;
  timezone: string;
  businessHours: string;
  currency: string;
}

export type OnboardingStatus = 'onboarding_pending' | 'meta_connected' | 'whatsapp_sharing_setup_completed' | 'disconnected';
export type ConnectionType = 'meta_cloud_api' | 'whatsapp_sharing_link';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: 'owner' | 'manager' | 'agent' | 'viewer';
  isEmailVerified?: boolean;
  emailVerifiedAt?: string | null;
  onboardingCompleted?: boolean;
  onboarding_completed?: boolean;
  onboardingStatus?: OnboardingStatus;
  onboarding_status?: OnboardingStatus;
  onboardingSkipped?: boolean;
  onboarding_skipped?: boolean;
}

export interface WhatsAppConnection {
  status: 'not_connected' | 'connected' | 'pending_verification' | 'whatsapp_sharing_setup_completed' | 'disconnected';
  provider: 'meta_cloud_api' | 'whatsapp_sharing_link';
  connectionType?: ConnectionType;
  connection_type?: ConnectionType;
  connectionStatus?: string;
  connection_status?: string;
  businessName?: string;
  business_name?: string;
  phoneNumber: string;
  phoneNumberId: string;
  wabaId: string;
  shareLink?: string;
  share_link?: string;
  customGreeting?: string;
  custom_greeting?: string;
  webhookVerified: boolean;
  isSandbox?: boolean;
  qualityRating?: string;
  messagingLimitTier?: string;
  verifiedName?: string;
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

export interface DataDeletionRecord {
  confirmationCode: string;
  userId?: string;
  identifier?: string;
  requestType: string;
  reason?: string;
  requestedAt: string;
  completedAt: string;
  status: 'pending' | 'completed' | 'rejected';
  source?: string;
  details?: string;
  retentionExceptions?: string;
}

// ==========================================
// WHATSAPP MARKETING & GROWTH MODULE TYPES
// ==========================================

export type CustomerCategory = 'all' | 'leads' | 'vip' | 'retail' | 'wholesale' | 'follow_up' | 'inactive';
export type ConsentStatus = 'opted_in' | 'opted_out' | 'pending';
export type CampaignType = 'promotional' | 'festival' | 'offer' | 'product_launch' | 'event' | 'followup';
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'completed' | 'failed';

export interface MarketingCustomer {
  id: string;
  name: string;
  phoneNumber: string;
  rawPhone: string;
  category: CustomerCategory;
  categoryLabel?: string;
  consentStatus: ConsentStatus;
  consentSource: string;
  consentTimestamp: string;
  notes?: string;
  tags?: string[];
  totalOrders?: number;
  lastInteraction?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  type: CampaignType;
  typeLabel?: string;
  templateId?: string | null;
  messageContent: string;
  mediaType?: 'none' | 'image' | 'brochure';
  mediaUrl?: string;
  targetCategory: CustomerCategory | string;
  targetCategoryLabel?: string;
  status: CampaignStatus;
  recipientCount: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  engagementRate?: number;
  sentAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MarketingTemplate {
  id: string;
  category: string;
  categoryLabel: string;
  title: string;
  subject?: string;
  description: string;
  content: string;
  hindiContent?: string;
  tags: string[];
  suggestedCta: string;
}

export interface MarketingOverviewStats {
  totalCustomers: number;
  optedInCount: number;
  optedOutCount: number;
  optInRate: number;
  categoriesCount: Record<string, number>;
  totalCampaigns: number;
  activeCampaignsCount: number;
  totalMessagesSent: number;
  totalDelivered: number;
  totalRead: number;
  totalFailed: number;
  deliveryRate: number;
  readRate: number;
  estimatedClickRate: number;
  templatesCount: number;
}


export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}
