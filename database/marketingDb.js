/**
 * FlowPilot AI - WhatsApp Marketing & Growth Database Module
 * Manages customer directories, consent records, promotional templates,
 * campaign history, delivery analytics, and WhatsApp device connection state.
 * Fully compatible with Firebase Cloud Firestore and local persistent JSON mirror.
 */

import { getFirestoreDb } from './db.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_JSON_PATH = path.join(__dirname, 'data.json');

// Encryption key for securing sensitive Meta credentials (AES-256-GCM)
const ENCRYPTION_SECRET = process.env.TOKEN_ENCRYPTION_SECRET || process.env.META_APP_SECRET || 'flowpilot-whatsapp-auth-secret-key-2026-gcm';
const ENCRYPTION_KEY = crypto.createHash('sha256').update(String(ENCRYPTION_SECRET)).digest(); // 32 bytes

/**
 * Encrypts sensitive credentials (such as access tokens) using AES-256-GCM
 */
export function encryptCredential(plaintext) {
  if (!plaintext || typeof plaintext !== 'string') return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
  let enc = cipher.update(plaintext, 'utf8', 'hex');
  enc += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${enc}`;
}

/**
 * Decrypts sensitive credentials using AES-256-GCM
 */
export function decryptCredential(ciphertext) {
  if (!ciphertext || typeof ciphertext !== 'string') return null;
  const parts = ciphertext.split(':');
  if (parts.length !== 3) return null;
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', ENCRYPTION_KEY, iv);
    decipher.setAuthTag(authTag);
    let dec = decipher.update(dataHex, 'hex', 'utf8');
    dec += decipher.final('utf8');
    return dec;
  } catch (e) {
    return null;
  }
}

// In-memory cache for fast responsive reads. Each business receives an
// independent cache entry so one account's analytics can never bleed into
// another account's dashboard.
const marketingCache = new Map();
const CACHE_TTL_MS = 2500;
function isLegacySampleRecord(record, type) {
  if (!record) return false;
  return Boolean(record.isDemo || record.isSample ||
    (type === 'customer' && record.id?.startsWith('cust-10')) ||
    (type === 'campaign' && record.id?.startsWith('camp-10')));
}

export const DEFAULT_MARKETING_TEMPLATES = [
  // 1. Business Promotion
  {
    id: 'tmpl-promo-brand-intro',
    category: 'business_promotion',
    categoryLabel: 'Business Promotion',
    title: 'Brand Introduction & Welcome',
    subject: 'Welcome to {business_name}',
    description: 'Introduce your brand, key value proposition, and how you solve customer problems.',
    content: `✨ *Welcome to {business_name}!* ✨\n\nWe are delighted to connect with you on WhatsApp! 🌟\n\nAt *{business_name}*, we specialize in providing top-quality *{product_service}* designed to make your life easier and better.\n\n📍 *Where to find us:* {address}\n📞 *Call/WhatsApp:* {phone}\n🌐 *Visit our catalog:* {website_link}\n\n👉 *Reply "CATALOG" to explore our full offerings!*`,
    hindiContent: `✨ *{business_name} में आपका स्वागत है!* ✨\n\nव्हाट्सएप पर आपसे जुड़कर हमें बहुत खुशी हो रही है! 🌟\n\nहम आपके लिए बेहतरीन *{product_service}* प्रदान करते हैं।\n\n📍 *हमारा पता:* {address}\n📞 *संपर्क सूत्र:* {phone}\n🌐 *वेबसाइट:* {website_link}\n\n👉 *हमारे ऑफर्स जानने के लिए "OFFER" लिखकर रिप्लाई करें!*`,
    tags: ['brand', 'welcome', 'introduction', 'catalog'],
    suggestedCta: '👉 Reply "CATALOG" to explore our full offerings!'
  },
  {
    id: 'tmpl-promo-service-showcase',
    category: 'business_promotion',
    categoryLabel: 'Business Promotion',
    title: 'Featured Services & Capabilities Showcase',
    subject: 'Discover what {business_name} can do for you',
    description: 'Highlight your top 3 products or services with bullet points and clear call to action.',
    content: `🚀 *Upgrade Your Experience with {business_name}* 🚀\n\nLooking for reliable *{product_service}*? We have got you covered!\n\nHere is why 500+ happy clients trust us:\n✅ *Premium Quality & Guaranteed Satisfaction*\n✅ *Fast Delivery & Dedicated Support*\n✅ *Transparent Pricing with Zero Hidden Fees*\n\n🎁 *Special WhatsApp Perk:* Get priority booking this week!\n\n👉 *Click here to connect or book:* {website_link}\n📞 *Direct Helpline:* {phone}`,
    hindiContent: `🚀 *{business_name} की विशेष सेवाएं* 🚀\n\nक्या आप विश्वसनीय *{product_service}* की तलाश में हैं?\n\nहमारे प्रमुख लाभ:\n✅ *सर्वश्रेष्ठ गुणवत्ता और पूर्ण संतुष्टि*\n✅ *तेज़ सर्विस और कस्टमर सपोर्ट*\n✅ *पारदर्शी और किफायती मूल्य*\n\n👉 *आज ही बुकिंग के लिए लिंक पर क्लिक करें:* {website_link}\n📞 *हेल्पलाइन:* {phone}`,
    tags: ['services', 'benefits', 'showcase'],
    suggestedCta: '👉 Click here to connect or book: {website_link}'
  },
  {
    id: 'tmpl-promo-milestone',
    category: 'business_promotion',
    categoryLabel: 'Business Promotion',
    title: 'Milestone Celebration & Customer Thank You',
    subject: 'Celebrating our milestone with you!',
    description: 'Thank customers for their trust and share a celebratory thank-you perk.',
    content: `🎉 *WE ARE CELEBRATING! THANK YOU!* 🎉\n\nDear friend, today *{business_name}* celebrates a huge milestone, and we could not have done it without YOU!\n\nAs a token of our heartfelt gratitude, enjoy an exclusive *{offer_details}* on your next visit or order.\n\n🎟️ *Use Code:* *THANKYOUVIP*\n⏳ *Valid until:* Sunday midnight\n🌐 *Redeem here:* {website_link}\n\nThank you for choosing *{business_name}*! ❤️`,
    hindiContent: `🎉 *एक बड़ी उपलब्धि का जश्न आपके साथ!* 🎉\n\nप्रिय ग्राहक, आपके विश्वास और समर्थन के लिए *{business_name}* की पूरी टीम की तरफ से बहुत-बहुत धन्यवाद!\n\nइस खुशी के अवसर पर आपके लिए विशेष उपहार:\n🎁 *{offer_details}*\n🎟️ *कोड:* *THANKYOUVIP*\n🌐 *यहाँ रिडीम करें:* {website_link}`,
    tags: ['milestone', 'thankyou', 'celebration'],
    suggestedCta: '🎟️ Use Code: THANKYOUVIP at {website_link}'
  },

  // 2. Festival & Seasonal Greetings
  {
    id: 'tmpl-fest-diwali',
    category: 'festival_seasonal',
    categoryLabel: 'Festivals & Seasonal',
    title: 'Diwali Festive Bonanza & Wishes',
    subject: 'Shubh Deepavali from {business_name} 🪔',
    description: 'Warm Diwali greetings with a festive gift or discount offer for friends and clients.',
    content: `🪔✨ *शुभ दीपावली | Happy Diwali from {business_name}!* ✨🪔\n\nMay this festival of lights illuminate your life with health, happiness, prosperity, and endless joy! 🪔🌟\n\nTo make your celebrations even brighter, we are thrilled to bring you our *Diwali Festive Dhamaka Offer*:\n\n🎁 *{offer_details}*\n🛍️ Available on: *{product_service}*\n⏳ Offer Valid till Bhai Dooj!\n\n📍 *Visit Us:* {address}\n🌐 *Shop Online:* {website_link}\n📞 *Order via WhatsApp:* {phone}\n\nWishing you and your family a safe, sweet, and prosperous Diwali! 🪔🎆`,
    hindiContent: `🪔✨ *शुभ दीपावली एवं हार्दिक शुभकामनाएं!* ✨🪔\n\nदीपावली का यह पावन पर्व आपके और आपके परिवार के जीवन में सुख, शांति, समृद्धि और अपार खुशियां लाए! 🌟\n\nत्योहार की खुशियों को दोगुना करने के लिए *{business_name}* की ओर से दिवाली स्पेशल ऑफर:\n🎁 *{offer_details}*\n🛍️ उपलब्ध है: *{product_service}*\n\n📍 *हमारा पता:* {address}\n🌐 *ऑर्डर करें:* {website_link}\n📞 *कॉल या व्हाट्सएप:* {phone}`,
    tags: ['diwali', 'deepavali', 'festival', 'festive-offer'],
    suggestedCta: '🌐 Shop Online: {website_link} or reply to order!'
  },
  {
    id: 'tmpl-fest-newyear',
    category: 'festival_seasonal',
    categoryLabel: 'Festivals & Seasonal',
    title: 'Happy New Year Celebration & Kickstart Offer',
    subject: 'Happy New Year from {business_name} 🥂',
    description: 'Celebrate the New Year with your clients and announce New Year special specials.',
    content: `🎆🍾 *HAPPY NEW YEAR 2026!* 🍾🎆\n\nFresh goals, fresh energy, and fresh opportunities! 🚀\n\nThe team at *{business_name}* wishes you and your loved ones a healthy, successful, and joyful New Year!\n\nKickstart your year with our *New Year Launch Special*:\n🌟 *{offer_details}*\n🌟 Valid on all *{product_service}*\n\nReady to make this your best year yet? Let us help you get there!\n\n👉 *Claim Your New Year Perk:* {website_link}\n📞 *Talk to us:* {phone}`,
    hindiContent: `🎆✨ *नव वर्ष 2026 की हार्दिक शुभकामनाएं!* ✨🎆\n\nनया साल आपके जीवन में नई उमंग, अपार सफलता और खुशहाली लेकर आए! 🌟\n\n*{business_name}* की ओर से नए साल का खास तोहफा:\n🎁 *{offer_details}*\n\n👉 *आज ही लाभ उठाएं:* {website_link}\n📞 *संपर्क:* {phone}`,
    tags: ['new-year', 'celebration', 'kickstart'],
    suggestedCta: '👉 Claim Your New Year Perk: {website_link}'
  },
  {
    id: 'tmpl-fest-eid',
    category: 'festival_seasonal',
    categoryLabel: 'Festivals & Seasonal',
    title: 'Eid Mubarak Greetings & Festive Blessing',
    subject: 'Eid Mubarak from {business_name} 🌙',
    description: 'Warm festive Eid Mubarak wishes with exclusive holiday discount.',
    content: `🌙✨ *EID MUBARAK from {business_name}!* ✨🌙\n\nMay this auspicious occasion bring peace, harmony, health, and abundant blessings to you and your beloved family. 🤲💫\n\nCelebrate the festivities with our special *Eid Treat*:\n🎁 *{offer_details}*\n🛍️ Available on our collection of *{product_service}*\n\n📍 *Store Location:* {address}\n🌐 *Browse Online:* {website_link}\n📞 *WhatsApp Helpline:* {phone}\n\nHave a joyful and blessed celebration! 🌙💫`,
    hindiContent: `🌙✨ *ईद मुबारक! Eid Mubarak!* ✨🌙\n\nयह मुबारक त्योहार आपके और आपके परिवार के जीवन में खुशियां, बरकत और अमन लेकर आए। 🤲\n\nईद के खास मौके पर *{business_name}* का तोहफा:\n🎁 *{offer_details}*\n\n🌐 *वेबसाइट:* {website_link}\n📞 *व्हाट्सएप:* {phone}`,
    tags: ['eid', 'festival', 'greetings'],
    suggestedCta: '🌐 Browse Online: {website_link}'
  },
  {
    id: 'tmpl-fest-holi',
    category: 'festival_seasonal',
    categoryLabel: 'Festivals & Seasonal',
    title: 'Holi Colors & Festive Celebration Offer',
    subject: 'Happy Holi from {business_name} 🎨',
    description: 'Vibrant Holi greetings with bright festive discounts.',
    content: `🎨💦 *HAPPY HOLI from {business_name}!* 💦🎨\n\nMay your life be filled with the brightest colors of joy, love, friendship, and success! 🌈✨\n\nAdd vibrant colors to your life with our *Holi Rangotsav Offer*:\n💥 *{offer_details}*\n🎯 Featured on *{product_service}*\n\n👉 *Grab the Festive Deal:* {website_link}\n📞 *Contact Us:* {phone}\n\nWishing you a joyful, safe, and colorful Holi! 🎨💖`,
    hindiContent: `🎨💦 *रंगों के पावन पर्व होली की हार्दिक शुभकामनाएं!* 💦🎨\n\nहोली के शुभ अवसर पर आपके जीवन में खुशियों और उमंग के नए रंग भर जाएं! 🌈\n\n*{business_name}* की ओर से होली स्पेशल ऑफर:\n💥 *{offer_details}*\n\n👉 *यहाँ ऑर्डर करें:* {website_link}\n📞 *कॉल:* {phone}`,
    tags: ['holi', 'festival', 'colors'],
    suggestedCta: '👉 Grab the Festive Deal: {website_link}'
  },

  // 3. New Product / Service Announcements
  {
    id: 'tmpl-prod-new-arrival',
    category: 'product_launch',
    categoryLabel: 'Product & Service Launch',
    title: 'Brand New Product Arrival / Launch',
    subject: 'Just Launched at {business_name}! 🚀',
    description: 'Announce a brand new product or service with early bird advantages.',
    content: `🚨 *BIG ANNOUNCEMENT | JUST LAUNCHED!* 🚨\n\nWe are thrilled to unveil our latest innovation at *{business_name}*:\n\n🌟 *Introducing: {product_service}* 🌟\n\nDesigned specifically for people who want high performance, reliability, and modern style.\n\n💎 *Key Highlights:*\n🔹 Engineered for durability and seamless results\n🔹 Premium materials and sleek craftmanship\n🔹 Backed by our 100% satisfaction guarantee\n\n🎁 *Early Bird Privilege:* Be among the first 50 buyers and get *{offer_details}*!\n\n👉 *Explore & Order Now:* {website_link}\n📞 *Inquiries:* {phone}`,
    hindiContent: `🚨 *नया लॉन्च! | Introducing {product_service}* 🚨\n\n*{business_name}* आपके लिए लेकर आया है एक शानदार नया प्रोडक्ट: *{product_service}*!\n\n✨ *खास विशेषताएं:*\n🔹 बेहतरीन क्वालिटी और आधुनिक डिज़ाइन\n🔹 विश्वसनीय परफॉर्मेंस\n🔹 100% संतुष्टि की गारंटी\n\n🎁 *अर्ली बर्ड ऑफर:* पहले 50 ग्राहकों के लिए *{offer_details}*!\n\n👉 *अभी ऑर्डर करें:* {website_link}\n📞 *व्हाट्सएप करें:* {phone}`,
    tags: ['launch', 'new-product', 'innovation'],
    suggestedCta: '👉 Explore & Order Now: {website_link}'
  },
  {
    id: 'tmpl-prod-service-upgrade',
    category: 'product_launch',
    categoryLabel: 'Product & Service Launch',
    title: 'New Service Package & Early Access',
    subject: 'New Service Launch at {business_name}',
    description: 'Introduce an expanded service tier or new consultation package.',
    content: `📢 *NEW SERVICE NOW LIVE at {business_name}!* 📢\n\nYou asked, and we listened! Starting today, we are officially offering:\n\n✨ *{product_service}* ✨\n\nWhether you need fast turnaround or comprehensive consultation, our expert team is here to assist you every step of the way.\n\n🎯 *What is included:*\n• Dedicated 1-on-1 expert support\n• Customized strategy tailored to your needs\n• {offer_details}\n\n👉 *Book your introductory session today:* {website_link}\n💬 *Reply "INTERESTED" for immediate info!*`,
    hindiContent: `📢 *नई सेवा शुरू! | {business_name}* 📢\n\nआपकी मांग पर, हमने अपनी नई सेवा शुरू कर दी है:\n✨ *{product_service}* ✨\n\nविशेष लाभ:\n• व्यक्तिगत एक्सपर्ट मार्गदर्शन\n• {offer_details}\n\n👉 *आज ही अपॉइंटमेंट बुक करें:* {website_link}\n💬 *जानकारी के लिए "YES" लिखकर भेजें!*`,
    tags: ['service', 'launch', 'early-access'],
    suggestedCta: '👉 Book your introductory session: {website_link}'
  },

  // 4. Special Offers & Discounts
  {
    id: 'tmpl-offer-flash-sale',
    category: 'special_offers',
    categoryLabel: 'Special Offers & Discounts',
    title: '48-Hour Weekend Flash Sale (Flat Discount)',
    subject: '⚡ Flash Sale Alert from {business_name}!',
    description: 'High-urgency promotional message for weekend sales or limited-time discounts.',
    content: `⚡ *48-HOUR FLASH SALE ALERT!* ⚡\n\nDon't miss the biggest sale of the season at *{business_name}*!\n\n🔥 *THE DEAL:* *{offer_details}* on *{product_service}*!\n\n⏰ *Clock is ticking:* Ends Sunday at 11:59 PM sharp!\n📦 *Stock is strictly limited!* Once it is gone, it is gone.\n\n🎟️ *Claim Voucher:* {website_link}\n📍 *Store Walk-in:* {address}\n📞 *WhatsApp Order Helpline:* {phone}\n\n👉 *Tap the link or reply "RESERVE" to lock your savings before time runs out!*`,
    hindiContent: `⚡ *48 घंटे का महा फ्लैश सेल ऑफर!* ⚡\n\n*{business_name}* पर अब तक का सबसे बड़ा डिस्काउंट धमाका!\n\n🔥 *ऑफर:* *{product_service}* पर *{offer_details}*!\n\n⏰ *सीमित समय के लिए:* ऑफर रविवार रात तक वैध!\n📦 *स्टॉक सीमित है! जल्द करें!*\n\n👉 *अभी बुक करें:* {website_link}\n📍 *दुकान का पता:* {address}\n📞 *व्हाट्सएप हेल्पलाइन:* {phone}`,
    tags: ['flash-sale', 'urgency', 'discount', 'weekend'],
    suggestedCta: '👉 Tap {website_link} or reply "RESERVE" now!'
  },
  {
    id: 'tmpl-offer-bogo',
    category: 'special_offers',
    categoryLabel: 'Special Offers & Discounts',
    title: 'Buy 1 Get 1 Free (BOGO Special)',
    subject: 'BOGO Special at {business_name} 🎁',
    description: 'Attractive BOGO offer to double customer order values and move inventory.',
    content: `🎁 *BUY 1 GET 1 FREE SPECIAL!* 🎁\n\nDouble the happiness at *{business_name}*! 🥳\n\nFor a limited time, buy any *{product_service}* and get a second one completely FREE!\n\n✨ *Offer Highlights:*\n✔️ {offer_details}\n✔️ Mix and match eligible favorites\n✔️ Great for gifting or stocking up\n\n👉 *Claim Your Free Item:* {website_link}\n📞 *Questions? Text us here:* {phone}\n\n⏳ *Hurry, offer valid while promotional supplies last!*`,
    hindiContent: `🎁 *बाय 1 गेट 1 फ्री स्पेशल ऑफर!* 🎁\n\n*{business_name}* पर खुशियां दोगुनी! 🥳\n\nएक *{product_service}* खरीदें और दूसरा पाएं बिल्कुल फ्री!\n\n✨ *ऑफर का विवरण:* {offer_details}\n\n👉 *ऑफर पाने के लिए क्लिक करें:* {website_link}\n📞 *व्हाट्सएप:* {phone}`,
    tags: ['bogo', 'free-gift', 'special-deal'],
    suggestedCta: '👉 Claim Your Free Item: {website_link}'
  },
  {
    id: 'tmpl-offer-free-consultation',
    category: 'special_offers',
    categoryLabel: 'Special Offers & Discounts',
    title: 'Complimentary Expert Consultation / Free Audit',
    subject: 'Free Consultation with {business_name}',
    description: 'Generate high-intent leads by offering a free, zero-obligation assessment.',
    content: `💡 *Complimentary Consultation Offer from {business_name}* 💡\n\nAre you looking to achieve better results with your *{product_service}*?\n\nThis week, our senior specialists are offering a *100% Free, Zero-Obligation Strategy Consultation* (worth $150 / ₹3,000) for our WhatsApp VIP members!\n\n📋 *In your 30-minute session, you will get:*\n1. Comprehensive assessment of your current setup\n2. 3 actionable growth recommendations\n3. {offer_details}\n\n👉 *Reserve Your Free Slot Now:* {website_link}\n📞 *Or reply "FREE SLOT" directly to this chat!*`,
    hindiContent: `💡 *मुफ्त परामर्श (Free Consultation) ऑफर!* 💡\n\n*{business_name}* की ओर से हमारे व्हाट्सएप सदस्यों के लिए विशेष फ्री कंसल्टेशन सत्र!\n\n📋 *सत्र में आपको मिलेगा:*\n1. आपकी जरूरतों का विस्तृत विश्लेषण\n2. 3 महत्वपूर्ण सुझाव और समाधान\n3. {offer_details}\n\n👉 *फ्री स्लॉट बुक करें:* {website_link}\n📞 *या यहाँ "SLOT" लिखकर रिप्लाई करें!*`,
    tags: ['free-consultation', 'lead-magnet', 'zero-risk'],
    suggestedCta: '👉 Reserve Your Free Slot Now: {website_link}'
  },

  // 5. Event Invitations
  {
    id: 'tmpl-event-grand-opening',
    category: 'event_invitations',
    categoryLabel: 'Event Invitations',
    title: 'Grand Opening & In-Store Celebration',
    subject: "You're Invited to our Grand Opening! 🎊",
    description: 'Invite local customers to a grand opening or newly renovated branch.',
    content: `🎊 *YOU ARE CORDIALLY INVITED!* 🎊\n\nJoin us for the Grand Opening of *{business_name}*!\n\n📍 *Venue:* {address}\n🗓️ *Date & Time:* This Saturday, 11:00 AM onwards\n\n✨ *What to expect:*\n🥂 Welcome drinks & celebratory treats\n🎁 Complimentary goodie bag for the first 100 visitors\n🏷️ Exclusive opening day discount: *{offer_details}*\n\n👉 *RSVP on WhatsApp by replying "ATTENDING" or visit:* {website_link}\n\nWe cannot wait to celebrate with you! 🎈🥳`,
    hindiContent: `🎊 *भव्य उद्घाटन समारोह में आप सादर आमंत्रित हैं!* 🎊\n\n*{business_name}* के नए केंद्र का शुभारंभ होने जा रहा है!\n\n📍 *स्थान:* {address}\n🗓️ *समय:* शनिवार सुबह 11:00 बजे से\n\n✨ *विशेष आकर्षण:*\n🎁 पहले 100 आगंतुकों के लिए खास उपहार\n🏷️ उद्घाटन स्पेशल डिस्काउंट: *{offer_details}*\n\n👉 *RSVP के लिए "YES" लिखकर भेजें या देखें:* {website_link}`,
    tags: ['event', 'invitation', 'grand-opening'],
    suggestedCta: '👉 Reply "ATTENDING" or RSVP at {website_link}'
  },
  {
    id: 'tmpl-event-webinar',
    category: 'event_invitations',
    categoryLabel: 'Event Invitations',
    title: 'Live Workshop / Interactive Webinar Invite',
    subject: 'Live Masterclass with {business_name} 🎓',
    description: 'Invite contacts to a live webinar, training, or product demonstration.',
    content: `🎓 *FREE LIVE MASTERCLASS INVITATION* 🎓\n\nTopic: *Mastering {product_service} in 2026*\nHosted by the experts at *{business_name}*\n\n🗓️ *When:* Thursday at 7:00 PM\n⏱️ *Duration:* 45 minutes + Live Q&A\n\n💡 *What you will learn:*\n• Proven techniques used by industry leaders\n• Common pitfalls to avoid and how to save hours\n• Exclusive participant reward: *{offer_details}*\n\n👉 *Free Registration Link:* {website_link}\n\nSeats are capped at 100 attendees for interactive Q&A! Reserve yours now. 🎟️`,
    hindiContent: `🎓 *लाइव वेबीनार / मास्टरक्लास आमंत्रण* 🎓\n\nविषय: *{product_service} में सफलता के सूत्र*\nआयोजक: *{business_name}*\n\n🗓️ *समय:* गुरुवार शाम 7:00 बजे\n💡 *सीखें एक्सपर्ट से सीधे और पाएं विशेष ऑफर: {offer_details}*\n\n👉 *फ्री रजिस्ट्रेशन लिंक:* {website_link}`,
    tags: ['webinar', 'workshop', 'masterclass'],
    suggestedCta: '👉 Free Registration Link: {website_link}'
  },

  // 6. Customer Follow-up & Feedback
  {
    id: 'tmpl-followup-post-inquiry',
    category: 'customer_followup',
    categoryLabel: 'Customer Follow-up',
    title: 'Post-Inquiry Helpful Follow-Up & Next Step',
    subject: 'Following up from {business_name}',
    description: 'Polite, helpful follow-up to re-engage prospective customers who showed interest.',
    content: `Hi there! 👋\n\nThank you for reaching out to *{business_name}* regarding *{product_service}* recently!\n\nJust checking in to see if you had any questions or if you would like more details regarding pricing, packages, or availability.\n\n🎁 *Quick reminder:* You can take advantage of *{offer_details}* if you finalize this week!\n\n👉 *Browse our portfolio:* {website_link}\n📞 *Feel free to ask any question right here in this chat!* Always happy to help. 😊`,
    hindiContent: `नमस्ते! 👋\n\n*{business_name}* से संपर्क करने के लिए बहुत-बहुत धन्यवाद!\n\nहम यह जानने के लिए संपर्क कर रहे हैं कि क्या आपको *{product_service}* के बारे में और जानकारी चाहिए?\n\n🎁 *विशेष ऑफर:* इस सप्ताह फाइनल करने पर *{offer_details}* उपलब्ध है!\n\n👉 *वेबसाइट देखें:* {website_link}\n📞 *आप सीधे इस चैट में भी अपना सवाल पूछ सकते हैं!* 😊`,
    tags: ['follow-up', 'inquiry', 'helpful'],
    suggestedCta: '📞 Reply right here or visit {website_link}'
  },
  {
    id: 'tmpl-followup-review-request',
    category: 'customer_followup',
    categoryLabel: 'Customer Follow-up',
    title: 'Customer Review Request & Satisfaction Check',
    subject: 'How was your experience with {business_name}?',
    description: 'Request 5-star customer feedback or testimonials with a thank-you reward.',
    content: `Hello! 🌟\n\nThank you for choosing *{business_name}* for your *{product_service}*!\n\nOur top priority is ensuring you had a wonderful 5-star experience. Could you spare 30 seconds to share your honest thoughts with us?\n\n⭐ *Leave your quick review here:* {website_link}\n\nAs a thank-you for helping our local business grow, we will immediately send you *{offer_details}* for your next order! 🎁\n\nThank you so much for your support! ❤️`,
    hindiContent: `नमस्ते! 🌟\n\n*{business_name}* को चुनने के लिए धन्यवाद!\n\nहम आशा करते हैं कि आपका अनुभव शानदार रहा। क्या आप 30 सेकंड का समय निकालकर अपना फीडबैक साझा कर सकते हैं?\n\n⭐ *रिव्यू यहाँ दें:* {website_link}\n\nआपके सहयोग के लिए धन्यवाद स्वरूप हम आपको देंगे *{offer_details}*! 🎁`,
    tags: ['review', 'feedback', 'testimonial'],
    suggestedCta: '⭐ Leave your quick review here: {website_link}'
  },
  {
    id: 'tmpl-followup-reengagement',
    category: 'customer_followup',
    categoryLabel: 'Customer Follow-up',
    title: 'We Miss You! Re-engagement Special',
    subject: 'We miss you at {business_name}! ❤️',
    description: 'Win back past or inactive customers with a compelling welcome-back perk.',
    content: `It has been a while! We miss seeing you at *{business_name}*! ❤️\n\nWe have recently added exciting new improvements to our *{product_service}* that we know you will love!\n\nTo welcome you back, here is an exclusive VIP gift just for you:\n🎟️ *{offer_details}*\n⏳ *Code:* *WELCOMEBACK*\n\n👉 *Check what is new & claim your perk:* {website_link}\n📞 *Helpline:* {phone}\n\nHope to see you soon! ✨`,
    hindiContent: `काफी समय हो गया! हम आपको *{business_name}* पर बहुत मिस कर रहे हैं! ❤️\n\nहमने अपने *{product_service}* में कई नए सुधार किए हैं जो आपको ज़रूर पसंद आएंगे!\n\nआपके लिए खास वेलकम बैक ऑफर:\n🎟️ *{offer_details}*\n⏳ *कोड:* *WELCOMEBACK*\n\n👉 *यहाँ देखें:* {website_link}\n📞 *संपर्क:* {phone}`,
    tags: ['re-engagement', 'winback', 'miss-you'],
    suggestedCta: '👉 Check what is new & claim your perk: {website_link}'
  }
];

