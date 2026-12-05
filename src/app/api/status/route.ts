import { NextResponse } from 'next/server';

export async function GET() {
  const hasGoogleServerKey = Boolean(
    process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY
  );
  const hasAnthropicServerKey = Boolean(process.env.ANTHROPIC_API_KEY);

  return NextResponse.json({
    googleConfigured: hasGoogleServerKey,
    anthropicConfigured: hasAnthropicServerKey,
    defaultProvider: 'google',
  });
}
