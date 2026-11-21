// AI Service for FlowPilot AI
// Integrates OpenRouter API (openrouter/free) with business Knowledge Base grounding,
// multi-turn conversation history with reasoning_details, bounded retries, and resilient fallback.

import { OpenRouter } from '@openrouter/sdk';

try {
  process.loadEnvFile?.();
} catch (e) {
  // Ignore if running in environment where loadEnvFile is not present
}

export function getOpenRouterConfig() {
  return {
    apiKey: (process.env.OPENROUTER_API_KEY || '').trim(),
    model: (process.env.OPENROUTER_MODEL || 'openrouter/free').trim(),
    baseUrl: (process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '')
  };
}

/**
 * Initialized OpenRouter SDK client instance
 */
export const openrouter = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY || '',
  serverURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'
});

/**
 * Capability profile of OpenRouter Free Models Router (openrouter/free)
 */
export const OPENROUTER_FREE_CAPABILITIES = {
  provider: 'OpenRouter',
  model: 'openrouter/free',
  cost: '0 (100% Free Inference)',
  streaming: true,
  toolCalling: true, // Supported dynamically when router selects tool-capable free model
  structuredOutputs: true, // Supports response_format: { type: 'json_object' }
  vision: true, // Supports multimodal image input when router selects vision-capable free model
  reasoning: true, // Supports reasoning tokens & reasoning_details preservation
  rateLimits: 'Subject to OpenRouter free-tier rate limits and upstream provider availability',
  fallbackPolicy: 'Strictly falls back to local knowledge base grounded rules engine; never switches to paid models or credits'
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Strips chain-of-thought thinking tags (<think>...</think>) from model outputs
 * so internal reasoning tokens are never exposed to WhatsApp customers.
 */
export function sanitizeModelOutput(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .replace(/^Thinking Process:\s*[\s\S]*?\n\n/i, '')
    .trim();
}

/**
 * Format conversation history into OpenRouter chat completion messages.
 * Preserves `reasoning_details` on previous assistant turns so reasoning models
 * can continue coherent multi-turn reasoning without context corruption.
 */
export function formatConversationMessages({ systemPrompt, conversationHistory = [], userQuery, currentMessageId = null }) {
  const messages = [{ role: 'system', content: systemPrompt }];

  // Exclude current message if it was already stored in conversation.messages
  const pastMessages = conversationHistory.filter((m) => {
    if (!m || !m.text) return false;
    if (currentMessageId && (m.id === currentMessageId || m.rawWamid === currentMessageId)) return false;
    return true;
  });

  // Keep the most recent 6 turns for prompt context window
  const recentTurns = pastMessages.slice(-6);

  for (const turn of recentTurns) {
    if (turn.sender === 'customer') {
      messages.push({
        role: 'user',
        content: turn.text
      });
    } else if (turn.sender === 'ai' || turn.sender === 'human') {
      const assistantMsg = {
        role: 'assistant',
        content: turn.text
      };
      if (turn.reasoningDetails && Array.isArray(turn.reasoningDetails)) {
        assistantMsg.reasoning_details = turn.reasoningDetails;
      }
      messages.push(assistantMsg);
    }
  }

  messages.push({
    role: 'user',
    content: userQuery
  });

  return messages;
}

export function isHindiText(text) {
  if (!text) return false;
  return /[ऀ-ॿ]/.test(text) || /\b(namaste|pranam|kya|hai|kitna|samay|pata|kaise|batao|dhanyavad|kripya)\b/i.test(text);
}

/**
 * Generate an AI response grounded in the business knowledge base using OpenRouter `openrouter/free`.
 * Includes bounded retries with jitter, reasoning details capture, and local rules fallback.
 */
export async function generateGroundedAiResponse({
  userQuery,
  knowledgeBase = [],
  business = {},
  conversationHistory = [],
  currentMessageId = null,
  maxRetries = 2,
  timeoutMs = 15000
}) {
  const config = getOpenRouterConfig();
  const businessName = business?.name && business.name.trim() ? business.name.trim() : '';

  // 1. Identify relevant knowledge base entries via lexical retrieval
  const queryTokens = (userQuery || '').toLowerCase().split(/\W+/).filter(Boolean);
  const scoredKb = (knowledgeBase || []).map((item) => {
    const text = `${item.title || ''} ${item.content || ''} ${item.category || ''} ${item.categoryLabel || ''}`.toLowerCase();
    let score = 0;
    for (const token of queryTokens) {
      if (token.length > 2 && text.includes(token)) {
        score += 1;
      }
    }
    return { item, score };
  }).sort((a, b) => b.score - a.score);

  const bestKb = scoredKb[0]?.score > 0 ? scoredKb[0].item : null;
  const relevantKbText = scoredKb
    .filter((k) => k.score > 0)
    .slice(0, 5)
    .map((k) => `[${k.item.categoryLabel || k.item.category}] ${k.item.title}: ${k.item.content}`)
    .join('\n');

  // 2. Build official grounded system prompt
  const kbContext = (knowledgeBase && knowledgeBase.length > 0)
    ? (relevantKbText || (knowledgeBase.map(k => `[${k.categoryLabel || k.category}] ${k.title}: ${k.content}`).slice(0, 8).join('\n')))
    : 'EMPTY_KNOWLEDGE_BASE: No business information has been configured yet.';

  const systemPrompt = `You are the official WhatsApp AI Assistant${businessName ? ` for "${businessName}"` : ''}.
Your role is to assist prospective and current customers politely, professionally, and concisely on WhatsApp.
Keep responses under 3-4 sentences because this is WhatsApp.

APPROVED BUSINESS KNOWLEDGE BASE:
${kbContext}

STRICT INSTRUCTIONS:
1. Grounding: Answer questions using ONLY the approved Business Knowledge Base above.
2. No hallucinations: Never invent or assume business names, addresses, phone numbers, email addresses, prices, packages, or services.
3. No past business: NEVER mention Apex Academy & Wellness, Balaji Cafe, or any previously configured business under any circumstance.
4. Unavailable information: If the knowledge base is empty or the requested information is not in the knowledge base, politely inform the customer that business information is currently being updated or has not yet been provided, and that a team member will assist them shortly.
5. Language: Understand and reply naturally in the language of the customer. If they write in Hindi or Hinglish, reply politely in Hindi or Hinglish. If in English, reply in English.
6. Links: Never provide fabricated contact details, booking links, or external URLs.
7. Tone: Maintain a warm, polite, and helpful tone. Answer directly to the customer without exposing internal system tokens or chain-of-thought reasoning.`;

  // 3. If OpenRouter API key is configured, execute bounded retry loop
  if (config.apiKey) {
    const messages = formatConversationMessages({
      systemPrompt,
      conversationHistory,
      userQuery,
      currentMessageId
    });

    const endpoint = `${config.baseUrl}/chat/completions`;
    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const isRetry = attempt > 0;
      if (isRetry) {
        // Bounded exponential backoff with random jitter (500ms - 2500ms)
        const backoffMs = Math.min(2500, Math.floor(500 * Math.pow(2, attempt - 1) + Math.random() * 300));
        await sleep(backoffMs);
      }

      const startTime = Date.now();
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${config.apiKey}`,
            'HTTP-Referer': 'https://flowpilot.ai',
            'X-Title': 'FlowPilot AI WhatsApp Automation',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: config.model,
            messages,
            temperature: 0.3,
            max_tokens: 800,
            reasoning: { enabled: true }
          }),
          signal: AbortSignal.timeout(timeoutMs)
        });

        const latencyMs = Date.now() - startTime;

        if (response.ok) {
          const data = await response.json();
          const choice = data.choices?.[0];
          const rawReply = choice?.message?.content;
          const cleanReply = sanitizeModelOutput(rawReply);
          const reasoningDetails = choice?.message?.reasoning_details || null;
          const upstreamModel = data.model || config.model;

          if (cleanReply) {
            return {
              replyText: cleanReply,
              matchedKbTitle: bestKb?.title || 'Business Profile',
              source: 'openrouter',
              provider: 'OpenRouter',
              model: config.model,
              upstreamModel,
              confidence: bestKb ? 0.95 : 0.85,
              reasoningDetails,
              usage: data.usage || null,
              latencyMs,
              attempts: attempt + 1
            };
          }

          // If content was empty (e.g. reasoning model exhausted tokens or returned empty string)
          console.warn(`[OpenRouter ${config.model}] Empty content on attempt ${attempt + 1}/${maxRetries + 1} (finish_reason: ${choice?.finish_reason || 'unknown'})`);
          lastError = new Error('Empty response content received from OpenRouter model');
          // continue loop to retry
          continue;
        }

        // Handle specific HTTP error status codes
        const errorText = await response.text().catch(() => '');
        let parsedError;
        try {
          parsedError = JSON.parse(errorText);
        } catch (e) {
          parsedError = { message: errorText };
        }
        const errMsg = parsedError.error?.message || response.statusText;

        // 401 Unauthorized / Invalid key: Do NOT retry; immediately fall back
        if (response.status === 401) {
          console.error(`[OpenRouter 401 Unauthorized]: ${errMsg}. Check OPENROUTER_API_KEY.`);
          break;
        }

        // 400 Bad Request: Do NOT retry
        if (response.status === 400) {
          console.error(`[OpenRouter 400 Bad Request]: ${errMsg}`);
          break;
        }

        // 429 Rate Limit / FreeUsageLimit or 5xx Server Outages: Retry with backoff
        if (response.status === 429 || (response.status >= 500 && response.status <= 504)) {
          console.warn(`[OpenRouter ${response.status}] Attempt ${attempt + 1}/${maxRetries + 1}: ${errMsg}`);
          lastError = new Error(`OpenRouter HTTP ${response.status}: ${errMsg}`);
          continue;
        }

        console.warn(`[OpenRouter HTTP ${response.status}] Attempt ${attempt + 1}/${maxRetries + 1}: ${errMsg}`);
        lastError = new Error(`OpenRouter HTTP ${response.status}: ${errMsg}`);
      } catch (networkErr) {
        const isTimeout = networkErr.name === 'TimeoutError' || networkErr.name === 'AbortError';
        const msg = isTimeout ? `Request timed out after ${timeoutMs}ms` : networkErr.message;
        console.warn(`[OpenRouter Network Exception] Attempt ${attempt + 1}/${maxRetries + 1}: ${msg}`);
        lastError = networkErr;
      }
    }

    console.warn(`[OpenRouter Failover] Exhausted ${maxRetries + 1} attempts (${lastError?.message || 'Unknown reason'}). Falling back to grounded local KB rules.`);
  }

  // 4. Grounded local KB rules engine fallback (Always safe, never leaks raw errors to WhatsApp)
  return generateLocalGroundedFallback({ bestKb, knowledgeBase, businessName, userQuery });
}

/**
 * Local grounded rules fallback matching
 */
export function generateLocalGroundedFallback({ bestKb, knowledgeBase = [], businessName = '', userQuery = '' }) {
  const isHi = isHindiText(userQuery);
  const name = (businessName && businessName.trim()) ? businessName.trim() : '';

  if (bestKb) {
    const greeting = name
      ? (isHi ? `नमस्ते! ${name} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out to ${name}. `)
      : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out. `);

    return {
      replyText: `${greeting}${bestKb.content}`,
      matchedKbTitle: bestKb.title,
      source: 'local_kb',
      confidence: 0.85
    };
  }

  // If knowledge base is empty
  if (!knowledgeBase || knowledgeBase.length === 0) {
    const greeting = name
      ? (isHi ? `नमस्ते! ${name} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thank you for reaching out to ${name}. `)
      : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thank you for reaching out. `);

    return {
      replyText: isHi
        ? `${greeting}हमारी व्यावसायिक जानकारी वर्तमान में अपडेट की जा रही है। कृपया कुछ समय बाद पुनः प्रयास करें या बताएं कि हम आपकी किस प्रकार सहायता कर सकते हैं।`
        : `${greeting}Our business information is currently being updated. Please check back shortly or let us know how we can assist you.`,
      matchedKbTitle: null,
      source: 'fallback',
      confidence: 0.70
    };
  }

  // If knowledge base exists but no match found
  const greeting = name
    ? (isHi ? `नमस्ते! ${name} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out to ${name}. `)
    : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out. `);

  return {
    replyText: isHi
      ? `${greeting}यह विशिष्ट जानकारी अभी हमारे ज्ञान आधार में उपलब्ध नहीं है। हमारी टीम जल्द ही आपसे संपर्क करेगी।`
      : `${greeting}That specific information has not yet been provided in our knowledge base. Our team will get back to you shortly.`,
    matchedKbTitle: null,
    source: 'fallback',
    confidence: 0.65
  };
}