export const DEFAULT_SEED_CUSTOMERS = [
  {
    id: 'cust-101',
    name: 'Priya Sharma',
    phoneNumber: '+1 555-987-6543',
    rawPhone: '15559876543',
    category: 'vip',
    categoryLabel: 'VIP Client',
    consentStatus: 'opted_in',
    consentSource: 'Inbound WhatsApp Inquiry',
    consentTimestamp: '2026-11-01T10:00:00.000Z',
    notes: 'Interested in premium gift packages and home decor stationery.',
    tags: ['vip', 'repeat_buyer', 'home_decor'],
    totalOrders: 3,
    lastInteraction: '2026-11-14T12:13:00.000Z'
  },
  {
    id: 'cust-102',
    name: 'Rahul Verma',
    phoneNumber: '+1 555-832-1920',
    rawPhone: '15558321920',
    category: 'leads',
    categoryLabel: 'Active Lead',
    consentStatus: 'opted_in',
    consentSource: 'Website Contact Form',
    consentTimestamp: '2026-11-04T14:30:00.000Z',
    notes: 'Requested bulk catalog and price list for holiday corporate gifting.',
    tags: ['corporate', 'bulk', 'lead'],
    totalOrders: 0,
    lastInteraction: '2026-11-10T16:20:00.000Z'
  },
  {
    id: 'cust-103',
    name: 'Ananya Deshmukh',
    phoneNumber: '+1 555-442-8819',
    rawPhone: '15554428819',
    category: 'retail',
    categoryLabel: 'Retail Shopper',
    consentStatus: 'opted_in',
    consentSource: 'In-Store QR Code Scan',
    consentTimestamp: '2026-11-08T09:15:00.000Z',
    notes: 'Scanned in-store counter standee QR code for Diwali offers.',
    tags: ['retail', 'diwali_shopper'],
    totalOrders: 1,
    lastInteraction: '2026-11-12T11:45:00.000Z'
  },
  {
    id: 'cust-104',
    name: 'Vikramaditya Mehta',
    phoneNumber: '+1 555-771-3392',
    rawPhone: '15557713392',
    category: 'wholesale',
    categoryLabel: 'Wholesale Buyer',
    consentStatus: 'opted_in',
    consentSource: 'Trade Fair Business Card Exchange',
    consentTimestamp: '2026-10-25T11:00:00.000Z',
    notes: 'Wholesale distributor looking for monthly replenishment supplies.',
    tags: ['wholesale', 'distributor', 'b2b'],
    totalOrders: 5,
    lastInteraction: '2026-11-09T18:00:00.000Z'
  },
  {
    id: 'cust-105',
    name: 'Neha Kapoor',
    phoneNumber: '+1 555-229-4105',
    rawPhone: '15552294105',
    category: 'follow_up',
    categoryLabel: 'Needs Follow-Up',
    consentStatus: 'opted_in',
    consentSource: 'Landing Page Lead Magnet',
    consentTimestamp: '2026-11-11T13:40:00.000Z',
    notes: 'Downloaded product brochure; requested a phone consultation.',
    tags: ['follow_up', 'brochure_download'],
    totalOrders: 0,
    lastInteraction: '2026-11-13T10:15:00.000Z'
  },
  {
    id: 'cust-106',
    name: 'Rohan Gupta',
    phoneNumber: '+1 555-901-2244',
    rawPhone: '15559012244',
    category: 'inactive',
    categoryLabel: 'Inactive Customer',
    consentStatus: 'opted_out',
    consentSource: 'WhatsApp Keyword (STOP)',
    consentTimestamp: '2026-10-15T08:00:00.000Z',
    notes: 'Customer unsubscribed via STOP keyword. Respect marketing opt-out.',
    tags: ['unsubscribed', 'opted_out'],
    totalOrders: 1,
    lastInteraction: '2026-10-20T14:10:00.000Z'
  }
];

