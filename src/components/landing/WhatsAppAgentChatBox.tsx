import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TextMorph } from 'torph/react';
import { PikaIcon } from '@pikaicons/react';
import {
  ArrowUpIcon,
  CheckTickCircleIcon,
  MicOnIcon,
  PaperclipVerticalIcon,
  SparkleAi01Icon,
  WhatsappIcon,
} from '@pikaicons/core-free';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface PromptScenario {
  id: string;
  chipLabel: string;
  morphShortPrompt: string;
  prompt: string;
  thinkingLabel: string;
  recipientLabel: string;
  attachmentName?: string;
  replyBody: string;
  statusDelivered: string;
}

interface WhatsAppAgentChatBoxProps {
  lang: 'en' | 'hi';
  onConnectWhatsApp: () => void;
  activeScenarioTrigger?: string | null;
}

const SCENARIOS_EN: PromptScenario[] = [
  {
    id: 'admissions',
    chipLabel: 'Admissions inquiry',
    morphShortPrompt: 'send Grade 11 fees & tour slots',
    prompt: 'Send Grade 11 Science fee structure and Saturday campus tour slots to 28 new leads',
    thinkingLabel: 'Checking fee schedule & Saturday tour slots…',
    recipientLabel: '28 prospective families · Admissions Desk',
    attachmentName: 'Grade11_Fee_Schedule_2026.pdf',
    replyBody:
      'Hi! Grade 11 Science admissions are open through May 15. Annual tuition is ₹1,18,000 (quarterly plans available) and Saturday campus tours run at 10:30 AM and 2:00 PM. Reply 1 to reserve a slot.',
    statusDelivered: 'Sent to 28 leads in 1.1s',
  },
  {
    id: 'parent-updates',
    chipLabel: 'Parent update',
    morphShortPrompt: 'notify Batch B parents about Friday’s test',
    prompt: 'Notify Batch B parents about Friday’s physics mock test and 8:30 AM reporting time',
    thinkingLabel: 'Preparing parent broadcast for Batch B…',
    recipientLabel: '64 Batch B parents · Verified WhatsApp',
    replyBody:
      'Reminder for Batch B parents: The Physics Term-2 mock test is this Friday. Students should report by 8:30 AM with their ID card and calculator. Scorecards will be shared here by Monday 5 PM.',
    statusDelivered: 'Delivered to 64 parents',
  },
  {
    id: 'fee-followup',
    chipLabel: 'Fee follow-up',
    morphShortPrompt: 'share Term 2 fee links with 14 parents',
    prompt: 'Follow up with parents whose Term 2 installment is due this Friday with the payment link',
    thinkingLabel: 'Pulling pending Term 2 balances…',
    recipientLabel: '14 pending accounts · Auto Follow-up',
    replyBody:
      'Hello! A quick reminder that the Term 2 tuition installment is due this Friday, May 8. You can pay securely via UPI or card here—receipts are issued automatically on WhatsApp.',
    statusDelivered: 'Queued for 14 parents',
  },
];

