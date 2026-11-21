/** Shared legal copy for the public layout. Keys join the existing i18n dictionaries. */
export const legalTranslations = {
  en: {
    legal_title: 'Legal & Privacy', legal_updated: 'Last updated: November 1, 2026', legal_home: 'Back to home',
    legal_intro: 'How FlowPilot AI handles information, the responsibilities of using the service, and how to request deletion.',
    legal_privacy: 'Privacy Policy', legal_terms: 'Terms of Service', legal_deletion: 'Data Deletion',
    legal_collect: 'Information we process',
    legal_collect_body: 'We process account and business profile details, WhatsApp connection identifiers, customer names and phone numbers, messages, timestamps, delivery status, lead information, and the FAQs or other knowledge you add. The app also stores a local copy of application data, session state, and language preferences in your browser.',
    legal_use: 'How information is used',
    legal_use_body: 'This information supports WhatsApp replies, the staff inbox, lead management, follow-up settings, human handover, and troubleshooting. FlowPilot AI does not sell or rent customer contact lists or message records to advertisers or data brokers.',
    legal_ai: 'WhatsApp, AI, and service providers',
    legal_ai_body: 'Meta’s WhatsApp Business Cloud API sends and receives messages. When AI replies are enabled, customer questions, relevant business knowledge, and recent conversation context may be sent through OpenRouter to the selected AI model provider. Replies can be inaccurate; operators can pause automation or assign a conversation to a person. The application does not train models itself. Provider processing and retention depend on their policies and the configured model; we do not promise zero retention or that every provider excludes training.',
    legal_providers_body: 'Hosting providers, including Vercel where deployed, process application requests and logs. These providers may process information outside your country under their own terms. API credentials are configured server-side; business and conversation records are held in application storage.',
    legal_rights: 'Storage, controls, and your rights',
    legal_rights_body: 'There is no general automatic retention or log-purge schedule implemented for application records. Conversation data remains until removed; deletion request records retain identifiers, notes, timestamps, and status for tracking. Disconnecting WhatsApp does not by itself erase stored conversations. Operators can manage knowledge, pause AI, use human handover, or disconnect the integration.',
    legal_rights_contact: 'Contact us to request access, correction, deletion, or help exercising rights available under applicable law. For a conversation handled by a business using FlowPilot AI, you may also contact that business. The deletion section below explains the available tools and their limits.',
    legal_contact: 'Contact', legal_contact_body: 'For privacy, service, or account-related requests, use the existing support or technical contact:',
    legal_agreement: 'Using the service',
    legal_agreement_body: 'By using FlowPilot AI, you agree to these terms. You are responsible for the account and business information you provide, the content you upload, and the messages sent through your integration. Protect account access and only connect WhatsApp accounts and data you are authorized to use.',
    legal_messaging: 'Messaging responsibilities',
    legal_messaging_body: 'Follow applicable law, Meta’s terms, WhatsApp Business Terms, Messaging Policy, and Commerce Policy. Obtain required recipient consent, honor opt-outs, and do not send spam, harassment, unlawful content, or prohibited offers. Observe WhatsApp’s customer-service window and approved-template requirements for business-initiated messaging.',
    legal_limits: 'AI, availability, and fees',
    legal_limits_body: 'Review your knowledge base and automated answers, and arrange human help when needed. AI output is not a guarantee of accuracy or a substitute for professional advice. Availability and delivery depend on the application, Meta, AI providers, and other services. This project currently has no subscription checkout or recurring billing flow; any third-party charges remain subject to that provider’s terms.',
    legal_changes: 'Changes and questions',
    legal_changes_body: 'We may update this page as the service changes and will revise the date above. Contact us with questions about these terms or if you wish to stop using the service and request removal of stored business data. Nothing here removes rights you have under applicable law.',
    legal_scope: 'What the deletion tools do',
    legal_scope_body: 'The public form removes conversation records matching the phone number or WhatsApp identifier you provide. It does not delete your login, business profile, knowledge base, provider-held data, or all copies elsewhere. For an email-based or broader account request, contact support instead. Do not submit passwords, API keys, or sensitive information in the form.',
    legal_account_body: 'The dashboard’s data-removal action clears conversations and knowledge base entries, disconnects WhatsApp, and disables auto-replies. It does not remove the stored user profile or erase records held by Meta, AI providers, or backups. A confirmation record remains in application storage. Contact support for requests beyond these tools.',
    legal_meta: 'Requests through Meta',
    legal_meta_body: 'Meta can send a signed request to the existing data deletion callback. The callback validates the signature, removes matching conversation records, and returns a confirmation code and status URL. Removing the app from Meta does not guarantee that all business or provider-held data is erased. You can check a code below without signing in.',
    legal_request: 'Remove matching conversations', legal_identifier: 'Phone number or WhatsApp identifier', legal_reason: 'Notes (optional)', legal_submit: 'Submit deletion request',
    legal_status: 'Check a deletion request', legal_code: 'Confirmation code', legal_check: 'Check status',
    legal_tracking: 'A completed status confirms only the operation described in the request record, not deletion of all data everywhere.',
    legal_loading: 'Checking request…', legal_processing: 'Processing request…', legal_done: 'Request processed. Confirmation code:', legal_error: 'The request could not be completed. Check the code or contact support.', legal_completed: 'Completed', legal_pending: 'Pending', legal_record: 'Confirmation code / status / requested / completed:',
  },
  hi: {
    legal_title: 'कानूनी जानकारी और गोपनीयता', legal_updated: 'अंतिम अपडेट: 1 नवंबर 2026', legal_home: 'होम पर वापस जाएँ',
    legal_intro: 'FlowPilot AI जानकारी का उपयोग कैसे करता है, सेवा उपयोग की ज़िम्मेदारियाँ और डेटा हटाने का अनुरोध करने का तरीका।',
    legal_privacy: 'गोपनीयता नीति', legal_terms: 'सेवा की शर्तें', legal_deletion: 'डेटा हटाना',
    legal_collect: 'हम कौन-सी जानकारी प्रोसेस करते हैं',
    legal_collect_body: 'हम खाते और व्यवसाय की जानकारी, WhatsApp कनेक्शन पहचानकर्ता, ग्राहकों के नाम और फ़ोन नंबर, संदेश, समय, डिलीवरी स्थिति, लीड की जानकारी और आपके जोड़े गए FAQs या अन्य ज्ञान को प्रोसेस करते हैं। ऐप ब्राउज़र में एप्लिकेशन डेटा की स्थानीय प्रति, सत्र की स्थिति और भाषा की पसंद भी रखता है।',
    legal_use: 'जानकारी का उपयोग',
    legal_use_body: 'यह जानकारी WhatsApp उत्तर, स्टाफ इनबॉक्स, लीड प्रबंधन, फ़ॉलो-अप सेटिंग, मानव सहायता और समस्याओं की जाँच के लिए उपयोग होती है। FlowPilot AI ग्राहकों की संपर्क सूचियाँ या संदेश रिकॉर्ड विज्ञापनदाताओं या डेटा ब्रोकर को बेचता या किराए पर नहीं देता।',
    legal_ai: 'WhatsApp, AI और सेवा प्रदाता',
    legal_ai_body: 'संदेश भेजने और पाने के लिए Meta का WhatsApp Business Cloud API इस्तेमाल होता है। AI उत्तर चालू होने पर ग्राहक के प्रश्न, संबंधित व्यावसायिक ज्ञान और हाल की बातचीत का संदर्भ OpenRouter के माध्यम से चुने गए AI मॉडल प्रदाता को भेजा जा सकता है। उत्तर गलत हो सकते हैं; संचालक ऑटोमेशन रोक सकते हैं या बातचीत किसी व्यक्ति को सौंप सकते हैं। ऐप स्वयं मॉडल को प्रशिक्षित नहीं करता। प्रदाताओं का प्रोसेसिंग और डेटा रखना उनकी नीतियों और चुने गए मॉडल पर निर्भर है; हम शून्य डेटा प्रतिधारण या हर प्रदाता द्वारा प्रशिक्षण से बहिष्कार की गारंटी नहीं देते।',
    legal_providers_body: 'होस्टिंग प्रदाता, जिनमें Vercel पर तैनाती होने पर Vercel भी शामिल है, ऐप अनुरोध और लॉग प्रोसेस करते हैं। ये प्रदाता अपनी शर्तों के तहत आपके देश के बाहर जानकारी प्रोसेस कर सकते हैं। API क्रेडेंशियल सर्वर पर कॉन्फ़िगर होते हैं; व्यवसाय और बातचीत के रिकॉर्ड ऐप स्टोरेज में रहते हैं।',
    legal_rights: 'स्टोरेज, नियंत्रण और आपके अधिकार',
    legal_rights_body: 'ऐप रिकॉर्ड या लॉग के लिए कोई सामान्य स्वचालित हटाने की समय-सारणी लागू नहीं है। बातचीत हटाए जाने तक रहती है; हटाने के अनुरोधों में ट्रैकिंग के लिए पहचानकर्ता, नोट्स, समय और स्थिति रखे जाते हैं। WhatsApp डिस्कनेक्ट करने से पुरानी बातचीत अपने-आप नहीं मिटती। संचालक ज्ञान प्रबंधित कर सकते हैं, AI रोक सकते हैं, मानव सहायता चुन सकते हैं या कनेक्शन हटा सकते हैं।',
    legal_rights_contact: 'लागू कानून के तहत जानकारी तक पहुँच, सुधार, हटाने या अन्य अधिकारों के लिए हमसे संपर्क करें। FlowPilot AI का उपयोग करने वाले व्यवसाय से हुई बातचीत के लिए आप उस व्यवसाय से भी संपर्क कर सकते हैं। नीचे उपलब्ध हटाने के साधन और उनकी सीमाएँ बताई गई हैं।',
    legal_contact: 'संपर्क', legal_contact_body: 'गोपनीयता, सेवा या खाते से संबंधित अनुरोध के लिए मौजूदा सहायता या तकनीकी संपर्क का उपयोग करें:',
    legal_agreement: 'सेवा का उपयोग',
    legal_agreement_body: 'FlowPilot AI का उपयोग करके आप इन शर्तों से सहमत होते हैं। खाते और व्यवसाय की दी गई जानकारी, अपलोड की गई सामग्री और आपके कनेक्शन से भेजे गए संदेशों की ज़िम्मेदारी आपकी है। खाते की पहुँच सुरक्षित रखें और केवल अधिकृत WhatsApp खाते और डेटा जोड़ें।',
    legal_messaging: 'संदेश भेजने की ज़िम्मेदारियाँ',
    legal_messaging_body: 'लागू कानून, Meta की शर्तें, WhatsApp Business Terms, Messaging Policy और Commerce Policy का पालन करें। आवश्यक सहमति लें, संदेश बंद करने के अनुरोध मानें और स्पैम, उत्पीड़न, गैरकानूनी सामग्री या प्रतिबंधित ऑफ़र न भेजें। व्यवसाय द्वारा शुरू किए गए संदेशों के लिए WhatsApp की ग्राहक-सेवा समय-सीमा और स्वीकृत टेम्पलेट की आवश्यकताएँ मानें।',
    legal_limits: 'AI, उपलब्धता और शुल्क',
    legal_limits_body: 'अपने ज्ञान और स्वचालित उत्तरों की समीक्षा करें तथा आवश्यकता पर मानव सहायता दें। AI उत्तर सटीकता की गारंटी या पेशेवर सलाह का विकल्प नहीं हैं। उपलब्धता और डिलीवरी ऐप, Meta, AI प्रदाताओं और अन्य सेवाओं पर निर्भर हैं। इस परियोजना में अभी सदस्यता खरीदने या आवर्ती बिलिंग की प्रक्रिया नहीं है; तृतीय-पक्ष शुल्क उस प्रदाता की शर्तों के अधीन हैं।',
    legal_changes: 'बदलाव और प्रश्न',
    legal_changes_body: 'सेवा बदलने पर हम इस पेज और ऊपर की तारीख को अपडेट कर सकते हैं। शर्तों पर प्रश्न हों या सेवा छोड़कर संग्रहीत व्यावसायिक डेटा हटवाना चाहें तो संपर्क करें। यह पेज लागू कानून के तहत आपके अधिकार नहीं हटाता।',
    legal_scope: 'डेटा हटाने के साधनों की सीमाएँ',
    legal_scope_body: 'सार्वजनिक फ़ॉर्म आपके दिए फ़ोन नंबर या WhatsApp पहचानकर्ता से मेल खाने वाली बातचीत हटाता है। यह लॉगिन, व्यवसाय प्रोफ़ाइल, ज्ञान आधार, प्रदाताओं के डेटा या अन्य सभी प्रतियाँ नहीं हटाता। ईमेल या पूरे खाते से संबंधित अनुरोध के लिए सहायता से संपर्क करें। फ़ॉर्म में पासवर्ड, API कुंजी या संवेदनशील जानकारी न दें।',
    legal_account_body: 'डैशबोर्ड की डेटा हटाने की कार्रवाई बातचीत और ज्ञान आधार हटाती है, WhatsApp डिस्कनेक्ट करती है और ऑटो-रिप्लाई बंद करती है। यह संग्रहीत उपयोगकर्ता प्रोफ़ाइल, Meta, AI या ईमेल प्रदाताओं के रिकॉर्ड और बैकअप नहीं मिटाती। ऐप स्टोरेज में पुष्टि रिकॉर्ड रहता है। इससे व्यापक अनुरोधों के लिए सहायता से संपर्क करें।',
    legal_meta: 'Meta के माध्यम से अनुरोध',
    legal_meta_body: 'Meta मौजूदा डेटा हटाने के कॉलबैक पर हस्ताक्षरित अनुरोध भेज सकता है। कॉलबैक हस्ताक्षर जाँचता है, मेल खाने वाली बातचीत हटाता है और पुष्टि कोड व स्थिति URL देता है। Meta से ऐप हटाने का अर्थ यह नहीं कि व्यवसाय या प्रदाताओं का सारा डेटा मिट गया। नीचे बिना साइन इन किए कोड जाँच सकते हैं।',
    legal_request: 'मेल खाने वाली बातचीत हटाएँ', legal_identifier: 'फ़ोन नंबर या WhatsApp पहचानकर्ता', legal_reason: 'नोट्स (वैकल्पिक)', legal_submit: 'हटाने का अनुरोध भेजें',
    legal_status: 'हटाने के अनुरोध की स्थिति', legal_code: 'पुष्टि कोड', legal_check: 'स्थिति जाँचें',
    legal_tracking: 'पूर्ण स्थिति केवल अनुरोध रिकॉर्ड में बताई कार्रवाई की पुष्टि करती है, हर जगह से सभी डेटा हटने की नहीं।',
    legal_loading: 'अनुरोध की जाँच हो रही है…', legal_processing: 'अनुरोध प्रोसेस हो रहा है…', legal_done: 'अनुरोध प्रोसेस हुआ। पुष्टि कोड:', legal_error: 'अनुरोध पूरा नहीं हो सका। कोड जाँचें या सहायता से संपर्क करें।', legal_completed: 'पूर्ण', legal_pending: 'लंबित', legal_record: 'पुष्टि कोड / स्थिति / अनुरोध समय / पूरा होने का समय:',
  },
};

