/**
 * FlowPilot AI - Internationalization (i18n) Module
 * Supports English (en) and Hindi (hi) with persistent language toggle.
 */

export type Language = 'en' | 'hi';

export const translations = {
  en: {
    // Navigation
    nav_how_it_works: "How It Works",
    nav_features: "Features",
    nav_signin: "Sign In",
    nav_dashboard: "Dashboard",
    nav_connect_wa: "Connect WhatsApp",
    nav_lang_toggle: "Language",

    // Hero Section
    hero_title: "Automate Your WhatsApp. Grow Your Business.",
    hero_desc: "Reply to customer enquiries automatically, manage leads, and follow up without doing everything manually.",
    hero_cta_primary: "Connect WhatsApp",
    hero_cta_secondary: "See How It Works",
    preview_lead_captured: "Lead Captured",
    preview_inbound_title: "WhatsApp Inbound Enquiry",
    preview_cust_q: "Hi! What are your consultation fees and are you open on Saturdays?",
    preview_instant_reply: "FlowPilot AI • Instant Reply",
    preview_ai_reply: "Hello Sarah! Our initial consultation is $75 (45 minutes). Yes, we're open Saturdays from 10:00 AM to 4:00 PM EST. Would you like me to book a consultation slot for you this Saturday?",
    preview_delivered_auto: "Delivered automatically",
    preview_status_lead: "Status: Interested Lead",
    preview_grounded: "Grounded in your business FAQs",

    // How It Works
    hiw_title: "How It Works",
    hiw_subtitle: "Set up in minutes without any technical expertise.",
    hiw_step1_title: "Connect WhatsApp",
    hiw_step1_desc: "Connect your business account securely through the official Meta WhatsApp Business Platform.",
    hiw_step2_title: "Set Up Your AI",
    hiw_step2_desc: "Add your FAQs, services, pricing, and business information in simple plain English.",
    hiw_step3_title: "Automate Enquiries",
    hiw_step3_desc: "Let AI answer common questions instantly and help qualify leads 24 hours a day.",

    // Features
    feat_title: "Essential Features",
    feat_subtitle: "Everything your business needs to manage customer conversations effortlessly.",
    feat1_title: "AI-Powered WhatsApp Replies",
    feat1_desc: "Instant, accurate answers to common customer questions based solely on your verified business knowledge.",
    feat2_title: "Automatic Lead Capture",
    feat2_desc: "Automatically identifies interested prospects and records their contact details as soon as they message.",
    feat3_title: "Follow-Up Reminders",
    feat3_desc: "Track pending enquiries and trigger timely follow-up messages so prospective customers never slip away.",
    feat4_title: "Human Handover When Needed",
    feat4_desc: "Pause AI automation and step in with one click whenever an enquiry requires a personal human touch.",

    // CTA & Footer
    cta_title: "Ready to simplify your customer communication?",
    cta_desc: "Start answering enquiries automatically and convert more WhatsApp conversations into paying customers.",
    cta_btn: "Get Started",
    footer_rights: "© 2026. All rights reserved.",
    footer_privacy: "Privacy Policy",
    footer_terms: "Terms",
    footer_contact: "Contact",

    // Dashboard Header & Nav
    dash_overview: "Overview",
    dash_inbox: "Inbox",
    dash_kb: "Knowledge Base",
    dash_automation: "Automation",
    dash_settings: "Settings",
    dash_view_website: "View Website",
    dash_signout: "Sign Out",
    dash_wa_not_connected: "Not Connected",
    dash_wa_connected: "WhatsApp Live",
    dash_wa_sandbox: "Sandbox Connected",
    dash_email_verify: "Verify Email",
    dash_email_verified: "Email Verified",

    // Overview Tab
    ov_wa_title: "WhatsApp Business Connection",
    ov_enquiries_today: "New Enquiries Today",
    ov_enquiries_sub: "+3 from yesterday",
    ov_leads_attention: "Leads Requiring Attention",
    ov_leads_sub: "Awaiting review or reply",
    ov_auto_status: "AI Automation Status",
    ov_active_responding: "Active & Responding",
    ov_auto_paused: "Automation Paused",
    ov_recent_conversations: "Recent Customer Enquiries",
    ov_view_all_inbox: "View All in Inbox",

    // Inbox Tab
    inbox_title: "Customer Conversations",
    inbox_filter_all: "All",
    inbox_filter_attention: "Needs Attention",
    inbox_filter_human: "Human Assigned",
    inbox_search_placeholder: "Search conversations...",
    inbox_assign_human: "Assign to Human",
    inbox_return_ai: "Return to AI",
    inbox_send_reply: "Send Reply",
    inbox_reply_placeholder: "Type a WhatsApp reply...",
    inbox_simulate_btn: "Simulate Customer Enquiry",

    // Knowledge Base Tab
    kb_title: "Business Knowledge Base",
    kb_desc: "Add your FAQs and service info. FlowPilot AI only answers questions grounded in this data.",
    kb_add_btn: "Add Information",
    kb_tab_all: "All Items",
    kb_tab_faq: "FAQs",
    kb_tab_services: "Products & Services",
    kb_tab_pricing: "Pricing & Hours",
    kb_search_placeholder: "Search knowledge base...",

    // Automation Tab
    auto_title: "AI Automation Rules",
    auto_desc: "Control how FlowPilot AI interacts with WhatsApp customers.",
    auto_enable_toggle: "Enable Automatic AI Replies",
    auto_welcome_title: "First-Time Welcome Message",
    auto_followup_title: "Follow-Up Reminder",
    auto_save_btn: "Save Automation Settings",
    auto_preview_title: "Live AI Response Preview",
    auto_preview_desc: "Test how your AI assistant responds to customer questions using your Knowledge Base.",
    auto_test_btn: "Generate Grounded Answer",

    // Settings Tab
    settings_title: "Settings & Configuration",
    settings_profile_title: "Business Profile",
    settings_team_title: "Team Members",
    settings_verif_title: "Email Verification System",
    settings_verif_sub: "Powered by Resend",
    settings_verif_desc: "Secure transactional 6-digit OTP verification with brute-force protection and rate-limiting cooldown.",
    settings_refresh_logs: "Refresh Logs",
    settings_account_email: "Account Email",
    settings_biz_email: "Business Support Email",
    settings_verify_account_btn: "Verify Account Email",
    settings_verify_biz_btn: "Verify Business Email",
    settings_reverify_account_btn: "Re-verify Account Email",
    settings_reverify_biz_btn: "Re-verify Business Email",
    settings_tester_title: "Interactive Verification Tester",
    settings_tester_desc: "Test the complete Resend delivery pipeline. Send a live verification code to delivered@resend.dev or any address, then validate the code below.",
    settings_send_test_btn: "Send Verification Email via Resend",
    settings_validate_code_label: "Enter 6-Digit Code to Validate",
    settings_check_code_btn: "Check Code",
    settings_audit_title: "Recent Verification Audit Log",
    settings_account_title: "Account Settings",
    settings_signout_btn: "Sign Out of FlowPilot AI",

    // Modals
    auth_signin_title: "Sign In to FlowPilot AI",
    auth_signup_title: "Create FlowPilot AI Account",
    auth_signin_sub: "Manage your WhatsApp automations and customer inbox",
    auth_name_label: "Full Name",
    auth_email_label: "Email Address",
    auth_password_label: "Password",
    auth_signin_btn: "Sign In",
    auth_signup_btn: "Create Account",
    auth_no_account: "Don't have an account?",
    auth_has_account: "Already have an account?",
    auth_check_inbox: "Check Your Inbox",
    auth_code_sent_to: "We sent a 6-digit verification code to",
    auth_enter_code: "Enter 6-Digit Code",
    auth_verify_btn: "Verify Code & Continue",
    auth_resend_btn: "Resend Code",
    auth_change_email: "Change email",
    auth_attempts_left: "attempts left",
    auth_expires_in: "Expires in:"
  },

  hi: {
    // Navigation
    nav_how_it_works: "यह कैसे काम करता है",
    nav_features: "विशेषताएं",
    nav_signin: "साइन इन",
    nav_dashboard: "डैशबोर्ड",
    nav_connect_wa: "व्हाट्सएप जोड़ें",
    nav_lang_toggle: "भाषा",

    // Hero Section
    hero_title: "व्हाट्सएप को ऑटोमेट करें। अपना व्यवसाय बढ़ाएं।",
    hero_desc: "ग्राहकों की पूछताछ का तुरंत स्वचालित उत्तर दें, लीड्स प्रबंधित करें और सब कुछ मैन्युअल किए बिना बिक्री बढ़ाएं।",
    hero_cta_primary: "व्हाट्सएप कनेक्ट करें",
    hero_cta_secondary: "देखें यह कैसे काम करता है",
    preview_lead_captured: "लीड प्राप्त हुई",
    preview_inbound_title: "व्हाट्सएप ग्राहक संदेश",
    preview_cust_q: "नमस्ते! आपकी परामर्श फीस क्या है और क्या आप शनिवार को खुले हैं?",
    preview_instant_reply: "फ़्लोपायलट एआई • त्वरित उत्तर",
    preview_ai_reply: "नमस्ते सारा! हमारा प्रारंभिक परामर्श $75 (45 मिनट) है। जी हाँ, हम शनिवार को सुबह 10:00 बजे से शाम 4:00 बजे तक खुले रहते हैं। क्या आप इस शनिवार के लिए एक स्लॉट बुक करना चाहेंगी?",
    preview_delivered_auto: "स्वचालित रूप से भेजा गया",
    preview_status_lead: "स्थिति: इच्छुक ग्राहक (लीड)",
    preview_grounded: "आपके व्यावसायिक अक्सर पूछे जाने वाले प्रश्नों पर आधारित",

    // How It Works
    hiw_title: "यह कैसे काम करता है",
    hiw_subtitle: "बिना किसी तकनीकी ज्ञान के कुछ ही मिनटों में सेटअप करें।",
    hiw_step1_title: "1. व्हाट्सएप कनेक्ट करें",
    hiw_step1_desc: "आधिकारिक मेटा व्हाट्सएप बिजनेस प्लेटफॉर्म के माध्यम से अपने बिजनेस नंबर को सुरक्षित रूप से जोड़ें।",
    hiw_step2_title: "2. अपना एआई सेट करें",
    hiw_step2_desc: "अपने सामान्य प्रश्न (FAQs), सेवाएं, शुल्क और व्यावसायिक जानकारी सरल भाषा में जोड़ें।",
    hiw_step3_title: "3. पूछताछ स्वचालित करें",
    hiw_step3_desc: "एआई को 24 घंटे सामान्य प्रश्नों के तुरंत उत्तर देने और ग्राहकों को योग्य बनाने दें।",

    // Features
    feat_title: "मुख्य विशेषताएं",
    feat_subtitle: "ग्राहक बातचीत को सहजता से प्रबंधित करने के लिए आपके व्यवसाय की हर आवश्यकता।",
    feat1_title: "एआई-संचालित व्हाट्सएप उत्तर",
    feat1_desc: "आपके सत्यापित व्यावसायिक ज्ञान के आधार पर ग्राहकों के सामान्य प्रश्नों के सटीक व तत्काल उत्तर।",
    feat2_title: "स्वचालित लीड कैप्चर",
    feat2_desc: "ग्राहकों के संदेश भेजते ही इच्छुक संभावनाओं की पहचान करता है और संपर्क विवरण सहेजता है।",
    feat3_title: "फॉलो-अप रिमाइंडर",
    feat3_desc: "लंबित पूछताछ को ट्रैक करें और समय पर फॉलो-अप संदेश भेजें ताकि कोई भी ग्राहक छूट न जाए।",
    feat4_title: "मानव एजेंट हस्तांतरण",
    feat4_desc: "जब भी किसी ग्राहक को व्यक्तिगत सहायता की आवश्यकता हो, तो एक क्लिक से एआई रोकें और स्वयं बात करें।",

    // CTA & Footer
    cta_title: "क्या आप अपने ग्राहक संचार को सरल बनाने के लिए तैयार हैं?",
    cta_desc: "पूछताछ का स्वचालित उत्तर देना शुरू करें और अधिक व्हाट्सएप बातचीत को ग्राहकों में बदलें।",
    cta_btn: "शुरू करें",
    footer_rights: "© 2026. सर्वाधिकार सुरक्षित।",
    footer_privacy: "गोपनीयता नीति",
    footer_terms: "नियम व शर्तें",
    footer_contact: "संपर्क करें",

    // Dashboard Header & Nav
    dash_overview: "अवलोकन",
    dash_inbox: "इनबॉक्स",
    dash_kb: "नॉलेज बेस",
    dash_automation: "ऑटोमेशन",
    dash_settings: "सेटिंग्स",
    dash_view_website: "वेबसाइट देखें",
    dash_signout: "साइन आउट",
    dash_wa_not_connected: "कनेक्ट नहीं है",
    dash_wa_connected: "व्हाट्सएप चालू है",
    dash_wa_sandbox: "सैंडबॉक्स कनेक्टेड",
    dash_email_verify: "ईमेल सत्यापित करें",
    dash_email_verified: "ईमेल सत्यापित",

    // Overview Tab
    ov_wa_title: "व्हाट्सएप बिजनेस कनेक्शन",
    ov_enquiries_today: "आज की नई पूछताछ",
    ov_enquiries_sub: "कल की तुलना में +3 अधिक",
    ov_leads_attention: "ध्यान देने योग्य लीड्स",
    ov_leads_sub: "समीक्षा या उत्तर की प्रतीक्षा में",
    ov_auto_status: "एआई ऑटोमेशन स्थिति",
    ov_active_responding: "सक्रिय एवं उत्तर दे रहा है",
    ov_auto_paused: "ऑटोमेशन रुका हुआ",
    ov_recent_conversations: "हालिया ग्राहक पूछताछ",
    ov_view_all_inbox: "इनबॉक्स में सभी देखें",

    // Inbox Tab
    inbox_title: "ग्राहक बातचीत",
    inbox_filter_all: "सभी",
    inbox_filter_attention: "ध्यान आवश्यक",
    inbox_filter_human: "मानव एजेंट को सौंपा",
    inbox_search_placeholder: "बातचीत खोजें...",
    inbox_assign_human: "मानव एजेंट को सौंपें",
    inbox_return_ai: "एआई को वापस सौंपें",
    inbox_send_reply: "उत्तर भेजें",
    inbox_reply_placeholder: "व्हाट्सएप उत्तर लिखें...",
    inbox_simulate_btn: "ग्राहक पूछताछ का परीक्षण करें",

    // Knowledge Base Tab
    kb_title: "व्यावसायिक नॉलेज बेस",
    kb_desc: "अपने अक्सर पूछे जाने वाले प्रश्न और सेवाएं जोड़ें। एआई केवल इसी डेटा के आधार पर उत्तर देता है।",
    kb_add_btn: "नई जानकारी जोड़ें",
    kb_tab_all: "सभी प्रविष्टियां",
    kb_tab_faq: "अक्सर पूछे जाने वाले प्रश्न (FAQs)",
    kb_tab_services: "उत्पाद और सेवाएं",
    kb_tab_pricing: "मूल्य निर्धारण और समय",
    kb_search_placeholder: "नॉलेज बेस में खोजें...",

    // Automation Tab
    auto_title: "एआई ऑटोमेशन नियम",
    auto_desc: "नियंत्रित करें कि फ़्लोपायलट एआई व्हाट्सएप ग्राहकों के साथ कैसे बातचीत करता है।",
    auto_enable_toggle: "स्वचालित एआई उत्तर सक्षम करें",
    auto_welcome_title: "प्रथम बार स्वागत संदेश",
    auto_followup_title: "फॉलो-अप रिमाइंडर",
    auto_save_btn: "ऑटोमेशन सेटिंग्स सहेजें",
    auto_preview_title: "लाइव एआई उत्तर पूर्वावलोकन",
    auto_preview_desc: "परीक्षण करें कि आपका एआई सहायक नॉलेज बेस का उपयोग करके ग्राहकों को कैसे उत्तर देता है।",
    auto_test_btn: "सत्यापित उत्तर उत्पन्न करें",

    // Settings Tab
    settings_title: "सेटिंग्स और कॉन्फ़िगरेशन",
    settings_profile_title: "व्यावसायिक प्रोफ़ाइल",
    settings_team_title: "टीम के सदस्य",
    settings_verif_title: "ईमेल सत्यापन प्रणाली",
    settings_verif_sub: "रीसेंड (Resend) द्वारा संचालित",
    settings_verif_desc: "ब्रूट-फ़ोर्स सुरक्षा और दर-सीमित कूलडाउन के साथ सुरक्षित 6-अंकीय ओटीपी सत्यापन।",
    settings_refresh_logs: "लॉग ताज़ा करें",
    settings_account_email: "खाता ईमेल",
    settings_biz_email: "व्यावसायिक सहायता ईमेल",
    settings_verify_account_btn: "खाता ईमेल सत्यापित करें",
    settings_verify_biz_btn: "व्यावसायिक ईमेल सत्यापित करें",
    settings_reverify_account_btn: "खाता ईमेल पुनः सत्यापित करें",
    settings_reverify_biz_btn: "व्यावसायिक ईमेल पुनः सत्यापित करें",
    settings_tester_title: "इंटरएक्टिव सत्यापन परीक्षक",
    settings_tester_desc: "रीसेंड डिलीवरी पाइपलाइन का परीक्षण करें। delivered@resend.dev या किसी भी पते पर लाइव सत्यापन कोड भेजें, फिर नीचे कोड सत्यापित करें।",
    settings_send_test_btn: "रीसेंड से सत्यापन ईमेल भेजें",
    settings_validate_code_label: "सत्यापित करने के लिए 6-अंकीय कोड दर्ज करें",
    settings_check_code_btn: "कोड जांचें",
    settings_audit_title: "हालिया सत्यापन ऑडिट लॉग",
    settings_account_title: "खाता सेटिंग्स",
    settings_signout_btn: "फ़्लोपायलट एआई से साइन आउट करें",

    // Modals
    auth_signin_title: "फ़्लोपायलट एआई में साइन इन करें",
    auth_signup_title: "फ़्लोपायलट एआई खाता बनाएं",
    auth_signin_sub: "अपने व्हाट्सएप ऑटोमेशन और ग्राहक इनबॉक्स को प्रबंधित करें",
    auth_name_label: "पूरा नाम",
    auth_email_label: "ईमेल पता",
    auth_password_label: "पासवर्ड",
    auth_signin_btn: "साइन इन करें",
    auth_signup_btn: "खाता बनाएं",
    auth_no_account: "खाता नहीं है?",
    auth_has_account: "पहले से खाता है?",
    auth_check_inbox: "अपना इनबॉक्स देखें",
    auth_code_sent_to: "हमने 6-अंकीय सत्यापन कोड भेजा है:",
    auth_enter_code: "6-अंकीय कोड दर्ज करें",
    auth_verify_btn: "कोड सत्यापित करें और जारी रखें",
    auth_resend_btn: "कोड पुनः भेजें",
    auth_change_email: "ईमेल बदलें",
    auth_attempts_left: "प्रयास शेष",
    auth_expires_in: "समाप्ति समय:"
  }
};

/**
 * Returns the currently active language from localStorage or default 'en'
 */
export function getSavedLanguage(): Language {
  try {
    const saved = localStorage.getItem('flowpilot_lang') as Language;
    if (saved === 'hi' || saved === 'en') return saved;
  } catch (e) {
    // Ignore localStorage errors
  }
  return 'en';
}

/**
 * Translates a key based on the given or current language
 */
export function t(key: string, lang?: Language): string {
  const currentLang = lang || getSavedLanguage();
  const dict = translations[currentLang] || translations.en;
  return (dict as any)[key] || (translations.en as any)[key] || key;
}