const SCENARIOS_HI: PromptScenario[] = [
  {
    id: 'admissions',
    chipLabel: 'एडमिशन पूछताछ',
    morphShortPrompt: 'कक्षा 11 फीस और टूर स्लॉट भेजें',
    prompt: 'कक्षा 11 साइंस की फीस और शनिवार कैंपस टूर स्लॉट 28 नए अभिभावकों को भेजें',
    thinkingLabel: 'फीस विवरण और कैंपस टूर स्लॉट जांच रहे हैं…',
    recipientLabel: '28 नए अभिभावक · एडमिशन डेस्क',
    attachmentName: 'Grade11_Fee_Schedule_2026.pdf',
    replyBody:
      'नमस्ते! कक्षा 11 साइंस के एडमिशन 15 मई तक खुले हैं। वार्षिक शुल्क ₹1,18,000 है (तिमाही विकल्प उपलब्ध) और शनिवार को सुबह 10:30 व दोपहर 2:00 बजे कैंपस टूर होता है। स्लॉट बुक करने के लिए 1 लिखें।',
    statusDelivered: '28 अभिभावकों को 1.1s में भेजा गया',
  },
  {
    id: 'parent-updates',
    chipLabel: 'अभिभावक अपडेट',
    morphShortPrompt: 'बैच B अभिभावकों को टेस्ट सूचना भेजें',
    prompt: 'बैच B के अभिभावकों को शुक्रवार के फिजिक्स मॉक टेस्ट और सुबह 8:30 रिपोर्टिंग की सूचना भेजें',
    thinkingLabel: 'बैच B अभिभावक संदेश तैयार हो रहा है…',
    recipientLabel: '64 बैच B अभिभावक · वेरिफाइड व्हाट्सएप',
    replyBody:
      'बैच B अभिभावकों के लिए सूचना: इस शुक्रवार फिजिक्स टर्म-2 मॉक टेस्ट है। कृपया विद्यार्थियों को सुबह 8:30 बजे आईडी कार्ड के साथ भेजें। परिणाम सोमवार शाम 5 बजे यहीं साझा किए जाएंगे।',
    statusDelivered: '64 अभिभावकों को डिलीवर हुआ',
  },
  {
    id: 'fee-followup',
    chipLabel: 'फीस रिमाइंडर',
    morphShortPrompt: 'टर्म-2 फीस भुगतान लिंक भेजें',
    prompt: 'जिन अभिभावकों की टर्म-2 फीस इस शुक्रवार तक देय है उन्हें भुगतान लिंक भेजें',
    thinkingLabel: 'लंबित टर्म-2 फीस सूची जांच रहे हैं…',
    recipientLabel: '14 लंबित खाते · ऑटो फॉलो-अप',
    replyBody:
      'नमस्ते! याद दिलाना चाहते हैं कि टर्म-2 की फीस इस शुक्रवार, 8 मई तक जमा करनी है। आप यूपीआई या कार्ड से सुरक्षित भुगतान कर सकते हैं—रसीद तुरंत व्हाट्सएप पर मिल जाएगी।',
    statusDelivered: '14 अभिभावकों के लिए तैयार',
  },
];

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const WhatsAppAgentChatBox: React.FC<WhatsAppAgentChatBoxProps> = ({
  lang,
  onConnectWhatsApp,
  activeScenarioTrigger,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const scenarios = lang === 'hi' ? SCENARIOS_HI : SCENARIOS_EN;

  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [agentPhase, setAgentPhase] = useState<'idle' | 'thinking' | 'revealed'>('idle');
  const [activeResult, setActiveResult] = useState<PromptScenario | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const timerRef = useRef<number | null>(null);

  // Sync displayed result if user toggles EN/HI while an agent reply is open
  useEffect(() => {
    setActiveResult((prev) => {
      if (!prev || prev.id === 'custom') return prev;
      return scenarios.find((s) => s.id === prev.id) || prev;
    });
  }, [scenarios]);

  // Cycle Torph morphing prompt smoothly while user isn't typing and result tray is idle
  useEffect(() => {
    if (isFocused || inputValue.trim().length > 0 || agentPhase !== 'idle') return;
    const interval = window.setInterval(() => {
      setScenarioIdx((prev) => (prev + 1) % scenarios.length);
    }, 3400);
    return () => window.clearInterval(interval);
  }, [isFocused, inputValue, agentPhase, scenarios.length]);

  // Allow clicking the top announcement badge to jump straight to Parent Updates preview
  useEffect(() => {
    if (!activeScenarioTrigger) return;
    const targetIndex = scenarios.findIndex((s) => s.id === activeScenarioTrigger);
    if (targetIndex >= 0) {
      triggerScenarioRun(scenarios[targetIndex], targetIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScenarioTrigger]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const currentScenario = scenarios[scenarioIdx];

  const triggerScenarioRun = (scenario: PromptScenario, index?: number) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (typeof index === 'number') setScenarioIdx(index);
    setInputValue('');
    setIsFocused(false);
    setIsListening(false);
    setAttachedFile(scenario.attachmentName || null);
    setActiveResult(scenario);
    setAgentPhase('thinking');

    const thinkingDuration = prefersReducedMotion ? 160 : 540;
    timerRef.current = window.setTimeout(() => {
      setAgentPhase('revealed');
    }, thinkingDuration);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const customText = inputValue.trim();

    if (!customText) {
      triggerScenarioRun(currentScenario, scenarioIdx);
      return;
    }

    if (timerRef.current) window.clearTimeout(timerRef.current);
    setIsListening(false);

    const customResult: PromptScenario = {
      id: 'custom',
      chipLabel: lang === 'hi' ? 'कस्टम निर्देश' : 'Custom prompt',
      morphShortPrompt: customText,
      prompt: customText,
      thinkingLabel:
        lang === 'hi'
          ? 'व्हाट्सएप उत्तर तैयार हो रहा है…'
          : 'Drafting grounded WhatsApp reply…',
      recipientLabel:
        lang === 'hi'
          ? 'व्हाट्सएप बिजनेस एजेंट · इंस्टेंट ड्राफ्ट'
          : 'WhatsApp Business Agent · Instant Draft',
      attachmentName: attachedFile || undefined,
      replyBody:
        lang === 'hi'
          ? `नमस्ते! "${customText}" के संबंध में आपका संदेश तैयार है। सत्यापित संस्थान विवरण और टाइमिंग के साथ सभी चुने हुए अभिभावकों व विद्यार्थियों को तुरंत भेजने के लिए तैयार।`
          : `Ready to send on WhatsApp: "${customText}" — verified against your institute's admission calendar, fee sheet, and parent contact groups with automatic read-receipt tracking.`,
      statusDelivered:
        lang === 'hi' ? 'भेजने के लिए तैयार · 0.8s' : 'Ready to dispatch · 0.8s',
    };

    setActiveResult(customResult);
    setAgentPhase('thinking');
    timerRef.current = window.setTimeout(
      () => setAgentPhase('revealed'),
      prefersReducedMotion ? 160 : 520
    );
  };

  const handleAttachToggle = () => {
    setAttachedFile((prev) =>
      prev ? null : currentScenario.attachmentName || 'Admissions_Brochure_2026.pdf'
    );
  };

  const handleMicToggle = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }
    setIsListening(true);
    setIsFocused(true);
    const voicePrompt =
      lang === 'hi'
        ? 'क्या शनिवार सुबह 11 बजे कक्षा 9 एडमिशन काउंसलिंग के लिए स्लॉट खाली है?'
        : 'Send attendance summary to Grade 10 parents and confirm Saturday’s parent-teacher slots';
    window.setTimeout(() => {
      setInputValue(voicePrompt);
      setIsListening(false);
      textareaRef.current?.focus();
    }, 650);
  };

  const statusText =
    agentPhase === 'thinking'
      ? activeResult?.thinkingLabel ||
        (lang === 'hi' ? 'तैयार हो रहा है…' : 'Preparing WhatsApp message…')
      : agentPhase === 'revealed'
      ? activeResult?.statusDelivered ||
        (lang === 'hi' ? 'डिलीवर हुआ' : 'Delivered automatically')
      : isListening
      ? lang === 'hi'
        ? 'वॉइस नोट सुन रहे हैं…'
        : 'Listening to voice note…'
      : lang === 'hi'
      ? 'व्हाट्सएप एजेंट सक्रिय'
      : 'WhatsApp Agent ready';

  return (
    <div className="mx-auto w-full max-w-[660px]">
      {/* Kobra Systems floating surface: hairline ring-1 ring-black/10 + multi-layered depth shadow */}
      <div className="relative rounded-[24px] bg-white/[0.97] p-2 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_12px_32px_-8px_rgba(0,0,0,0.16),0_28px_64px_-16px_rgba(6,51,29,0.22)] ring-1 ring-black/10 backdrop-blur-xl">
        {/* Top micro-status strip inside floating composer */}
        <div className="flex items-center justify-between px-3.5 pb-2 pt-1.5 text-[12px]">
          <div className="flex min-w-0 items-center gap-2 text-neutral-600">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25D366]/15 text-[#128C4E] ring-1 ring-[#25D366]/25">
              <PikaIcon icon={WhatsappIcon} size={12} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="truncate font-medium tracking-[-0.01em] text-neutral-700">
              <TextMorph
                duration={320}
                ease="cubic-bezier(0.23, 1, 0.32, 1)"
                locale={lang}
                respectReducedMotion
              >
                {statusText}
              </TextMorph>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-neutral-400">
            <span
              className={`h-1.5 w-1.5 rounded-full transition-colors duration-200 ${
                agentPhase === 'thinking'
                  ? 'animate-pulse bg-amber-400'
                  : 'bg-[#25D366]'
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {lang === 'hi' ? 'ऑफिशियल क्लाउड API' : 'Meta Cloud API'}
            </span>
          </div>
        </div>

        {/* Concentric inner composer surface (24px outer - 8px padding = 16px inner) */}
        <form
          onSubmit={handleSubmit}
          className="rounded-[16px] bg-neutral-50/90 p-3 ring-1 ring-black/[0.07] transition-[box-shadow,background-color] duration-150 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#25D366]/35"
        >
          {/* Prompt Input Area with Torph (Lochie Axon) TextMorph continuity */}
          <div
            className="relative min-h-[72px] cursor-text px-1.5 py-1"
            onClick={() => textareaRef.current?.focus()}
          >
            {/* Morphing prompt overlay shown cleanly when textarea is empty */}
            {inputValue.length === 0 && !isFocused && (
              <div
                aria-hidden="true"
                className="pointer-events-none select-none overflow-hidden text-left text-[15px] font-normal leading-[1.55] tracking-[-0.01em] text-neutral-600 sm:text-[16px]"
              >
                <span className="text-neutral-400">
                  {lang === 'hi' ? 'व्हाट्सएप एजेंट से कहें: ' : 'Ask FlowPilot to '}
                </span>
                <span className="inline-block max-w-full align-top text-neutral-700">
                  <TextMorph
                    duration={420}
                    ease="cubic-bezier(0.23, 1, 0.32, 1)"
                    locale={lang}
                    respectReducedMotion
                  >
                    {currentScenario.morphShortPrompt}
                  </TextMorph>
                </span>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              rows={2}
              aria-label={
                lang === 'hi'
                  ? 'व्हाट्सएप एजेंट के लिए संदेश या निर्देश लिखें'
                  : 'Write a WhatsApp admissions or parent update prompt'
              }
              placeholder={
                isFocused
                  ? lang === 'hi'
                    ? 'एडमिशन उत्तर, फीस रिमाइंडर या अभिभावक अपडेट लिखें…'
                    : 'Type an admissions reply, fee reminder, or parent update…'
                  : ''
              }
              className={`w-full resize-none bg-transparent text-left text-[15px] leading-[1.55] tracking-[-0.01em] text-neutral-900 placeholder:text-neutral-400 focus:outline-none sm:text-[16px] ${
                inputValue.length === 0 && !isFocused
                  ? 'absolute inset-0 opacity-0'
                  : 'relative opacity-100'
              }`}
            />
          </div>

          {/* Optional Kobra attachment chip */}
          <AnimatePresence>
            {attachedFile && (
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 4, scale: 0.96 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96 }
                }
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="mt-2 flex items-center"
              >
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[12px] font-medium text-neutral-700 shadow-sm shadow-black/5 ring-1 ring-black/10">
                  <PikaIcon
                    icon={PaperclipVerticalIcon}
                    size={13}
                    strokeWidth={1.75}
                    className="text-[#16A34A]"
                    aria-hidden="true"
                  />
                  <span>{attachedFile}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    aria-label="Remove attachment"
                    className="ml-0.5 rounded px-1 text-neutral-400 transition-colors hover:text-neutral-700"
                  >
                    ×
                  </button>
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Composer Toolbar: Pikaicons Attach + Mic on left, Send CTA on right */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-2.5">
            <div className="flex items-center gap-1.5">
              {/* Attach Icon (Pikaicons) */}
              <button
                type="button"
                onClick={handleAttachToggle}
                title={lang === 'hi' ? 'ब्रोशर या फीस शीट जोड़ें' : 'Attach brochure or fee schedule'}
                aria-label={lang === 'hi' ? 'फ़ाइल संलग्न करें' : 'Attach file'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] shadow-sm shadow-black/5 ring-1 transition-[transform,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/50 ${
                  attachedFile
                    ? 'bg-[#25D366]/10 text-[#128C4E] ring-[#25D366]/30'
                    : 'bg-white text-neutral-600 ring-black/10 hover:bg-neutral-100 hover:text-neutral-900'
                }`}
              >
                <PikaIcon icon={PaperclipVerticalIcon} size={16} strokeWidth={1.65} aria-hidden="true" />
              </button>

              {/* Mic Icon (Pikaicons) */}
              <button
                type="button"
                onClick={handleMicToggle}
                title={lang === 'hi' ? 'वॉइस नोट रिकॉर्ड करें' : 'Dictate WhatsApp update'}
                aria-label={lang === 'hi' ? 'माइक चालू करें' : 'Voice input'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] shadow-sm shadow-black/5 ring-1 transition-[transform,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/50 ${
                  isListening
                    ? 'bg-[#25D366] text-white ring-[#16A34A]'
                    : 'bg-white text-neutral-600 ring-black/10 hover:bg-neutral-100 hover:text-neutral-900'
                }`}
              >
                <PikaIcon icon={MicOnIcon} size={16} strokeWidth={1.65} aria-hidden="true" />
              </button>

              {/* Quick scenario pills (desktop/tablet) */}
              <div className="ml-1 hidden items-center gap-1 sm:flex">
                {scenarios.map((scenario, idx) => {
                  const isActive =
                    (agentPhase !== 'idle' && activeResult?.id === scenario.id) ||
                    (agentPhase === 'idle' && scenarioIdx === idx && !inputValue);
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      onClick={() => triggerScenarioRun(scenario, idx)}
                      className={`rounded-full px-2.5 py-1 text-[12px] font-medium tracking-[-0.01em] transition-[transform,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/50 ${
                        isActive
                          ? 'bg-neutral-900 text-white shadow-sm shadow-black/10'
                          : 'bg-white text-neutral-600 ring-1 ring-black/10 hover:bg-neutral-100 hover:text-neutral-900'
                      }`}
                    >
                      {scenario.chipLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit / Preview button (Kobra layered shadow + WhatsApp brand green) */}
            <button
              type="submit"
              aria-label={lang === 'hi' ? 'व्हाट्सएप पूर्वावलोकन चलाएं' : 'Run WhatsApp preview'}
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-[#16A34A] px-3 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-[#128C4E] transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#128C4E] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-1"
            >
              <span>{lang === 'hi' ? 'प्रीव्यू' : 'Send'}</span>
              <PikaIcon icon={ArrowUpIcon} size={14} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Mobile scenario pills */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1.5 sm:hidden">
          {scenarios.map((scenario, idx) => (
            <button
              key={scenario.id}
              type="button"
              onClick={() => triggerScenarioRun(scenario, idx)}
              className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-700 ring-1 ring-black/[0.07] transition-transform duration-150 active:scale-[0.97]"
            >
              {scenario.chipLabel}
            </button>
          ))}
        </div>

        {/* Jakub Antalík's Agentic Thinking / Generation Reveal Tray */}
        <AnimatePresence mode="wait">
          {agentPhase === 'thinking' && activeResult && (
            <motion.div
              key="agent-thinking"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 6, filter: 'blur(4px)' }
              }
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -4, filter: 'blur(4px)' }
              }
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="mt-2 rounded-[16px] bg-neutral-950 px-4 py-3 text-left text-white ring-1 ring-black/10"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#25D366]/20 text-[#4ADE80]">
                  <PikaIcon icon={SparkleAi01Icon} size={12} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="agent-shimmer-text text-[13px] font-medium tracking-[-0.01em]">
                  {activeResult.thinkingLabel}
                </span>
              </div>
            </motion.div>
          )}

          {agentPhase === 'revealed' && activeResult && (
            <motion.div
              key={`agent-reply-${activeResult.id}-${activeResult.prompt.slice(0, 12)}`}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 8, scale: 0.985, filter: 'blur(6px)' }
              }
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.985, filter: 'blur(4px)' }
              }
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="mt-2 rounded-[16px] bg-[#F4FBF6] p-3.5 text-left ring-1 ring-[#16A34A]/20"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#128C4E]">
                <span className="inline-flex items-center gap-1.5">
                  <PikaIcon icon={CheckTickCircleIcon} size={14} strokeWidth={1.8} aria-hidden="true" />
                  <span>{activeResult.recipientLabel}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAgentPhase('idle')}
                  className="text-neutral-400 transition-colors hover:text-neutral-700"
                >
                  {lang === 'hi' ? 'बंद करें' : 'Clear'}
                </button>
              </div>

              <p className="text-[13.5px] leading-[1.58] text-neutral-800">
                {activeResult.replyBody}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#16A34A]/15 pt-2.5 text-[12px]">
                <span className="font-medium text-neutral-500">
                  {activeResult.statusDelivered}
                </span>
                <button
                  type="button"
                  onClick={onConnectWhatsApp}
                  className="inline-flex items-center gap-1 font-semibold text-[#128C4E] transition-colors hover:text-[#0B5D34]"
                >
                  <span>{lang === 'hi' ? 'अपना व्हाट्सएप जोड़ें →' : 'Launch on your WhatsApp →'}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