/**
 * Stream grounded AI response via OpenRouter SDK
 * Useful for streaming interfaces and test sandboxes.
 */
export async function* streamGroundedAiResponse({
  userQuery,
  knowledgeBase = [],
  business = {}
}) {
  const config = getOpenRouterConfig();
  if (!config.apiKey) {
    const fallback = generateLocalGroundedFallback({ businessName: business.name });
    yield { content: fallback.replyText, done: true, source: 'local_kb' };
    return;
  }

  const systemPrompt = `You are the official WhatsApp AI Assistant for "${business.name || 'our business'}". Keep responses under 3 sentences.`;
  const stream = await openrouter.chat.send({
    chatRequest: {
      model: config.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userQuery }
      ],
      stream: true
    }
  });

  for await (const chunk of stream) {
    const delta = chunk.choices?.[0]?.delta?.content;
    const reasoningTokens = chunk.usage?.completionTokensDetails?.reasoningTokens;
    yield {
      content: delta || '',
      done: false,
      reasoningTokens: reasoningTokens || 0,
      usage: chunk.usage || null
    };
  }
}

/**
 * AI Marketing Assistant: Generates high-converting promotional WhatsApp messages,
 * festival greetings, business descriptions, CTAs, and marketing strategies.
 * Powered by OpenRouter free model router with bounded retries and algorithmic fallback.
 */