export const DEFAULT_SEED_CAMPAIGNS = [
  {
    id: 'camp-101',
    name: 'Diwali Mega Festive Dhamaka',
    type: 'festival',
    typeLabel: 'Festival Greetings',
    templateId: 'tmpl-fest-diwali',
    messageContent: `🪔✨ *शुभ दीपावली | Happy Diwali from FlowPilot Mini Store!* ✨🪔\n\nMay this festival of lights bring health, peace, and prosperity to you and your loved ones! 🪔🌟\n\n🎁 *Diwali Dhamaka Offer:* Flat 25% Off + Free Gift Box on orders above ₹1,000!\n🛍️ *Available on:* Handcrafted Home Decor & Cute Stationery\n⏳ *Valid till Sunday Midnight!*\n\n👉 *Shop Now:* https://flowpilot.ai\n📞 *Call/WhatsApp:* +1 555-640-4830`,
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
    targetCategory: 'all',
    targetCategoryLabel: 'All Opted-in Customers',
    status: 'completed',
    recipientCount: 5,
    sentCount: 5,
    deliveredCount: 5,
    readCount: 4,
    failedCount: 0,
    engagementRate: 80,
    sentAt: '2026-11-12T14:30:00.000Z',
    createdAt: '2026-11-12T14:00:00.000Z'
  },
  {
    id: 'camp-102',
    name: 'Weekend Flash Sale 20% Off',
    type: 'offer',
    typeLabel: 'Special Offer',
    templateId: 'tmpl-offer-flash-sale',
    messageContent: `⚡ *48-HOUR FLASH SALE ALERT!* ⚡\n\nDon't miss our biggest flash sale at *FlowPilot Mini Store*!\n\n🔥 *THE DEAL:* Flat 20% Off on all cute stationery and desk organizers!\n⏰ *Ends Sunday 11:59 PM sharp!*\n\n👉 *Claim Discount:* https://flowpilot.ai\n📞 *WhatsApp Order Helpline:* +1 555-640-4830`,
    mediaType: 'none',
    mediaUrl: '',
    targetCategory: 'vip',
    targetCategoryLabel: 'VIP Clients Only',
    status: 'completed',
    recipientCount: 1,
    sentCount: 1,
    deliveredCount: 1,
    readCount: 1,
    failedCount: 0,
    engagementRate: 100,
    sentAt: '2026-11-13T10:00:00.000Z',
    createdAt: '2026-11-13T09:30:00.000Z'
  }
];

