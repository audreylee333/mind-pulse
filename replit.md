# MindPulse - Daily Mood & Habit Tracker

## Overview
MindPulse is a daily mood/habit tracker with AI-powered personalized nudges. It tracks screen time, physical activity (steps, workouts), and sleep data through mock signals, then uses OpenAI to identify concerning patterns and provide gentle, encouraging lifestyle improvement suggestions. Features an AI wellness companion chatbot for conversational mood tracking.

## Architecture
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui components + Recharts for data visualization
- **Backend**: Express.js + PostgreSQL (Drizzle ORM) + MiniMax M2.5 (chat/nudges/sentiment) + OpenAI Whisper (voice transcription)
- **Database**: PostgreSQL with tables: users, mood_entries, daily_metrics, ai_nudges, chat_messages, journal_entries, watchers

## Key Features
- AI wellness companion chatbot (therapist-like) with text input, voice recording, and conversation starters
- Combined wellness score (0-100) computed from mood, energy, sleep, steps, screen time, workout
- Dashboard with "Today vs. Over Time Comparison" section and "Quick Daily Stats" sidebar
- Human-centered metric labels: "Getting Out & Moving", "Sleep Quality Score", "Time Away from Screens", "Body Movement"
- AI-powered nudge generation with behavioral interpretation (e.g., "you haven't left the house" not "steps dropped")
- Wellness Score trend chart showing holistic health over 21 days
- Chatbot extracts mood/energy data from natural language and updates today's entry
- Fallback nudge system compares recent 2-day data vs baseline for reliability
- Mock data showing 19 days healthy baseline + 2 days declining pattern

## Project Structure
- `shared/schema.ts` - Drizzle schemas and Zod validation
- `server/routes.ts` - API endpoints including AI chat and nudge generation
- `server/storage.ts` - Database storage layer (IStorage interface)
- `server/seed.ts` - Mock data: 12 days healthy baseline + 2 days decline
- `server/db.ts` - Database connection setup
- `client/src/App.tsx` - Routing: / (home landing), /dashboard (My Trends), /journal (Journal), /watchers (Watchers), /account (Account)
- `client/src/pages/home.tsx` - Landing page with hero section and feature cards
- `client/src/pages/dashboard.tsx` - Main dashboard page with chatbot and wellness score
- `client/src/pages/journal.tsx` - Personal journal with AI sentiment analysis and recent entries
- `client/src/pages/watchers.tsx` - Watcher Network page for inviting trusted contacts
- `client/src/pages/account.tsx` - Account settings page with profile and preferences
- `client/src/components/top-nav.tsx` - Sticky top navigation bar with My Trends, Journal, Watchers tabs
- `client/src/components/chatbot.tsx` - Floating wellness companion with text/voice input
- `client/src/components/today-summary.tsx` - Wellness score card + today's metrics with descriptive labels
- `client/src/components/metrics-charts.tsx` - Animated charts with icon headers, wellness score trend, mood/energy, sleep, screen time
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
- GET `/api/journal` - Get all journal entries (newest first)
- POST `/api/journal` - Create journal entry with AI sentiment analysis (POSITIVE/NEGATIVE/NEUTRAL/MIXED)
- GET `/api/watchers` - Get all watchers
- POST `/api/watchers` - Invite a watcher by email
- DELETE `/api/watchers/:id` - Remove a watcher

## Wellness Score Computation
- Mood: (mood / 5) * 100
- Energy: (energy / 5) * 100
- Sleep: (sleepHours / 8) * 100
- Steps: (steps / 10000) * 100
- Screen: inverted scale based on 3-7h range
- Workout: (workoutMinutes / 45) * 100
- Final score = average of available components (0-100)
- Labels: >=80 Thriving, >=60 Doing well, >=40 Mixed signals, >=20 Needs attention, <20 Concerning

## Deviation Detection Algorithm
- **Personal Baseline**: Computed from stable window (days 9-20), includes mean and standard deviation per metric
- **Recent Average**: Last 3 days of data
- **Delta Detection**: Compares recent vs baseline using both percentage change and sigma (standard deviations)
- **Severity Levels**: Within 1 sigma = normal fluctuation, 1-2 sigma = early deviation, beyond 2 sigma = significant departure
- **Context-Aware Messaging**: Always references user's personal numbers ("YOUR usual X to Y"), never absolute targets
- **Fallback System**: If AI fails, uses pre-computed deviations with thresholds (sleep drop > 1h or 1.5 sigma, steps drop > 40% or 1.5 sigma, screen increase > 30% or 1.5 sigma)

## Data Pattern (3 Phases)
- **Baseline (Days 20-9)**: Stable with natural ±10-15% daily variation, weekday/weekend differences, 1-2 outlier days (mood 3-5, sleep 6.2-8.2h, steps 6.8-10.1k, screen 215-300min, workouts 0-45min)
- **Phase 1 - Deviation Detection (Days 8-4)**: Gradual decline from personal baseline (screen +30-50%, steps -40-60%, workout drops, sleep -15-25%, mood/energy -1-2 points)
- **Phase 2 - Significant Deviation (Days 3-0)**: Clear departure, outside 2 standard deviations, multiple metrics simultaneously, persisting 3+ days (steps 2-3.2k, screen 400-450min, sleep 4.5-5.2h, mood 1-2)

## Recent Changes
- 2026-02-14: Major UI redesign - Sentinell-inspired blue/indigo color theme, landing page, top navigation bar, account page, multi-page routing
- 2026-02-14: Implemented deviation detection algorithm with personal baseline, sigma thresholds, and phased seed data
- 2026-02-14: Redesigned chatbot as wellness companion with therapist-like personality and conversation starters
- 2026-02-14: Added combined wellness score (0-100) with trend chart and holistic tracking
- 2026-02-14: Updated AI prompts for behavioral interpretation ("you haven't left the house" vs "steps dropped")
- 2026-02-14: Renamed dashboard sections with human-centered labels
- 2026-02-14: Added AI chatbot with text/voice input, server-side transcription, mood extraction
- 2026-02-14: Removed check-in page, dashboard is now the root route (/)
- 2026-02-14: Initial MVP implementation with full dashboard, mood logging, AI nudges
