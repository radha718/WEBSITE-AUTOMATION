# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Business owners and marketing managers who operate a single business account and need a simple, trustworthy view of their WhatsApp customers, campaigns, messages, and follow-up work.

## Product Purpose

FlowPilot AI helps businesses manage WhatsApp customer communication, marketing campaigns, AI-assisted replies, customer consent, and automation from one workspace. Success means a first-time business owner can understand their current WhatsApp activity and take the next useful action without interpreting fabricated or complex analytics.

## Positioning

FlowPilot combines customer consent records, WhatsApp Business delivery events, campaigns, and AI-assisted messaging in an operational dashboard that makes real message lifecycle data understandable to non-technical business owners.

## Operating Context

Users return to the dashboard during a business day to connect WhatsApp, add consented customers, compose messages, launch campaigns, review delivery outcomes, and respond to customer conversations.

## Capabilities and Constraints

- Preserve existing authentication, role permissions, persistent storage, and WhatsApp integration.
- A business account must only see its own customer, campaign, conversation, and message records.
- Metrics must come from persisted records and actual WhatsApp submission/webhook status events; empty records display as zero and unavailable analytics use explicit unavailable states.
- Marketing messages require explicit customer opt-in and opt-outs must be respected.
- Sent, delivered, read, and failed messages are distinct lifecycle states.

## Brand Commitments

The product is named FlowPilot AI. The dashboard should use plain language, a clean white base, restrained light-blue or teal accents, professional typography, and simple icons.

## Evidence on Hand

- Existing web application, Firebase/JSON persistence implementation, and WhatsApp service integrations in this repository.
- There are no approved customer benchmarks, engagement estimates, or other claims to fabricate.

## Product Principles

- Real operational data over decorative reporting.
- One screen, one clear next action.
- Customer consent and message status are visible and respected.
- Business data stays isolated by account.
- Explain unavailable information plainly instead of inferring it.