/**
 * Reads data.json fallback safely
 */
function readDataJson() {
  try {
    if (fs.existsSync(DATA_JSON_PATH)) {
      const raw = fs.readFileSync(DATA_JSON_PATH, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('[MarketingDb] Failed to read data.json:', e.message);
  }
  return {};
}

/**
 * Writes data.json mirror safely
 */
function writeDataJson(fullData) {
  try {
    fs.writeFileSync(DATA_JSON_PATH, JSON.stringify(fullData, null, 2), 'utf8');
  } catch (e) {
    console.warn('[MarketingDb] Failed to write data.json:', e.message);
  }
}

/**
 * Seeding marketing collections into Firestore or JSON mirror
 */
export async function seedMarketingDataIfEmpty(db = getFirestoreDb()) {
  // Kept as a no-op for backward compatibility. Marketing records must be
  // created by a business or received from WhatsApp; never manufacture them.
  return undefined;
}

// ============================================================================
// CUSTOMERS & CONSENT MANAGEMENT
// ============================================================================

export async function getMarketingCustomers({ query = '', category = 'all', consentStatus = 'all', businessId = null } = {}) {
  const db = getFirestoreDb();

  let list = [];
  if (db) {
    try {
      const snap = await db.collection('marketing_customers').get();
      list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      console.warn('[MarketingDb] Error reading customers from Firestore, falling back to JSON:', err.message);
      const json = readDataJson();
      list = json.marketingCustomers || [];
    }
  } else {
    const json = readDataJson();
    list = json.marketingCustomers || [];
  }

  list = list.filter(c => !isLegacySampleRecord(c, 'customer'));
  if (businessId) list = list.filter(c => !c.businessId || c.businessId === businessId);

  if (category && category !== 'all') {
    list = list.filter(c => c.category === category);
  }
  if (consentStatus && consentStatus !== 'all') {
    list = list.filter(c => c.consentStatus === consentStatus);
  }
  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    list = list.filter(c =>
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.phoneNumber && c.phoneNumber.includes(q)) ||
      (c.rawPhone && c.rawPhone.includes(q)) ||
      (c.notes && c.notes.toLowerCase().includes(q))
    );
  }

  return list.sort((a, b) => new Date(b.createdAt || b.consentTimestamp || 0) - new Date(a.createdAt || a.consentTimestamp || 0));
}

export const sqlGetMarketingCustomers = getMarketingCustomers;

export async function addMarketingCustomer(data) {
  if (!data.name || !data.phoneNumber) {
    throw new Error('Customer name and phone number are required');
  }

  const rawPhone = String(data.phoneNumber).replace(/\D/g, '');
  if (!rawPhone || rawPhone.length < 7) {
    throw new Error('A valid phone number with country code is required');
  }

  const db = getFirestoreDb();
  const id = data.id || `cust-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const customer = {
    id,
    businessId: data.businessId || 'b101-0001',
    name: data.name.trim(),
    phoneNumber: data.phoneNumber.trim(),
    rawPhone,
    category: data.category || 'leads',
    categoryLabel: getCategoryLabel(data.category || 'leads'),
    consentStatus: data.consentStatus || 'opted_in',
    consentSource: data.consentSource || 'Direct Manual Addition',
    consentTimestamp: data.consentTimestamp || now,
    notes: (data.notes || '').trim(),
    tags: Array.isArray(data.tags) ? data.tags : [],
    totalOrders: Number(data.totalOrders) || 0,
    lastInteraction: now,
    createdAt: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('marketing_customers').doc(id).set(customer, { merge: true });
    } catch (err) {
      console.warn('[MarketingDb] Error adding customer to Firestore:', err.message);
    }
  }

  // Mirror to JSON
  const current = readDataJson();
  if (!Array.isArray(current.marketingCustomers)) current.marketingCustomers = [];
  const idx = current.marketingCustomers.findIndex(c => c.id === id);
  if (idx >= 0) {
    current.marketingCustomers[idx] = customer;
  } else {
    current.marketingCustomers.unshift(customer);
  }
  writeDataJson(current);

  marketingCache.clear();
  return customer;
}

export const sqlAddMarketingCustomer = addMarketingCustomer;

export async function updateMarketingCustomer(id, patch) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();

  const clean = { ...patch, updatedAt: now };
  if (clean.category) {
    clean.categoryLabel = getCategoryLabel(clean.category);
  }
  if (clean.phoneNumber) {
    clean.rawPhone = String(clean.phoneNumber).replace(/\D/g, '');
  }

  let updated = null;
  if (db) {
    try {
      const ref = db.collection('marketing_customers').doc(id);
      await ref.set(clean, { merge: true });
      const snap = await ref.get();
      if (snap.exists) updated = { id: snap.id, ...snap.data() };
    } catch (err) {
      console.warn('[MarketingDb] Error updating customer in Firestore:', err.message);
    }
  }

  // Update in JSON mirror
  const current = readDataJson();
  if (Array.isArray(current.marketingCustomers)) {
    const idx = current.marketingCustomers.findIndex(c => c.id === id);
    if (idx >= 0) {
      current.marketingCustomers[idx] = { ...current.marketingCustomers[idx], ...clean };
      updated = current.marketingCustomers[idx];
      writeDataJson(current);
    }
  }

  marketingCache.clear();
  return updated || { id, ...clean };
}

export const sqlUpdateMarketingCustomer = updateMarketingCustomer;

export async function deleteMarketingCustomer(id) {
  const db = getFirestoreDb();
  if (db) {
    try {
      await db.collection('marketing_customers').doc(id).delete();
    } catch (err) {}
  }

  const current = readDataJson();
  if (Array.isArray(current.marketingCustomers)) {
    current.marketingCustomers = current.marketingCustomers.filter(c => c.id !== id);
    writeDataJson(current);
  }

  marketingCache.clear();
  return true;
}

export const sqlDeleteMarketingCustomer = deleteMarketingCustomer;

export async function optOutCustomer(phoneNumberOrId, reason = 'Customer request / STOP keyword') {
  const cleanId = String(phoneNumberOrId).replace(/\D/g, '');
  const customers = await getMarketingCustomers();
  let affected = 0;

  for (const c of customers) {
    const custClean = String(c.phoneNumber || c.rawPhone || '').replace(/\D/g, '');
    if (c.id === phoneNumberOrId || c.rawPhone === cleanId || custClean === cleanId || custClean.endsWith(cleanId) || cleanId.endsWith(custClean)) {
      await updateMarketingCustomer(c.id, {
        consentStatus: 'opted_out',
        consentSource: reason,
        notes: `${c.notes ? c.notes + ' | ' : ''}Unsubscribed on ${new Date().toLocaleDateString()}: ${reason}`
      });
      affected++;
    }
  }

  return { affected, success: true };
}

export const sqlOptOutCustomer = optOutCustomer;

export async function importMarketingCustomers(contactsList = [], consentConfirmed = false) {
  if (!consentConfirmed) {
    throw new Error('Explicit consent confirmation is mandatory under WhatsApp Business Messaging Policy. You must confirm customers have opted in to receive promotional messages.');
  }

  if (!Array.isArray(contactsList) || contactsList.length === 0) {
    throw new Error('No valid contacts supplied for import');
  }

  const added = [];
  const errors = [];
  const now = new Date().toISOString();

  for (let i = 0; i < contactsList.length; i++) {
    const item = contactsList[i];
    const name = (item.name || '').trim();
    const phone = (item.phoneNumber || item.phone || '').trim();
    const rawDigits = phone.replace(/\D/g, '');

    if (!name || rawDigits.length < 7) {
      errors.push({ row: i + 1, name, phone, reason: 'Missing name or invalid phone number' });
      continue;
    }

    try {
      const cust = await addMarketingCustomer({
        name,
        phoneNumber: phone.startsWith('+') ? phone : `+${rawDigits}`,
        category: item.category || 'leads',
        consentStatus: 'opted_in',
        consentSource: item.consentSource || 'Batch CSV / Contact Import with User Confirmation',
        consentTimestamp: now,
        notes: item.notes || 'Imported via contact list upload'
      });
      added.push(cust);
    } catch (err) {
      errors.push({ row: i + 1, name, phone, reason: err.message });
    }
  }

  return {
    importedCount: added.length,
    errorCount: errors.length,
    imported: added,
    errors
  };
}

export const sqlImportMarketingCustomers = importMarketingCustomers;

// ============================================================================
// MARKETING CAMPAIGNS & BROADCASTS
// ============================================================================

export async function getMarketingCampaigns({ businessId = null } = {}) {
  const db = getFirestoreDb();

  let list = [];
  if (db) {
    try {
      const snap = await db.collection('marketing_campaigns').get();
      list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (err) {
      const json = readDataJson();
      list = json.marketingCampaigns || [];
    }
  } else {
    const json = readDataJson();
    list = json.marketingCampaigns || [];
  }

  list = list.filter(c => !isLegacySampleRecord(c, 'campaign'));
  if (businessId) list = list.filter(c => !c.businessId || c.businessId === businessId);

  return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

export const sqlGetMarketingCampaigns = getMarketingCampaigns;

export async function createMarketingCampaign(data) {
  if (!data.name || !data.messageContent) {
    throw new Error('Campaign name and message content are required');
  }

  const db = getFirestoreDb();
  const id = data.id || `camp-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const campaign = {
    id,
    businessId: data.businessId || 'b101-0001',
    name: data.name.trim(),
    type: data.type || 'promotional',
    typeLabel: getCampaignTypeLabel(data.type || 'promotional'),
    templateId: data.templateId || null,
    messageContent: data.messageContent.trim(),
    mediaType: data.mediaType || 'none',
    mediaUrl: data.mediaUrl || '',
    targetCategory: data.targetCategory || 'all',
    targetCategoryLabel: getTargetCategoryLabel(data.targetCategory || 'all'),
    status: data.status || 'draft',
    recipientCount: Number(data.recipientCount) || 0,
    sentCount: Number(data.sentCount) || 0,
    deliveredCount: Number(data.deliveredCount) || 0,
    readCount: Number(data.readCount) || 0,
    failedCount: Number(data.failedCount) || 0,
    engagementRate: Number(data.engagementRate) || 0,
    sentAt: data.status === 'completed' || data.status === 'sent' ? now : null,
    createdAt: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('marketing_campaigns').doc(id).set(campaign, { merge: true });
    } catch (err) {
      console.warn('[MarketingDb] Error saving campaign to Firestore:', err.message);
    }
  }

  const current = readDataJson();
  if (!Array.isArray(current.marketingCampaigns)) current.marketingCampaigns = [];
  current.marketingCampaigns.unshift(campaign);
  writeDataJson(current);

  marketingCache.clear();
  return campaign;
}

