// AI Service for FlowPilot AI
// Integrates OpenRouter API with business Knowledge Base grounding and fallback logic

try {
  process.loadEnvFile?.();
} catch (e) {
  // Ignore
}

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openai/gpt-4o';

/**
 * Generate an AI response grounded in the business knowledge base.
 * Uses OpenRouter API if key is present, otherwise falls back to local lexical retrieval.
 */
export async function generateGroundedAiResponse({ userQuery, knowledgeBase = [], business = {} }) {
  const businessName = business?.name || 'FlowPilot AI Business';
  const businessHours = business?.businessHours || 'regular business hours';
  const supportEmail = business?.supportEmail || 'support@flowpilot.ai';
  const supportPhone = business?.supportPhone || '';

  // 1. Identify relevant knowledge base entries
  const queryTokens = (userQuery || '').toLowerCase().split(/\W+/).filter(Boolean);
  const scoredKb = knowledgeBase.map(item => {
    const text = `${item.title} ${item.content} ${item.category}`.toLowerCase();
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
    .filter(k => k.score > 0)
    .slice(0, 3)
    .map(k => `[${k.item.categoryLabel || k.item.category}] ${k.item.title}: ${k.item.content}`)
    .join('\n');

  // 2. If OpenRouter API key is configured, call OpenRouter for high-quality conversational response
  if (OPENROUTER_API_KEY) {
    try {
      const systemPrompt = `You are the official WhatsApp AI Assistant for "${businessName}".
Your role is to assist prospective and current customers politely, professionally, and concisely on WhatsApp.
Keep responses under 3-4 sentences because this is WhatsApp.
Use only the following approved Business Knowledge Base:
${relevantKbText || 'No specific article match. Business hours: ' + businessHours + ', Support: ' + supportEmail + ' ' + supportPhone}

Rules:
1. Be warm, helpful, and concise.
2. If the user asks about prices, schedules, or services, quote accurately from the knowledge base.
3. If information is not in the knowledge base, politely offer to connect them with a team member or ask for their preferred callback time.
4. Do not invent or hallucinate policies, prices, or discounts.`;

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'HTTP-Referer': 'https://flowpilot.ai',
          'X-Title': 'FlowPilot AI',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: OPENROUTER_MODEL,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userQuery }
          ],
          temperature: 0.3,
          max_tokens: 300
        })
      });

      if (response.ok) {
        const data = await response.json();
        const replyText = data.choices?.[0]?.message?.content?.trim();
        if (replyText) {
          return {
            replyText,
            matchedKbTitle: bestKb?.title || 'Business Profile',
            source: 'openrouter',
            model: OPENROUTER_MODEL,
            confidence: bestKb ? 0.95 : 0.8
          };
        }
      } else {
        console.warn('[OpenRouter] Status', response.status, 'falling back to grounded rules');
      }
    } catch (apiErr) {
      console.warn('[OpenRouter Network Exception]:', apiErr.message);
    }
  }

  // 3. Fallback grounded template matching
  if (bestKb) {
    let reply = `Hello! Thanks for reaching out to ${businessName}. `;
    if (bestKb.category === 'pricing_and_fees' || bestKb.title.toLowerCase().includes('fee') || bestKb.title.toLowerCase().includes('price')) {
      reply += `Regarding fees and pricing: ${bestKb.content} Would you like me to send you the full details or arrange a quick call?`;
    } else if (bestKb.category === 'faq' || bestKb.title.toLowerCase().includes('timing') || bestKb.title.toLowerCase().includes('schedule')) {
      reply += `Regarding our timings: ${bestKb.content} Would you like me to reserve a slot for you?`;
    } else {
      reply += `${bestKb.content} Please let us know if you'd like more details or wish to speak with our team!`;
    }

    return {
      replyText: reply,
      matchedKbTitle: bestKb.title,
      source: 'local_kb',
      confidence: 0.85
    };
  }

  return {
    replyText: `Hello! Thank you for messaging ${businessName}. We received your inquiry and our team will get back to you shortly. We are open ${businessHours}. Can we help clarify any specific services?`,
    matchedKbTitle: 'General Business Profile',
    source: 'fallback',
    confidence: 0.65
  };
}
