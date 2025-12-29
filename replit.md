# Pat - Gold Standard Voice Persona

## Overview

Pat is a real-time AI voice assistant designed to deliver human-like conversational experiences. The application combines OpenAI's Realtime API for full-duplex voice interaction with Gemini-powered web search capabilities. The system emphasizes natural speech patterns, emotional intelligence, and contextual awareness to create an engaging and empathetic voice persona.

## Recent Changes (Dec 2024)

- **Personality Upgrade**: Pat now has a distinct personality - "a brilliant, curious friend" rather than a generic assistant
- **Learning Style Detection**: VAK (Visual/Auditory/Kinesthetic) detection from user language patterns
- **Dynamic Greetings**: Time-aware greetings (morning/afternoon/evening/night) that sound natural
- **Visitor Tracking**: Persistent profiles via localStorage visitor ID for learning preferences
- **Temperature**: Increased from 0.7 to 0.8 for more natural variation
- **Voice Speed**: Changed from 1.3x to 1.2x for better natural delivery
- **Emotional Modulation**: Detailed voice instructions for enthusiastic/empathetic/teaching modes

The architecture follows a multi-stage processing pipeline: Brain (LLM reasoning) → Director (prosody planning) → Actor (SSML generation) for text-based responses, while also supporting real-time voice streaming for low-latency conversational interactions.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React 18 with TypeScript
- Vite for build tooling and development server
- Tailwind CSS v4 with custom theme system
- shadcn/ui component library (New York style)
- TanStack Query for server state management
- Wouter for client-side routing

**Design System:**
- Custom "Timeless Modern" palette with deep charcoal background and warm gold accents
- Typography hierarchy using Inter (sans), Plus Jakarta Sans (display), and Lora (serif)
- Fully responsive with mobile-first approach
- Dark theme optimized for voice interaction contexts

**Audio Processing:**
- AudioWorklet-based microphone capture (`audio-processor.js`)
- Real-time PCM16 conversion at 24kHz sample rate
- Low-latency streaming via WebSocket to backend
- Chunked audio transmission (100ms buffers)

### Backend Architecture

**Core Framework:**
- Express.js server with TypeScript
- HTTP server wrapped for WebSocket upgrade support
- ESBuild bundling for production with selective dependency bundling

**Voice Processing Pipeline:**

1. **Brain Module** (`server/lib/brain.ts`)
   - OpenAI GPT-4 integration for conversational intelligence
   - System prompt engineering for Pat's personality
   - Internet-aware with integrated web search context injection
   - Emotional state adaptation and tone matching

2. **Director Module** (`server/lib/director.ts`)
   - Converts raw LLM text into structured prosody instructions
   - Analyzes text for tone, pace, volume, emphasis
   - Segments sentences with dynamic pause calculations
   - Outputs JSON with style metadata and segment-level controls

3. **Actor Module** (`server/lib/actor.ts`)
   - Transforms Director JSON into SSML markup
   - Maps abstract prosody rules to concrete voice parameters
   - Generates production-ready speech synthesis instructions

**Real-Time Voice System:**

- **Realtime Session Manager** (`server/lib/realtime-session.ts`)
  - WebSocket connection to OpenAI Realtime API
  - Full-duplex audio streaming (simultaneous input/output)
  - Model: `gpt-4o-realtime-preview-2024-12-17`
  - Voice configuration with multiple persona options
  - Event-driven architecture for audio deltas and text transcripts

- **Tool Integration** (`server/lib/tool-handler.ts`)
  - OpenAI function calling support
  - Dynamic tool routing based on conversation context
  - Asynchronous tool execution with result streaming

**API Endpoints:**

- `POST /api/process-message` - Text-based conversation with multi-stage pipeline
- `POST /api/tts` - Direct text-to-speech with voice customization
- `GET /api/voices` - Available OpenAI voice profiles
- `GET/POST /api/persona` - User persona management
- `WS /realtime` - WebSocket endpoint for real-time voice sessions

**Session Management:**
- Conversation persistence with conversation/message tables
- User-specific persona settings (voice, speed, custom instructions)
- Message history tracking with director/actor metadata storage

### Data Storage

**Database:**
- PostgreSQL (via Neon serverless driver)
- Drizzle ORM for type-safe database access
- Schema-first design with Zod validation integration

**Schema Design:**

1. **users** - User authentication and identification
2. **conversations** - Conversation sessions with timestamps
3. **messages** - Individual messages with role, content, and processing metadata
   - Stores Director JSON output in `director_output` JSONB field
   - Stores Actor SSML in `ssml` text field
4. **persona_settings** - Per-user voice customization
   - System prompt overrides
   - Voice selection and speed preferences
   - Custom prosody instructions
   
5. **user_learning_profile** - VAK learning style tracking per visitor
   - Visual/Auditory/Kinesthetic scores (0-100)
   - Communication preferences (prefers examples, step-by-step, brevity)
   - Relationship tracking (new/familiar/regular) with conversation counts

**Migration Strategy:**
- Drizzle Kit for schema migrations
- Migration files in `/migrations` directory
- Push-based deployment with `db:push` command

### Agentic Tool System

**Web Search Integration:**
- Gemini API for real-time internet access
- Automatic query detection and routing
- Seamless context injection into OpenAI responses
- Tool definition follows OpenAI function calling spec

**Tool Registry:**
- Centralized tool definitions in `server/lib/tools.ts`
- Type-safe tool parameters with JSON schema
- Extensible architecture for adding new capabilities

**Execution Flow:**
1. OpenAI Realtime detects need for internet access
2. Function call event triggers tool handler
3. Gemini executes web search
4. Results injected as tool output
5. OpenAI incorporates results into natural response
6. User hears seamless, informed answer

## External Dependencies

### Primary AI Services

**OpenAI:**
- Realtime API for full-duplex voice interaction
- GPT-4o models for conversational intelligence
- Text-to-speech with multiple voice personas (nova, alloy, echo, fable, onyx, shimmer)
- Function calling for agentic tool integration
- API Key required: `OPENAI_API_KEY`

**Google Gemini:**
- Web search capability via generative AI API
- Real-time information retrieval
- Complementary to OpenAI (tools only, not conversational)
- API Key required: `GEMINI_API_KEY`

### Database Service

**Neon Postgres:**
- Serverless PostgreSQL hosting
- Connection via `@neondatabase/serverless` driver
- Environment variable: `DATABASE_URL`

### Infrastructure Dependencies

**Replit Platform:**
- Development environment with secrets management
- Production deployment and hosting
- Custom Vite plugins for Replit integration:
  - `@replit/vite-plugin-runtime-error-modal`
  - `@replit/vite-plugin-cartographer`
  - `@replit/vite-plugin-dev-banner`
- Meta image optimization plugin for OpenGraph tags

### UI Component Libraries

**Radix UI:**
- Comprehensive set of headless UI primitives
- 20+ component packages for accessible interactions
- Foundation for shadcn/ui components

**Additional Frontend:**
- `class-variance-authority` - Component variant management
- `cmdk` - Command palette interface
- `embla-carousel-react` - Carousel/slider functionality
- `lucide-react` - Icon library
- `date-fns` - Date manipulation utilities

### Session & Security

- `express-session` - Session management middleware
- `connect-pg-simple` - PostgreSQL session store
- Environment-based secrets management (no hardcoded keys)