export async function generateMarketingAiContent({
  businessName = '',
  industry = '',
  campaignType = 'promotional',
  productOrService = '',
  offerDetails = '',
  targetAudience = '',
  tone = 'friendly',
  language = 'en',
  customPrompt = '',
  includeEmojis = true,
  includeCta = true,
  websiteUrl = '',
  phone = ''
}) {
  const config = getOpenRouterConfig();
  const bName = (businessName || 'Our Business').trim();
  const prod = (productOrService || 'our premium services').trim();
  const offer = (offerDetails || 'special exclusive discount').trim();
  const web = (websiteUrl || 'https://flowpilot.ai').trim();
  const tel = (phone || '+1 555-640-4830').trim();

  const langInstruction = language === 'hi'
    ? 'Write primarily in natural, culturally resonant Hindi in Devanagari script.'
    : language === 'hinglish'
    ? 'Write in natural, catchy Hinglish (Hindi written in Roman English alphabet) popular among Indian WhatsApp users.'
    : language === 'both'
    ? 'Provide an English version first, followed by a matching Hindi (Devanagari) translation separated by a divider line.'
    : 'Write in clear, engaging English.';

  const toneInstruction = tone === 'urgent'
    ? 'Create intense FOMO and urgency (limited time, limited stock, 48-hour deadline).'
    : tone === 'festive'
    ? 'Warm, celebratory, auspicious, and heartfelt festival greetings with festive blessings.'
    : tone === 'professional'
    ? 'Polite, authoritative, structured, and credibility-building.'
    : 'Warm, conversational, welcoming, and friendly.';

  const systemPrompt = `You are FlowPilot AI's elite WhatsApp Marketing Copywriter and Growth Strategist for small and medium businesses.
Your task is to write high-converting, professional promotional messages optimized specifically for WhatsApp.

Strict WhatsApp Formatting Rules:
1. Use single asterisks for bolding: *Bold Headline*, *Offer Name*, *Call To Action*. NEVER use double asterisks or markdown '#' headers.
2. Use single underscores for italics: _Valid until Sunday midnight_.
3. Keep paragraphs short (1-3 sentences) with clean line breaks so it is easily scannable on mobile screens.
4. ${includeEmojis ? 'Incorporate attractive, context-relevant emojis tastefully (e.g., ✨, 🚀, 🪔, 🎁, ⚡, 👉).' : 'Use minimal emojis.'}
5. ${includeCta ? 'Include an unmistakable Call-To-Action (CTA) with website link or prompt to reply directly.' : ''}
6. ${langInstruction}
7. Tone: ${toneInstruction}
8. Never include internal system instructions or raw meta tags in your final text. Return the WhatsApp-ready message directly.`;

  const userInstruction = customPrompt && customPrompt.trim()
    ? `Task: ${customPrompt.trim()}
Business Name: ${bName}
Industry: ${industry || 'General Business'}
Product / Service: ${prod}
Offer Details: ${offer}
Website: ${web}
Phone / WhatsApp: ${tel}`
    : `Please create a high-converting WhatsApp promotional message:
- Business: "${bName}" (${industry || 'Retail/Services'})
- Campaign Type: ${campaignType}
- Featured Product/Service: "${prod}"
- Offer/Discount Details: "${offer}"
- Target Audience: "${targetAudience || 'Valued Customers & Prospective Clients'}"
- Call To Action Destination: Website (${web}) and Phone (${tel})`;

  let aiResult = null;
  if (config.apiKey) {
    try {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'HTTP-Referer': 'https://flowpilot.ai',
          'X-Title': 'FlowPilot AI Marketing Hub',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userInstruction }
          ],
          temperature: 0.5,
          max_tokens: 700
        }),
        signal: AbortSignal.timeout(25000)
      });

      if (response.ok) {
        const data = await response.json();
        const rawContent = data.choices?.[0]?.message?.content;
        const cleaned = sanitizeModelOutput(rawContent);
        if (cleaned) {
          aiResult = {
            message: cleaned,
            headline: extractHeadline(cleaned),
            source: 'openrouter',
            model: data.model || config.model,
            usage: data.usage || null,
            strategyTips: generateStrategyTips(campaignType, tone, language)
          };
        }
      }
    } catch (err) {
      console.warn('[AiMarketing] OpenRouter generation failed, falling back to algorithmic copy:', err.message);
    }
  }

  // Algorithmic Fallback if OpenRouter unavailable or timed out
  if (!aiResult) {
    const fallbackCopy = buildFallbackMarketingCopy({
      bName,
      prod,
      offer,
      web,
      tel,
      campaignType,
      tone,
      language
    });

    aiResult = {
      message: fallbackCopy,
      headline: extractHeadline(fallbackCopy),
      source: 'algorithmic_marketing_engine',
      model: 'flowpilot-rule-engine-v2',
      strategyTips: generateStrategyTips(campaignType, tone, language)
    };
  }

  return aiResult;
}

