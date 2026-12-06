export type LeadStatus = 'new' | 'interested' | 'follow_up' | 'converted';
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