const text = (tag, key) => `<${tag} data-i18n="${key}">${legalTranslations.en[key]}</${tag}>`;
const block = (heading, ...paragraphs) => text('h3', heading) + paragraphs.map(key => text('p', key)).join('');

export function legalMarkup() {
  return `<div id="policy-page-view" class="legal-page">
    <header class="legal-header"><a href="/" id="policy-header-logo-link" class="legal-brand">FlowPilot AI</a>
      <div class="legal-actions"><button id="policy-lang-toggle-btn" class="lang-toggle-btn" aria-label="Switch Language / भाषा बदलें"><span class="lang-text-en">EN</span><span aria-hidden="true"> / </span><span class="lang-text-hi">हिंदी</span></button>
      <button id="policy-header-signin-btn" data-i18n="nav_signin">Sign In</button><button id="policy-header-dash-btn" class="hidden" data-i18n="nav_dashboard">Dashboard</button></div>
    </header>
    <main class="legal-content">
      <a href="/" id="policy-bc-home" data-i18n="legal_home">Back to home</a>
      ${text('h1', 'legal_title')}${text('p', 'legal_updated')}${text('p', 'legal_intro')}
      <nav class="legal-sections" aria-label="Legal sections">
        <a href="#privacy-policy" data-i18n="legal_privacy">Privacy Policy</a><a href="#terms-of-service" data-i18n="legal_terms">Terms of Service</a><a href="#data-deletion" data-i18n="legal_deletion">Data Deletion</a>
      </nav>
      <section id="privacy-policy" tabindex="-1">${text('h2', 'legal_privacy')}
        ${block('legal_collect', 'legal_collect_body')}${block('legal_use', 'legal_use_body')}
        ${block('legal_ai', 'legal_ai_body', 'legal_providers_body')}${block('legal_rights', 'legal_rights_body', 'legal_rights_contact')}
        ${block('legal_contact', 'legal_contact_body')}
        <p><a href="mailto:support@flowpilot.ai">support@flowpilot.ai</a></p>
      </section>
      <section id="terms-of-service" tabindex="-1">${text('h2', 'legal_terms')}
        ${block('legal_agreement', 'legal_agreement_body')}${block('legal_messaging', 'legal_messaging_body')}${block('legal_limits', 'legal_limits_body')}${block('legal_changes', 'legal_changes_body')}
      </section>
      <section id="data-deletion" tabindex="-1">${text('h2', 'legal_deletion')}
        ${block('legal_scope', 'legal_scope_body', 'legal_account_body')}${block('legal_meta', 'legal_meta_body')}
        ${text('h3', 'legal_request')}
        <form id="spa-public-deletion-request-form" class="legal-form">
          <label for="spa-req-identifier-input" data-i18n="legal_identifier">Phone number or WhatsApp identifier</label>
          <input id="spa-req-identifier-input" required autocomplete="tel" maxlength="80">
          <input id="spa-req-type-select" type="hidden" value="customer_conversation_purge">
          <label for="spa-req-reason-input" data-i18n="legal_reason">Notes (optional)</label><input id="spa-req-reason-input" maxlength="500">
          <button id="spa-submit-deletion-request-btn" type="submit" data-i18n="legal_submit">Submit deletion request</button>
          <div id="spa-deletion-form-alert" class="hidden" role="status" aria-live="polite"></div>
        </form>
        ${text('h3', 'legal_status')}${text('p', 'legal_tracking')}
        <form id="spa-check-deletion-status-form" class="legal-form">
          <label for="spa-deletion-code-input" data-i18n="legal_code">Confirmation code</label><input id="spa-deletion-code-input" required autocomplete="off">
          <button id="spa-check-deletion-status-btn" type="submit" data-i18n="legal_check">Check status</button>
        </form><div id="spa-deletion-status-result" class="hidden" role="status" aria-live="polite"></div>
      </section>
    </main>
    <footer class="legal-footer"><a href="/" id="policy-nav-home-link" data-i18n="legal_home">Back to home</a></footer>
  </div>`;
}