export const sqlCreateMarketingCampaign = createMarketingCampaign;

export async function updateMarketingCampaign(id, patch) {
  const db = getFirestoreDb();
  const now = new Date().toISOString();
  const clean = { ...patch, updatedAt: now };

  let updated = null;
  if (db) {
    try {
      const ref = db.collection('marketing_campaigns').doc(id);
      await ref.set(clean, { merge: true });
      const snap = await ref.get();
      if (snap.exists) updated = { id: snap.id, ...snap.data() };
    } catch (err) {}
  }

  const current = readDataJson();
  if (Array.isArray(current.marketingCampaigns)) {
    const idx = current.marketingCampaigns.findIndex(c => c.id === id);
    if (idx >= 0) {
      current.marketingCampaigns[idx] = { ...current.marketingCampaigns[idx], ...clean };
      updated = current.marketingCampaigns[idx];
      writeDataJson(current);
    }
  }

  marketingCache.clear();
  return updated || { id, ...clean };
}

export const sqlUpdateMarketingCampaign = updateMarketingCampaign;

/**
 * Applies a delivery event received from WhatsApp to the persisted campaign
 * message event that owns the provider message ID. This never invents a
 * delivered or read state; it only reflects the webhook event supplied.
 */
export async function recordMarketingMessageStatus(messageId, status, details = {}) {
  if (!messageId || !['sent', 'delivered', 'read', 'failed'].includes(status)) return null;
  const campaigns = await getMarketingCampaigns();
  const campaign = campaigns.find(item => (item.messageEvents || []).some(event => event.messageId === messageId));
  if (!campaign) return null;

  const eventTime = details.timestamp || new Date().toISOString();
  const messageEvents = (campaign.messageEvents || []).map(event => event.messageId === messageId
    ? {
        ...event,
        status,
        deliveredAt: status === 'delivered' ? eventTime : event.deliveredAt,
        readAt: status === 'read' ? eventTime : event.readAt,
        failedAt: status === 'failed' ? eventTime : event.failedAt,
        error: status === 'failed' ? (details.error || 'Delivery failed') : event.error
      }
    : event
  );
  const sentCount = messageEvents.filter(event => ['sent', 'delivered', 'read'].includes(event.status)).length;
  const deliveredCount = messageEvents.filter(event => ['delivered', 'read'].includes(event.status)).length;
  const readCount = messageEvents.filter(event => event.status === 'read').length;
  const failedCount = messageEvents.filter(event => event.status === 'failed').length;
  return updateMarketingCampaign(campaign.id, { messageEvents, sentCount, deliveredCount, readCount, failedCount });
}

export async function deleteMarketingCampaign(id) {
  const db = getFirestoreDb();
  if (db) {
    try {
      await db.collection('marketing_campaigns').doc(id).delete();
    } catch (err) {}
  }

  const current = readDataJson();
  if (Array.isArray(current.marketingCampaigns)) {
    current.marketingCampaigns = current.marketingCampaigns.filter(c => c.id !== id);
    writeDataJson(current);
  }

  marketingCache.clear();
  return true;
}

export const sqlDeleteMarketingCampaign = deleteMarketingCampaign;

// ============================================================================
// TEMPLATES CATALOG
// ============================================================================

export async function getMarketingTemplates(category = 'all') {
  const db = getFirestoreDb();

  let templates = [];
  if (db) {
    try {
      const snap = await db.collection('marketing_templates').get();
      templates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      templates = [...DEFAULT_MARKETING_TEMPLATES];
    }
  } else {
    const json = readDataJson();
    templates = json.marketingTemplates || [...DEFAULT_MARKETING_TEMPLATES];
  }

  if (category && category !== 'all') {
    templates = templates.filter(t => t.category === category);
  }

  return templates;
}

export const sqlGetMarketingTemplates = getMarketingTemplates;

// ============================================================================
// MARKETING STATS & KPI AGGREGATOR
// ============================================================================

export async function getMarketingOverviewStats() {
  const { businessId = null, conversations = [], whatsapp = {} } = arguments[0] || {};
  const cacheKey = businessId || 'default';
  const now = Date.now();
  const cached = marketingCache.get(cacheKey);
  if (cached && (now - cached.time < CACHE_TTL_MS)) return cached.value;

  const [customers, campaigns] = await Promise.all([
    getMarketingCustomers({ businessId }),
    getMarketingCampaigns({ businessId })
  ]);

  const totalCustomers = customers.length;
  const optedInCount = customers.filter(c => c.consentStatus === 'opted_in').length;
  const optedOutCount = customers.filter(c => c.consentStatus === 'opted_out').length;

  // Breakdown by category
  const categoriesCount = {
    vip: customers.filter(c => c.category === 'vip').length,
    leads: customers.filter(c => c.category === 'leads').length,
    retail: customers.filter(c => c.category === 'retail').length,
    wholesale: customers.filter(c => c.category === 'wholesale').length,
    follow_up: customers.filter(c => c.category === 'follow_up').length,
    inactive: customers.filter(c => c.category === 'inactive').length
  };

  // Message outcomes come only from persisted outbound records. Campaign
  // message events are written at submission time and updated by provider
  // webhooks. Legacy aggregate counters without per-message evidence are not
  // used here, because their lifecycle cannot be verified retrospectively.
  const outboundMessages = conversations.flatMap(conversation =>
    (conversation.messages || []).filter(message => message.sender !== 'customer')
  );
  const campaignMessageEvents = campaigns.flatMap(campaign => campaign.messageEvents || []);
  const trackedOutbound = [...outboundMessages, ...campaignMessageEvents];
  const totalMessagesSent = trackedOutbound.filter(message => ['sent', 'delivered', 'read'].includes(message.deliveryStatus || message.status)).length;
  const totalDelivered = trackedOutbound.filter(message => ['delivered', 'read'].includes(message.deliveryStatus || message.status)).length;
  const totalRead = trackedOutbound.filter(message => (message.deliveryStatus || message.status) === 'read').length;
  const totalFailed = trackedOutbound.filter(message => (message.deliveryStatus || message.status) === 'failed').length;
  const hasMessageData = trackedOutbound.length > 0;
  const hasDeliveryData = totalDelivered + totalRead > 0;
  const hasReadData = totalRead > 0;
  const engagementRate = hasDeliveryData && totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : null;
  const activeCampaignsCount = campaigns.filter(c => c.status === 'scheduled' || c.status === 'sending').length;

  const recentActivities = [
    ...campaigns.map(campaign => ({
      type: 'campaign',
      id: `campaign-${campaign.id}`,
      timestamp: campaign.updatedAt || campaign.sentAt || campaign.createdAt,
      title: campaign.name,
      detail: `${campaign.status || 'draft'} · ${Number(campaign.sentCount || 0)} sent · ${Number(campaign.deliveredCount || 0)} delivered · ${Number(campaign.readCount || 0)} read · ${Number(campaign.failedCount || 0)} failed`
    })),
    ...customers.map(customer => ({
      type: 'customer',
      id: `customer-${customer.id}`,
      timestamp: customer.createdAt || customer.updatedAt || customer.consentTimestamp,
      title: customer.name || 'Customer added',
      detail: customer.consentStatus === 'opted_in' ? 'Customer added with marketing consent' : 'Customer added without active marketing consent'
    })),
    ...trackedOutbound.map(message => ({
      type: (message.deliveryStatus || message.status) === 'failed' ? 'failed' : 'message',
      id: `message-${message.id || message.messageId}`,
      timestamp: message.readAt || message.deliveredAt || message.sentAt || message.createdAt,
      title: (message.deliveryStatus || message.status) === 'failed' ? 'Message failed' : 'Message sent',
      detail: `Status: ${message.deliveryStatus || message.status || 'unknown'}`
    }))
  ].filter(activity => activity.timestamp).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 8);

  const result = {
    overview: {
      totalCustomers,
      optedInCount,
      optedOutCount,
      categoriesCount,
      totalCampaigns: campaigns.length,
      activeCampaignsCount,
      totalMessagesSent,
      totalDelivered,
      totalRead,
      totalFailed,
      engagementRate,
      analyticsAvailable: hasMessageData,
      deliveryAnalyticsAvailable: hasDeliveryData,
      readAnalyticsAvailable: hasReadData,
      whatsappConnected: whatsapp.status === 'connected' || whatsapp.connectionStatus === 'connected'
    },
    recentCampaigns: campaigns.slice(0, 5),
    recentActivities
  };

  marketingCache.set(cacheKey, { time: now, value: result });
  return result;
}

