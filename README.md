# Qwerty

Qwerty is a voice-first coding tutor. Hold the microphone button to ask a programming question, release it to send, and read or listen to the reply. Follow-up questions use the conversation context.

## Features

- Press-and-hold microphone recording with listening, processing and playback states.
- AssemblyAI speech recognition, language model responses and speech synthesis.
- Audio replay for assistant replies.
- Email/password and Google sign-in, account creation and guest sessions through Supabase Auth.
- Saved conversations for accounts, with a searchable archive, new topics and deletion of conversations or individual recordings.
- Guest conversations stay in the current session and are not saved to the database.
- Daily recording allowances of 5 for guests and 10 for accounts, resetting at midnight UTC. The interface shows the next reset in local time.
- Shared notifications and confirmation dialogs for relevant actions.

## Technology

Next.js App Router, React, TypeScript and Tailwind CSS provide the application. Motion handles interface animation, Lucide supplies icons, and Geist supplies fonts. Supabase provides authentication, PostgreSQL and object storage. AssemblyAI provides the three voice processing stages.

## Project structure

```text
app/                    App Router pages, layout, global styles and API routes
  api/                  Talk, quota, conversations and recording endpoints
components/
  app/                  Application shell
  auth/                 Authentication and profile UI
  conversation/        Transcript, archive and conversation controls
  layout/               Page header
  microphone/           Push-to-talk UI
  notifications/        Notification viewport
  quota/                Allowance display and reset time
  ui/                   Shared controls and dialogs
  voice/                Voice conversation composition
hooks/                  Voice recording and conversation state
lib/                    AssemblyAI, Supabase clients and notifications
public/                 Static visual assets
supabase/migrations/    Database and quota migrations
types/                  Shared conversation types
```

The page composes the authentication provider and application shell. The voice hook manages browser recording, playback and requests. Server route handlers coordinate the voice services and persistence. Shared controls live in `components/ui`, while feature-specific views stay with their feature. Global design tokens and styles live in `app/globals.css`.

## Configuration

Use a Supabase project with the database migrations and the `replylark-recordings` storage bucket configured. Enable the authentication methods you intend to use, including anonymous sign-ins for guests. Configure the site's URL and redirect URLs for your local and deployed origins. Google sign-in also requires a Google OAuth client configured in Supabase.

Create a local `.env` file alongside `package.json` with these variable names and your own values.

```dotenv
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
ASSEMBLY_API_KEY=
ASSEMBLY_VOICE_ID=
```

`SUPABASE_ANON_KEY` is supported as a fallback when the publishable key is absent. The AssemblyAI voice ID is required by the current implementation. Use an account with access to transcription, LLM Gateway and text-to-speech. These services may incur usage charges. Keep local configuration out of version control.

## Local development

Use Node.js 22 and npm.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Allow microphone access when prompted. Sign in or continue as a guest, then hold the microphone button while speaking and release it to send. Browser microphone access requires localhost or a secure origin.

The application uses a hosted Supabase project. Review and apply the SQL files in `supabase/migrations/` in order to your intended database through your normal migration process. Confirm the storage and authentication configuration before using the app. Database changes are not applied by the Next.js build.

## Development and validation

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run start
```

The production build compiles the app and checks TypeScript. Run `npm run start` after building to serve the production application locally.

## Request flow

1. The browser captures audio with MediaRecorder and sends it to `POST /api/talk` with the current conversation context.
2. The server checks the daily allowance, transcribes the audio, generates a reply and synthesizes speech through AssemblyAI.
3. For accounts, the server saves the conversation, recording metadata and audio in Supabase. Guests receive the reply without persistent conversation storage.
4. The browser displays the text and plays the audio. Saved audio can be replayed from the conversation.

Other route handlers provide the current allowance, list and delete conversations, load a conversation, delete a recording and retrieve saved reply audio.

## Deployment

Deploy as a Next.js application on a platform that supports the App Router and server route handlers. Configure the environment variables above in the deployment environment, build with `npm run build`, and serve with `npm run start` or the platform's Next.js runtime. Update Supabase authentication redirect settings for the deployed origin. Verify microphone capture, sign-in, guest access, saved conversations and playback on the deployed URL. A static-only export cannot run the API routes.
## Rights and disclaimer

© 2026 ByteGrad Sp. z o.o. All rights reserved.

Publishing this repository grants no additional rights or licenses to ByteGrad’s code or materials. No rights may be inferred from this demo beyond those provided by applicable law or [GitHub’s Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users). Third-party software and services remain subject to their own terms.

ByteGrad provides this demo “as is,” without warranties of any kind, including any guarantee of accuracy, security, availability, or fitness for a particular purpose. You are responsible for reviewing and testing the code and for any third-party charges you incur.

To the fullest extent permitted by law, ByteGrad Sp. z o.o. disclaims liability for losses or damages arising from using or relying on this demo, including data loss, security incidents, and unexpected API charges. Nothing in this notice limits rights or liabilities that cannot legally be excluded.
