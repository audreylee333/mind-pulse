# MindPulse - Daily Mood & Habit Tracker

## Overview
MindPulse is a daily mood/habit tracker with AI-powered personalized nudges. It tracks screen time, physical activity (steps, workouts), and sleep data through mock signals, then uses OpenAI to identify concerning patterns and provide gentle, encouraging lifestyle improvement suggestions. Features an AI wellness companion chatbot for conversational mood tracking.

## Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui components + Recharts for data visualization
- **Backend**: Express.js + PostgreSQL (Drizzle ORM) + OpenAI gpt-4o (Replit AI Integrations)
- **Database**: PostgreSQL with tables: users, mood_entries, daily_metrics, ai_nudges, chat_messages

## Key Features
- AI wellness companion chatbot (therapist-like) with text input, voice recording, and conversation starters
- Combined wellness score (0-100) computed from mood, energy, sleep, steps, screen time, workout
- Dashboard with "Today vs. Over Time Comparison" section and "Quick Daily Stats" sidebar
- Human-centered metric labels: "Getting Out & Moving", "Sleep Quality Score", "Time Away from Screens", "Body Movement"
- AI-powered nudge generation with behavioral interpretation (e.g., "you haven't left the house" not "steps dropped")
- Wellness Score trend chart showing holistic health over 14 days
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
- `client/src/pages/dashboard.tsx` - Main dashboard page with chatbot and wellness score
- `client/src/components/chatbot.tsx` - Floating wellness companion with text/voice input
- `client/src/components/today-summary.tsx` - Wellness score card + today's metrics with descriptive labels
- `client/src/components/metrics-charts.tsx` - Charts with wellness score trend, mood/energy, screen/sleep
- `client/src/components/` - UI components (mood-logger, nudge-panel, weekly-overview)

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

## Wellness Score Computation
- Mood: (mood / 5) * 100
- Energy: (energy / 5) * 100
- Sleep: (sleepHours / 8) * 100
- Steps: (steps / 10000) * 100
- Screen: inverted scale based on 3-7h range
- Workout: (workoutMinutes / 45) * 100
- Final score = average of available components (0-100)
- Labels: >=80 Thriving, >=60 Doing well, >=40 Mixed signals, >=20 Needs attention, <20 Concerning

## Data Pattern
- Days 1-12: Healthy baseline (mood 4-5, sleep 7-8h, steps 8-10k, screen 3.5-4.5h, workouts 25-45min)
- Days 13-14: Decline pattern (mood 2, sleep 5.2-5.8h, steps 3.2-4.1k, screen 6.5-7h, no workouts)

## Recent Changes
- 2026-02-14: Redesigned chatbot as wellness companion with therapist-like personality and conversation starters
- 2026-02-14: Added combined wellness score (0-100) with trend chart and holistic tracking
- 2026-02-14: Updated AI prompts for behavioral interpretation ("you haven't left the house" vs "steps dropped")
- 2026-02-14: Renamed dashboard sections with human-centered labels
- 2026-02-14: Added AI chatbot with text/voice input, server-side transcription, mood extraction
- 2026-02-14: Removed check-in page, dashboard is now the root route (/)
- 2026-02-14: Initial MVP implementation with full dashboard, mood logging, AI nudges