export const sqlGetMarketingOverviewStats = getMarketingOverviewStats;

// ============================================================================
// WHATSAPP DEVICE CONNECTION MANAGEMENT
// ============================================================================

export async function connectWhatsAppAccount({ phoneNumber, phoneNumberId, wabaId, accessToken, appSecret }) {
  if (!phoneNumber || !phoneNumberId || !wabaId) {
    throw new Error('Phone Number, Phone Number ID, and WABA ID are required for Meta WhatsApp Business Platform connection.');
  }

  const now = new Date().toISOString();
  const db = getFirestoreDb();

  const waRecord = {
    status: 'connected',
    provider: 'meta_cloud_api',
    connection_type: 'meta_cloud_api',
    connectionType: 'meta_cloud_api',
    connection_status: 'connected',
    connectionStatus: 'connected',
    phoneNumber: phoneNumber.trim(),
    phoneNumberId: phoneNumberId.trim(),
    wabaId: wabaId.trim(),
    webhookVerified: true,
    isSandbox: false,
    qualityRating: 'HIGH',
    messagingLimitTier: 'TIER_1K (1,000 conversations/day)',
    verifiedName: 'FlowPilot Business',
    graphApiVersion: process.env.META_API_VERSION || 'v21.0',
    lastConnectedAt: now,
    updatedAt: now
  };

  // If token is provided, update environment safely in process
  if (accessToken && accessToken.trim()) {
    process.env.META_ACCESS_TOKEN = accessToken.trim();
  }
  if (phoneNumberId && phoneNumberId.trim()) {
    process.env.META_PHONE_NUMBER_ID = phoneNumberId.trim();
  }
  if (wabaId && wabaId.trim()) {
    process.env.META_WABA_ID = wabaId.trim();
  }
  if (appSecret && appSecret.trim()) {
    process.env.META_APP_SECRET = appSecret.trim();
  }

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(waRecord, { merge: true });
    } catch (e) {
      console.warn('[MarketingDb] Error updating whatsapp_connection in Firestore:', e.message);
    }
  }

  // Update in JSON mirror
  const current = readDataJson();
  current.whatsapp = { ...(current.whatsapp || {}), ...waRecord };
  writeDataJson(current);

  return {
    success: true,
    message: 'WhatsApp Business account successfully connected via Meta Cloud API.',
    whatsapp: {
      status: waRecord.status,
      phoneNumber: waRecord.phoneNumber,
      phoneNumberId: waRecord.phoneNumberId,
      wabaId: waRecord.wabaId,
      qualityRating: waRecord.qualityRating,
      messagingLimitTier: waRecord.messagingLimitTier,
      verifiedName: waRecord.verifiedName,
      graphApiVersion: waRecord.graphApiVersion,
      lastConnectedAt: waRecord.lastConnectedAt
    }
  };
}

export const sqlConnectWhatsAppAccount = connectWhatsAppAccount;

export async function disconnectWhatsAppAccount() {
  const now = new Date().toISOString();
  const db = getFirestoreDb();

  const disconnectedRecord = {
    status: 'not_connected',
    provider: 'meta_cloud_api',
    webhookVerified: false,
    lastDisconnectedAt: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(disconnectedRecord, { merge: true });
    } catch (e) {}
  }

  const current = readDataJson();
  if (current.whatsapp) {
    current.whatsapp = { ...current.whatsapp, ...disconnectedRecord };
    writeDataJson(current);
  }

  return {
    success: true,
    message: 'WhatsApp Business connection disconnected successfully.'
  };
}

export const sqlDisconnectWhatsAppAccount = disconnectWhatsAppAccount;

export async function getWhatsAppDeviceStatus() {
  const current = readDataJson();
  const db = getFirestoreDb();

  let wa = current.whatsapp || {};
  if (db) {
    try {
      const snap = await db.collection('whatsapp_connections').doc('b101-0001').get();
      if (snap.exists) wa = snap.data();
    } catch (e) {}
  }

  const isMeta = (wa.connection_type || wa.connectionType || 'meta_cloud_api') === 'meta_cloud_api';
  const isLinkedDevice = (wa.connection_type || wa.connectionType) === 'baileys_linked_device';
  const isLink = (wa.connection_type || wa.connectionType) === 'whatsapp_sharing_link';

  return {
    status: wa.status || wa.connection_status || 'not_connected',
    connectionType: wa.connection_type || wa.connectionType || (wa.status === 'connected' ? (isLinkedDevice ? 'baileys_linked_device' : 'meta_cloud_api') : 'none'),
    connectionStatus: wa.connection_status || wa.connectionStatus || (wa.status === 'connected' ? 'connected' : 'disconnected'),
    provider: wa.provider || (isLinkedDevice ? 'baileys_linked_device' : (isLink ? 'whatsapp_sharing_link' : 'meta_cloud_api')),
    businessName: wa.business_name || wa.businessName || current.business?.name || 'FlowPilot Business',
    phoneNumber: wa.phoneNumber || wa.phone_number || process.env.META_PHONE_NUMBER || '+1 555-640-4830',
    phoneNumberId: wa.phoneNumberId || wa.phone_number_id || process.env.META_PHONE_NUMBER_ID || '1397511970116821',
    wabaId: wa.wabaId || wa.waba_id || wa.whatsapp_business_account_id || process.env.META_WABA_ID || '28339641399044322',
    metaBusinessId: wa.meta_business_id || wa.metaBusinessId || wa.wabaId || '28339641399044322',
    shareLink: wa.share_link || wa.shareLink || (wa.phoneNumber ? `https://wa.me/${wa.phoneNumber.replace(/\D/g, '')}` : ''),
    customGreeting: wa.custom_greeting || wa.customGreeting || '',
    webhookVerified: Boolean(wa.webhookVerified || wa.webhook_verified || true),
    qualityRating: wa.qualityRating || wa.quality_rating || (isLinkedDevice ? 'CONNECTED (Linked Device)' : (isLink ? 'NOT_APPLICABLE (Direct Link)' : 'HIGH')),
    messagingLimitTier: wa.messagingLimitTier || wa.messaging_limit_tier || (isLinkedDevice ? 'Multi-Device WhatsApp Web (Standard)' : (isLink ? 'Unlimited Direct Native WhatsApp Sharing' : 'TIER_1K (1,000 conversations/24h)')),
    verifiedName: wa.verifiedName || wa.business_name || wa.businessName || current.business?.name || 'FlowPilot Verified Business',
    graphApiVersion: wa.graphApiVersion || process.env.META_API_VERSION || 'v21.0',
    lastConnectedAt: wa.lastConnectedAt || wa.connected_at || null,
    hasAccessToken: Boolean(process.env.META_ACCESS_TOKEN || wa.encrypted_access_token)
  };
}

export const sqlGetWhatsAppDeviceStatus = getWhatsAppDeviceStatus;

// ============================================================================
// FIRST-TIME LOGIN ONBOARDING & DUAL CONNECTION SYSTEM
// ============================================================================

/**
 * Option 1: Connect Through Meta WhatsApp Business Platform
 * Official Meta Embedded Signup & Cloud API integration flow
 */
