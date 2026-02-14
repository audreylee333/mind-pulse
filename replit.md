# MindPulse - Daily Mood & Habit Tracker

## Overview
MindPulse is a daily mood/habit tracker with AI-powered personalized nudges. It tracks screen time, physical activity (steps, workouts), and sleep data through mock signals, then uses OpenAI to identify concerning patterns and provide gentle, encouraging lifestyle improvement suggestions. Features an AI chatbot for conversational mood tracking.

## Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui components + Recharts for data visualization
- **Backend**: Express.js + PostgreSQL (Drizzle ORM) + OpenAI gpt-4o (Replit AI Integrations)
- **Database**: PostgreSQL with tables: users, mood_entries, daily_metrics, ai_nudges, chat_messages

## Key Features
- AI chatbot for conversational mood tracking with text input and voice recording
- Dashboard with trend charts for all health metrics
- Weekly overview with 7-day visual summary and averages
- AI-powered nudge generation with warm, conversational tone and trend-aware analysis
- Chatbot extracts mood/energy data from natural language and updates today's entry
- Fallback nudge system compares recent 2-day data vs baseline for reliability
- Mock data showing 12 days healthy baseline + 2 days declining pattern

## Project Structure
- `shared/schema.ts` - Drizzle schemas and Zod validation
- `server/routes.ts` - API endpoints including AI chat and nudge generation
- `server/storage.ts` - Database storage layer (IStorage interface)
- `server/seed.ts` - Mock data: 12 days healthy baseline + 2 days decline
- `server/db.ts` - Database connection setup
- `client/src/App.tsx` - Routing: / (dashboard)
- `client/src/pages/dashboard.tsx` - Main dashboard page with chatbot
- `client/src/components/chatbot.tsx` - Floating AI chatbot with text/voice input
- `client/src/components/` - UI components (mood-logger, nudge-panel, metrics-charts, today-summary, weekly-overview)

## API Endpoints
- GET/POST `/api/mood-entries` - Mood entry CRUD
- GET `/api/mood-entries/:date` - Get mood by date
- GET/POST `/api/metrics` - Daily metrics CRUD
- GET `/api/metrics/:date` - Get metrics by date
- GET `/api/nudges` - Get all AI nudges
- PATCH `/api/nudges/:id/dismiss` - Dismiss a nudge
- POST `/api/nudges/generate` - Generate AI insights from recent data
- GET `/api/chat` - Get chat message history
- POST `/api/chat` - Send message, get AI response (extracts mood data)
- DELETE `/api/chat` - Clear chat history
- POST `/api/chat/transcribe` - Server-side voice transcription via Whisper

## Data Pattern
- Days 1-12: Healthy baseline (mood 4-5, sleep 7-8h, steps 8-10k, screen 3.5-4.5h, workouts 25-45min)
- Days 13-14: Decline pattern (mood 2, sleep 5.2-5.8h, steps 3.2-4.1k, screen 6.5-7h, no workouts)

## Recent Changes
- 2026-02-14: Added AI chatbot with text/voice input, server-side transcription, mood extraction
- 2026-02-14: Removed check-in page, dashboard is now the root route (/)
- 2026-02-14: Switched AI model from gpt-5 to gpt-4o for better conversational responses
- 2026-02-14: Added chat_messages table and chat API endpoints
- 2026-02-14: Rewrote seed data for clear baseline + decline narrative
- 2026-02-14: Rewrote AI prompt for warm, encouraging, trend-aware nudges
- 2026-02-14: Initial MVP implementation with full dashboard, mood logging, AI nudges