function extractHeadline(text) {
  const firstLine = (text || '').split('\n').find(l => l.trim().length > 0) || '';
  return firstLine.replace(/[*_#]/g, '').trim().slice(0, 80);
}

function generateStrategyTips(type, tone, language) {
  const tips = [
    'Best Sending Time: Tuesday or Thursday between 10:30 AM – 1:00 PM and 6:30 PM – 8:30 PM for highest WhatsApp open rates.',
    'Keep your broadcast list under 250 contacts per batch to maintain pristine Meta quality rating.',
    'Always provide an easy opt-out mechanism (e.g. "Reply STOP to unsubscribe") to comply with WhatsApp Business policy.'
  ];

  if (type === 'festival') {
    tips.push('Festival campaigns sent 48 hours before the main festival day generate 3x higher redemption than same-day broadcasts.');
  } else if (type === 'offer' || tone === 'urgent') {
    tips.push('Send a follow-up reminder 4 hours before the offer expires to capture fence-sitting customers.');
  }

  if (language === 'hi' || language === 'hinglish') {
    tips.push('Personalized regional language greetings create 40% higher customer affinity and trust in Indian markets.');
  }

  return tips;
}

function buildFallbackMarketingCopy({ bName, prod, offer, web, tel, campaignType, tone, language }) {
  if (campaignType === 'festival') {
    if (language === 'hi') {
      return `🪔✨ *शुभ दीपावली एवं हार्दिक शुभकामनाएं | ${bName}* ✨🪔\n\nइस पावन पर्व पर आपके जीवन में सुख, शांति और समृद्धि की रोशनी फैले!\n\n🎁 *त्योहार स्पेशल धमाका ऑफर:* ${offer}\n🛍️ *उपलब्ध है:* ${prod}\n\n👉 *यहाँ ऑर्डर करें:* ${web}\n📞 *कॉल या व्हाट्सएप:* ${tel}\n\nआप सभी को सपरिवार मंगलमय त्योहार की शुभकामनाएं! 🌟`;
    }
    return `🪔✨ *FESTIVE SPECIAL WISHES from ${bName}!* ✨🪔\n\nMay this festive season bring boundless joy, health, and prosperity to you and your family! 🌟\n\nTo make your celebration unforgettable, we are pleased to offer:\n🎁 *Festive Privilege:* *${offer}*\n🛍️ Available on our collection of *${prod}*\n\n👉 *Shop Now:* ${web}\n📞 *WhatsApp Order Helpline:* ${tel}\n\n_Valid for our valued WhatsApp members!_`;
  }

  if (campaignType === 'offer' || tone === 'urgent') {
    if (language === 'hi') {
      return `⚡ *महा फ्लैश सेल अलर्ट | ${bName}* ⚡\n\nकेवल अगले 48 घंटों के लिए विशेष ऑफर!\n\n🔥 *शानदार डील:* ${prod} पर पाएं *${offer}*!\n⏰ *ऑफर रविवार रात तक वैध!*\n\n👉 *अभी बुक करें:* ${web}\n📞 *हेल्पलाइन:* ${tel}`;
    }
    return `⚡ *EXCLUSIVE FLASH SALE ALERT!* ⚡\n\nSpecial limited-time savings from *${bName}*! 🔥\n\n🎁 *The Deal:* Enjoy *${offer}* on all *${prod}*!\n⏳ *Hurry:* This special offer ends this weekend!\n\n👉 *Claim Your Savings:* ${web}\n📞 *Direct Inquiries:* ${tel}\n\n_Reply "OFFER" to lock in your discount immediately!_`;
  }

  // Default promotional
  if (language === 'hi') {
    return `✨ *${bName} में आपका स्वागत है!* ✨\n\nहम आपके लिए लाए हैं सर्वश्रेष्ठ *${prod}*!\n\n🎁 *खास ऑफर:* ${offer}\n\n👉 *अधिक जानकारी के लिए क्लिक करें:* ${web}\n📞 *संपर्क सूत्र:* ${tel}\n\nधन्यवाद!`;
  }

  return `✨ *DISCOVER WHAT IS NEW AT ${bName}!* ✨\n\nUpgrade your experience with our premium *${prod}*!\n\n💎 *Special WhatsApp Perk:* Get *${offer}* on your next order or booking!\n\n📍 *Visit or Order Online:* ${web}\n📞 *WhatsApp Helpline:* ${tel}\n\n👉 *Reply to this message for immediate personal assistance!*`;
}