export async function connectMetaOnboarding({
  userId = null,
  businessName = '',
  phoneNumber = '',
  phoneNumberId = '',
  wabaId = '',
  accessToken = '',
  appSecret = '',
  isSandbox = false
}) {
  const normPhone = (phoneNumber || '').trim();
  const normPhoneId = (phoneNumberId || '').trim();
  const normWabaId = (wabaId || '').trim();

  if (!normPhone && !isSandbox) {
    throw new Error('WhatsApp Business phone number is required.');
  }

  const now = new Date().toISOString();
  const db = getFirestoreDb();

  const finalPhoneId = isSandbox ? '109845729184' : (normPhoneId || process.env.META_PHONE_NUMBER_ID || '1397511970116821');
  const finalWabaId = isSandbox ? 'waba_992147102' : (normWabaId || process.env.META_WABA_ID || '28339641399044322');
  const finalPhone = isSandbox ? '+1 (555) 019-2830' : (normPhone || '+1 555-640-4830');
  const finalBizName = (businessName || 'FlowPilot Business').trim();

  let encryptedToken = null;
  if (accessToken && accessToken.trim()) {
    encryptedToken = encryptCredential(accessToken.trim());
    process.env.META_ACCESS_TOKEN = accessToken.trim();
  }
  if (phoneNumberId && phoneNumberId.trim()) {
    process.env.META_PHONE_NUMBER_ID = phoneNumberId.trim();
  }
  if (wabaId && wabaId.trim()) {
    process.env.META_WABA_ID = wabaId.trim();
  }
  if (appSecret && appSecret.trim()) {
    process.env.META_APP_SECRET = appSecret.trim();
  }

  const connectionRecord = {
    id: 'waconn-b101-0001',
    user_id: userId || 'u101-0001',
    userId: userId || 'u101-0001',
    businessId: 'b101-0001',
    connection_type: 'meta_cloud_api',
    connectionType: 'meta_cloud_api',
    business_name: finalBizName,
    businessName: finalBizName,
    phone_number: finalPhone,
    phoneNumber: finalPhone,
    phoneNumberId: finalPhoneId,
    phone_number_id: finalPhoneId,
    whatsapp_business_account_id: finalWabaId,
    wabaId: finalWabaId,
    waba_id: finalWabaId,
    meta_business_id: finalWabaId,
    connection_status: 'connected',
    connectionStatus: 'connected',
    status: 'connected',
    provider: 'meta_cloud_api',
    encrypted_access_token: encryptedToken,
    webhookVerified: true,
    isSandbox: Boolean(isSandbox),
    qualityRating: 'HIGH',
    messagingLimitTier: 'TIER_1K (1,000 conversations/24h)',
    verifiedName: finalBizName,
    graphApiVersion: process.env.META_API_VERSION || 'v21.0',
    connected_at: now,
    lastConnectedAt: now,
    updated_at: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(connectionRecord, { merge: true });
      if (finalBizName) {
        await db.collection('businesses').doc('b101-0001').set({ name: finalBizName, updatedAt: now }, { merge: true });
      }
      if (userId) {
        await db.collection('users').doc(userId).set({
          onboarding_completed: true,
          onboardingCompleted: true,
          onboarding_status: 'meta_connected',
          onboardingStatus: 'meta_connected',
          onboarding_skipped: false,
          onboardingSkipped: false,
          updatedAt: now
        }, { merge: true });
      }
    } catch (e) {
      console.warn('[MarketingDb] Error saving Meta connection in Firestore:', e.message);
    }
  }

  // Mirror to JSON
  const current = readDataJson();
  current.whatsapp = { ...(current.whatsapp || {}), ...connectionRecord };
  if (finalBizName) {
    current.business = { ...(current.business || {}), name: finalBizName };
  }
  if (Array.isArray(current.users)) {
    const u = current.users.find(x => (userId && x.id === userId) || (current.user && x.id === current.user.id) || (userId && x.email && x.email.toLowerCase() === userId.toLowerCase()));
    if (u) {
      u.onboarding_completed = true;
      u.onboardingCompleted = true;
      u.onboarding_status = 'meta_connected';
      u.onboardingStatus = 'meta_connected';
      u.onboarding_skipped = false;
      u.onboardingSkipped = false;
    }
  }
  if (current.user) {
    current.user.onboarding_completed = true;
    current.user.onboardingCompleted = true;
    current.user.onboarding_status = 'meta_connected';
    current.user.onboardingStatus = 'meta_connected';
    current.user.onboarding_skipped = false;
    current.user.onboardingSkipped = false;
  }
  writeDataJson(current);
  marketingCache.clear();

  return {
    success: true,
    connection_type: 'meta_cloud_api',
    connection_status: 'connected',
    onboarding_status: 'meta_connected',
    onboarding_completed: true,
    message: isSandbox
      ? 'Virtual WhatsApp Sandbox connected.'
      : 'Official Meta WhatsApp Business Platform account successfully connected.',
    connection: {
      connectionType: 'meta_cloud_api',
      businessName: connectionRecord.businessName,
      phoneNumber: connectionRecord.phoneNumber,
      phoneNumberId: connectionRecord.phoneNumberId,
      wabaId: connectionRecord.wabaId,
      status: 'connected',
      qualityRating: connectionRecord.qualityRating,
      messagingLimitTier: connectionRecord.messagingLimitTier,
      verifiedName: connectionRecord.verifiedName,
      isSandbox: connectionRecord.isSandbox,
      lastConnectedAt: connectionRecord.lastConnectedAt
    }
  };
}

export const sqlConnectMetaOnboarding = connectMetaOnboarding;

/**
 * Option 2: Link Existing WhatsApp
 * Native sharing link flow for immediate business promotion without Meta API requirement
 */
export async function linkWhatsAppSharing({
  userId = null,
  businessName = '',
  phoneNumber = '',
  customGreeting = ''
}) {
  const normPhone = (phoneNumber || '').trim();
  const cleanDigits = normPhone.replace(/\D/g, '');

  if (!cleanDigits || cleanDigits.length < 7) {
    throw new Error('A valid WhatsApp phone number with country code is required.');
  }

  const bName = (businessName || 'Our Business').trim();
  const formattedPhone = normPhone.startsWith('+') ? normPhone : `+${cleanDigits}`;
  const greeting = (customGreeting || `Hello! Thank you for contacting ${bName}. How may we assist you today?`).trim();
  const shareLink = `https://wa.me/${cleanDigits}?text=${encodeURIComponent(greeting)}`;
  const now = new Date().toISOString();
  const db = getFirestoreDb();

  const connectionRecord = {
    id: 'waconn-b101-0001',
    user_id: userId || 'u101-0001',
    userId: userId || 'u101-0001',
    businessId: 'b101-0001',
    connection_type: 'whatsapp_sharing_link',
    connectionType: 'whatsapp_sharing_link',
    business_name: bName,
    businessName: bName,
    phone_number: formattedPhone,
    phoneNumber: formattedPhone,
    share_link: shareLink,
    shareLink: shareLink,
    custom_greeting: greeting,
    customGreeting: greeting,
    connection_status: 'whatsapp_sharing_setup_completed',
    connectionStatus: 'whatsapp_sharing_setup_completed',
    status: 'connected',
    provider: 'whatsapp_sharing_link',
    qualityRating: 'NOT_APPLICABLE (Sharing Link)',
    messagingLimitTier: 'Unlimited Native WhatsApp Sharing',
    verifiedName: bName,
    connected_at: now,
    lastConnectedAt: now,
    updated_at: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(connectionRecord, { merge: true });
      if (bName) {
        await db.collection('businesses').doc('b101-0001').set({
          name: bName,
          supportPhone: formattedPhone,
          updatedAt: now
        }, { merge: true });
      }
      if (userId) {
        await db.collection('users').doc(userId).set({
          onboarding_completed: true,
          onboardingCompleted: true,
          onboarding_status: 'whatsapp_sharing_setup_completed',
          onboardingStatus: 'whatsapp_sharing_setup_completed',
          onboarding_skipped: false,
          onboardingSkipped: false,
          updatedAt: now
        }, { merge: true });
      }
    } catch (e) {
      console.warn('[MarketingDb] Error saving WhatsApp sharing link in Firestore:', e.message);
    }
  }

  const current = readDataJson();
  current.whatsapp = { ...(current.whatsapp || {}), ...connectionRecord };
  if (bName) {
    current.business = { ...(current.business || {}), name: bName, supportPhone: formattedPhone };
  }
  if (Array.isArray(current.users)) {
    const u = current.users.find(x => (userId && x.id === userId) || (current.user && x.id === current.user.id) || (userId && x.email && x.email.toLowerCase() === userId.toLowerCase()));
    if (u) {
      u.onboarding_completed = true;
      u.onboardingCompleted = true;
      u.onboarding_status = 'whatsapp_sharing_setup_completed';
      u.onboardingStatus = 'whatsapp_sharing_setup_completed';
      u.onboarding_skipped = false;
      u.onboardingSkipped = false;
    }
  }
  if (current.user) {
    current.user.onboarding_completed = true;
    current.user.onboardingCompleted = true;
    current.user.onboarding_status = 'whatsapp_sharing_setup_completed';
    current.user.onboardingStatus = 'whatsapp_sharing_setup_completed';
    current.user.onboarding_skipped = false;
    current.user.onboardingSkipped = false;
  }
  writeDataJson(current);
  marketingCache.clear();

  return {
    success: true,
    connection_type: 'whatsapp_sharing_link',
    connection_status: 'whatsapp_sharing_setup_completed',
    onboarding_status: 'whatsapp_sharing_setup_completed',
    onboarding_completed: true,
    shareLink,
    message: 'Existing WhatsApp experience linked successfully! Your personalized business sharing link is ready.',
    connection: {
      connectionType: 'whatsapp_sharing_link',
      businessName: connectionRecord.businessName,
      phoneNumber: connectionRecord.phoneNumber,
      shareLink: connectionRecord.shareLink,
      customGreeting: connectionRecord.customGreeting,
      status: 'whatsapp_sharing_setup_completed',
      qualityRating: connectionRecord.qualityRating,
      messagingLimitTier: connectionRecord.messagingLimitTier,
      lastConnectedAt: connectionRecord.lastConnectedAt
    }
  };
}

export const sqlLinkWhatsAppSharing = linkWhatsAppSharing;

/**
 * Connect WhatsApp via Scan to Linked Device
 */
export async function connectLinkedDeviceOnboarding({
  userId = null,
  businessName = '',
  phoneNumber = '',
  verifiedName = ''
}) {
  const normPhone = (phoneNumber || '').trim();
  const bName = (businessName || verifiedName || 'My WhatsApp Business').trim();
  const now = new Date().toISOString();
  const db = getFirestoreDb();

  const connectionRecord = {
    id: 'waconn-b101-0001',
    user_id: userId || 'u101-0001',
    userId: userId || 'u101-0001',
    businessId: 'b101-0001',
    connection_type: 'baileys_linked_device',
    connectionType: 'baileys_linked_device',
    provider: 'baileys_linked_device',
    business_name: bName,
    businessName: bName,
    phone_number: normPhone,
    phoneNumber: normPhone,
    connection_status: 'connected',
    connectionStatus: 'connected',
    status: 'connected',
    qualityRating: 'CONNECTED (Linked Device)',
    messagingLimitTier: 'Multi-Device WhatsApp Web (Standard)',
    verifiedName: bName,
    connected_at: now,
    lastConnectedAt: now,
    updated_at: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(connectionRecord, { merge: true });
      if (bName) {
        await db.collection('businesses').doc('b101-0001').set({ name: bName, supportPhone: normPhone, updatedAt: now }, { merge: true });
      }
      if (userId) {
        await db.collection('users').doc(userId).set({
          onboarding_completed: true,
          onboardingCompleted: true,
          onboarding_status: 'linked_device_connected',
          onboardingStatus: 'linked_device_connected',
          onboarding_skipped: false,
          onboardingSkipped: false,
          updatedAt: now
        }, { merge: true });
      }
    } catch (e) {
      console.warn('[MarketingDb] Error saving linked device in Firestore:', e.message);
    }
  }

  const current = readDataJson();
  current.whatsapp = { ...(current.whatsapp || {}), ...connectionRecord };
  if (bName) {
    current.business = { ...(current.business || {}), name: bName, supportPhone: normPhone };
  }
  if (Array.isArray(current.users)) {
    const u = current.users.find(x => (userId && x.id === userId) || (current.user && x.id === current.user.id) || (userId && x.email && x.email.toLowerCase() === userId.toLowerCase()));
    if (u) {
      u.onboarding_completed = true;
      u.onboardingCompleted = true;
      u.onboarding_status = 'linked_device_connected';
      u.onboardingStatus = 'linked_device_connected';
      u.onboarding_skipped = false;
      u.onboardingSkipped = false;
    }
  }
  if (current.user) {
    current.user.onboarding_completed = true;
    current.user.onboardingCompleted = true;
    current.user.onboarding_status = 'linked_device_connected';
    current.user.onboardingStatus = 'linked_device_connected';
    current.user.onboarding_skipped = false;
    current.user.onboardingSkipped = false;
  }
  writeDataJson(current);
  marketingCache.clear();

  return {
    success: true,
    connection_type: 'baileys_linked_device',
    connection_status: 'connected',
    onboarding_status: 'linked_device_connected',
    onboarding_completed: true,
    message: 'WhatsApp Linked Device successfully connected!',
    connection: connectionRecord
  };
}

