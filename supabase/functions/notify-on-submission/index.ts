// Supabase Edge Function: notify-on-submission
// Triggered via a Database Webhook on INSERT to the submissions table.
// Ensures the submission is live immediately and sends a notification email
// to the admin via Resend with a direct Remove link.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!
const ADMIN_EMAIL = Deno.env.get('ADMIN_EMAIL')!
const APPROVE_FUNCTION_URL = Deno.env.get('APPROVE_FUNCTION_URL')! // URL of the approve-submission function
const ACTION_SECRET = Deno.env.get('ACTION_SECRET')! // shared secret included in moderation links
const SITE_URL = Deno.env.get('SITE_URL') ?? 'https://songsleftfor.me'
const supabaseUrl = Deno.env.get('SUPABASE_URL')
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeHref(url: string): string {
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString()
    }
  } catch {
    // ignore invalid URLs
  }
  return '#'
}

serve(async (req: Request) => {
  try {
    const payload = await req.json()

    // Ignore non-INSERT events if the webhook is ever configured for updates too
    if (payload.type && payload.type !== 'INSERT') {
      return new Response(JSON.stringify({ ok: true, skipped: payload.type }), { status: 200 })
    }

    // Database webhooks send the new row in payload.record
    const record = payload.record ?? payload

    const { id, recipient_name, message, spotify_url, song_title, status, created_at } = record

    // Ensure the submission goes live immediately even if DB column default is still 'pending'
    if (id && status === 'pending' && supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey)
      const { error: approveError } = await supabase
        .from('submissions')
        .update({ status: 'approved' })
        .eq('id', id)
        .eq('status', 'pending')

      if (approveError) {
        console.error('Auto-approve error:', approveError)
      }
    }

    const removeUrl = `${APPROVE_FUNCTION_URL}?id=${encodeURIComponent(String(id))}&action=remove&secret=${encodeURIComponent(ACTION_SECRET)}`
    const safeRecipient = escapeHtml(String(recipient_name ?? 'someone'))
    const safeSongTitle = song_title ? escapeHtml(String(song_title)) : ''
    const safeMessage = message ? escapeHtml(String(message)) : ''
    const rawSpotifyUrl = String(spotify_url ?? '')
    const escapedSpotifyUrl = escapeHtml(rawSpotifyUrl)
    const spotifyHref = escapeHtml(safeHref(rawSpotifyUrl))
    const formattedDate = created_at
      ? new Date(created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
      : new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })

    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0d0d0d; color: #f0f0f0; margin: 0; padding: 20px; }
    .container { max-width: 520px; margin: 0 auto; }
    .card { background: #1a1a1a; border-radius: 20px; padding: 28px; border: 1px solid #2a2a2a; }
    .label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #888; margin-bottom: 4px; }
    .value { font-size: 16px; color: #f0f0f0; margin-bottom: 16px; font-weight: 500; word-break: break-word; }
    .value a { color: #a78bfa; text-decoration: none; }
    .buttons { display: flex; gap: 12px; margin-top: 24px; }
    .btn { display: inline-block; padding: 14px 28px; border-radius: 50px; font-weight: 700; font-size: 15px; text-decoration: none; text-align: center; flex: 1; }
    .btn-view { background: #a78bfa; color: #fff; }
    .btn-remove { background: #2a1d1d; color: #f87171; border: 1px solid #4a2626; }
    .header { font-size: 22px; font-weight: 800; margin-bottom: 24px; color: #fff; font-style: italic; }
    .meta { font-size: 12px; color: #666; margin-top: 20px; }
    .pill { display: inline-block; background: #22c55e22; color: #4ade80; border-radius: 50px; padding: 4px 12px; font-size: 12px; font-weight: 700; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="pill">Now Live</div>
      <div class="header">songs left for me</div>

      <div class="label">To</div>
      <div class="value">${safeRecipient}</div>

      ${safeSongTitle ? `<div class="label">Song</div><div class="value">${safeSongTitle}</div>` : ''}

      <div class="label">Spotify Link</div>
      <div class="value"><a href="${spotifyHref}">${escapedSpotifyUrl}</a></div>

      ${safeMessage ? `<div class="label">Message</div><div class="value">"${safeMessage}"</div>` : ''}

      <div class="label">Submitted</div>
      <div class="value">${escapeHtml(formattedDate)}</div>

      <div class="buttons">
        <a href="${escapeHtml(safeHref(SITE_URL))}" class="btn btn-view">View site</a>
        <a href="${escapeHtml(removeUrl)}" class="btn btn-remove">Remove</a>
      </div>

      <div class="meta">This dedication is already live on the page. Tap Remove if you want to take it down.</div>
    </div>
  </div>
</body>
</html>
`

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'songs left for me <noreply@songsleftfor.me>',
        to: [ADMIN_EMAIL],
        subject: `New dedication live: "${song_title ?? spotify_url}" for ${recipient_name ?? 'someone'}`,
        html: emailHtml,
      }),
    })

    if (!res.ok) {
      const text = await res.text()
      console.error('Resend error:', text)
      return new Response(JSON.stringify({ error: text }), { status: 500 })
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  } catch (err) {
    console.error('Unexpected error:', err)
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 })
  }
})