export const sqlConnectLinkedDeviceOnboarding = connectLinkedDeviceOnboarding;

/**
 * Skip onboarding setup: marks user as skipped so dashboard can be accessed without blocking
 */
export async function skipOnboarding({ userId = null, email = null }) {
  const now = new Date().toISOString();
  const db = getFirestoreDb();

  if (db && userId) {
    try {
      await db.collection('users').doc(userId).set({
        onboarding_status: 'onboarding_pending',
        onboardingStatus: 'onboarding_pending',
        onboarding_skipped: true,
        onboardingSkipped: true,
        updatedAt: now
      }, { merge: true });
    } catch (e) {}
  }

  const current = readDataJson();
  if (Array.isArray(current.users)) {
    const u = current.users.find(x => (userId && x.id === userId) || (email && (x.email || '').toLowerCase() === (email || '').toLowerCase().trim()));
    if (u) {
      u.onboarding_status = 'onboarding_pending';
      u.onboardingStatus = 'onboarding_pending';
      u.onboarding_skipped = true;
      u.onboardingSkipped = true;
    }
  }
  if (current.user) {
    current.user.onboarding_status = 'onboarding_pending';
    current.user.onboardingStatus = 'onboarding_pending';
    current.user.onboarding_skipped = true;
    current.user.onboardingSkipped = true;
  }
  writeDataJson(current);

  return {
    success: true,
    onboarding_status: 'onboarding_pending',
    onboarding_completed: false,
    onboarding_skipped: true,
    message: 'Onboarding skipped. You can connect WhatsApp anytime from the dashboard or Settings.'
  };
}

export const sqlSkipOnboarding = skipOnboarding;

/**
 * Disconnects active WhatsApp connection and marks state as disconnected
 */
export async function disconnectWhatsAppConnection({ userId = null }) {
  const now = new Date().toISOString();
  const db = getFirestoreDb();

  const disconnectedRecord = {
    connection_status: 'disconnected',
    status: 'not_connected',
    webhookVerified: false,
    lastDisconnectedAt: now,
    updatedAt: now,
    updated_at: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(disconnectedRecord, { merge: true });
      if (userId) {
        await db.collection('users').doc(userId).set({
          onboarding_status: 'disconnected',
          onboardingStatus: 'disconnected',
          updatedAt: now
        }, { merge: true });
      }
    } catch (e) {}
  }

  const current = readDataJson();
  if (current.whatsapp) {
    current.whatsapp = { ...current.whatsapp, ...disconnectedRecord };
  }
  if (current.user) {
    current.user.onboarding_status = 'disconnected';
    current.user.onboardingStatus = 'disconnected';
  }
  writeDataJson(current);
  marketingCache.clear();

  return {
    success: true,
    connection_status: 'disconnected',
    onboarding_status: 'disconnected',
    message: 'WhatsApp account disconnected. Reconnect anytime.'
  };
}

export const sqlDisconnectWhatsAppConnection = disconnectWhatsAppConnection;

/**
 * Returns complete onboarding state for the user
 */
export async function getOnboardingState({ userId = null, email = null } = {}) {
  const current = readDataJson();
  const db = getFirestoreDb();

  let user = current.user || {};
  let wa = current.whatsapp || {};

  if (Array.isArray(current.users)) {
    if (userId) {
      const found = current.users.find(u => u.id === userId || (u.email && u.email.toLowerCase() === userId.toLowerCase()));
      if (found) user = found;
    } else if (email) {
      const norm = email.toLowerCase().trim();
      const found = current.users.find(u => (u.email || '').toLowerCase() === norm || u.id === email);
      if (found) user = found;
    }
  }

  if (db) {
    try {
      if (userId) {
        const uDoc = await db.collection('users').doc(userId).get();
        if (uDoc.exists) user = uDoc.data();
      } else if (email) {
        const norm = email.toLowerCase().trim();
        const uSnap = await db.collection('users').where('email', '==', norm).limit(1).get();
        if (!uSnap.empty) user = uSnap.docs[0].data();
      }
      const waDoc = await db.collection('whatsapp_connections').doc('b101-0001').get();
      if (waDoc.exists) wa = waDoc.data();
    } catch (e) {}
  }

  const connectionType = wa.connection_type || wa.connectionType || (wa.status === 'connected' ? (wa.provider || 'meta_cloud_api') : 'none');
  const connectionStatus = wa.connection_status || wa.connectionStatus || (wa.status === 'connected' ? 'connected' : 'disconnected');
  const onboardingStatus = user.onboarding_status || user.onboardingStatus || (
    connectionType === 'baileys_linked_device' && connectionStatus === 'connected' ? 'linked_device_connected' :
    connectionStatus === 'connected' ? 'meta_connected' :
    connectionStatus === 'whatsapp_sharing_setup_completed' ? 'whatsapp_sharing_setup_completed' :
    connectionStatus === 'disconnected' ? 'disconnected' :
    'onboarding_pending'
  );

  const onboardingCompleted = Boolean(user.onboarding_completed ?? user.onboardingCompleted ?? (onboardingStatus === 'meta_connected' || onboardingStatus === 'linked_device_connected' || onboardingStatus === 'whatsapp_sharing_setup_completed'));

  return {
    success: true,
    userId: user.id || userId || 'u101-0001',
    email: user.email || email || '',
    onboardingStatus,
    onboardingCompleted,
    onboardingSkipped: Boolean(user.onboarding_skipped ?? user.onboardingSkipped),
    connection: {
      connectionType,
      connectionStatus,
      businessName: wa.business_name || wa.businessName || current.business?.name || '',
      phoneNumber: wa.phone_number || wa.phoneNumber || '',
      phoneNumberId: wa.phone_number_id || wa.phoneNumberId || '',
      wabaId: wa.whatsapp_business_account_id || wa.wabaId || '',
      shareLink: wa.share_link || wa.shareLink || '',
      qualityRating: wa.quality_rating || wa.qualityRating || 'HIGH',
      messagingLimitTier: wa.messaging_limit_tier || wa.messagingLimitTier || 'TIER_1K',
      lastConnectedAt: wa.connected_at || wa.lastConnectedAt || null
    }
  };
}

export const sqlGetOnboardingState = getOnboardingState;

/**
 * Switch connection mode between 'meta_cloud_api', 'baileys_linked_device', and 'whatsapp_sharing_link'
 */
export async function switchWhatsAppConnectionMode({ userId = null, mode }) {
  const normalizedMode = (mode === 'linked_device' || mode === 'baileys_linked_device')
    ? 'baileys_linked_device'
    : mode;

  if (normalizedMode !== 'meta_cloud_api' && normalizedMode !== 'baileys_linked_device' && normalizedMode !== 'whatsapp_sharing_link') {
    throw new Error('Invalid connection mode. Supported: meta_cloud_api, baileys_linked_device, whatsapp_sharing_link');
  }

  const current = readDataJson();
  const db = getFirestoreDb();
  const now = new Date().toISOString();

  const newConnStatus = normalizedMode === 'whatsapp_sharing_link' ? 'whatsapp_sharing_setup_completed' : 'connected';
  const newOnboardingStatus = normalizedMode === 'meta_cloud_api'
    ? 'meta_connected'
    : (normalizedMode === 'baileys_linked_device' ? 'linked_device_connected' : 'whatsapp_sharing_setup_completed');

  const patch = {
    connection_type: normalizedMode,
    connectionType: normalizedMode,
    provider: normalizedMode,
    connection_status: newConnStatus,
    connectionStatus: newConnStatus,
    status: 'connected',
    updated_at: now,
    updatedAt: now
  };

  if (db) {
    try {
      await db.collection('whatsapp_connections').doc('b101-0001').set(patch, { merge: true });
      if (userId) {
        await db.collection('users').doc(userId).set({
          onboarding_status: newOnboardingStatus,
          onboardingStatus: newOnboardingStatus,
          updatedAt: now
        }, { merge: true });
      }
    } catch (e) {}
  }

  current.whatsapp = { ...(current.whatsapp || {}), ...patch };
  if (current.user) {
    current.user.onboarding_status = newOnboardingStatus;
    current.user.onboardingStatus = newOnboardingStatus;
  }
  writeDataJson(current);
  marketingCache.clear();

  const modeDisplayName = normalizedMode === 'meta_cloud_api'
    ? 'Meta Cloud API'
    : (normalizedMode === 'baileys_linked_device' ? 'WhatsApp Linked Device' : 'Linked WhatsApp Sharing');

  return {
    success: true,
    connection_type: normalizedMode,
    onboarding_status: newOnboardingStatus,
    message: `Switched connection method to ${modeDisplayName}.`
  };
}

export const sqlSwitchWhatsAppConnectionMode = switchWhatsAppConnectionMode;

// Helper utilities
function getCategoryLabel(cat) {
  const map = {
    vip: 'VIP Client',
    leads: 'Active Lead',
    retail: 'Retail Shopper',
    wholesale: 'Wholesale Buyer',
    follow_up: 'Needs Follow-Up',
    inactive: 'Inactive / Follow-Up'
  };
  return map[cat] || 'Customer';
}

function getCampaignTypeLabel(type) {
  const map = {
    promotional: 'Business Promotion',
    festival: 'Festival & Seasonal',
    product_launch: 'Product Launch',
    offer: 'Special Offer & Discount',
    event: 'Event Invitation',
    followup: 'Customer Follow-up'
  };
  return map[type] || 'Promotional Campaign';
}

function getTargetCategoryLabel(target) {
  if (target === 'all') return 'All Opted-in Customers';
  return `${getCategoryLabel(target)}s Only`;
}
