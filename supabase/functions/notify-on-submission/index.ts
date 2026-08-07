// Supabase Edge Function: notify-on-submission
// Triggered via a Database Webhook on INSERT to the submissions table.
// Sends an approval email to the admin via Resend.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!
const ADMIN_EMAIL = Deno.env.get('ADMIN_EMAIL')!
const APPROVE_FUNCTION_URL = Deno.env.get('APPROVE_FUNCTION_URL')! // URL of the approve-submission function
const ACTION_SECRET = Deno.env.get('ACTION_SECRET')! // shared secret included in approve/reject links

serve(async (req: Request) => {
  try {
    const payload = await req.json()

    // Database webhooks send the new row in payload.record
    const record = payload.record ?? payload

    const { id, recipient_name, message, spotify_url, song_title, created_at } = record

    const approveUrl = `${APPROVE_FUNCTION_URL}?id=${id}&action=approve&secret=${ACTION_SECRET}`
    const rejectUrl = `${APPROVE_FUNCTION_URL}?id=${id}&action=reject&secret=${ACTION_SECRET}`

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
    .value { font-size: 16px; color: #f0f0f0; margin-bottom: 16px; font-weight: 500; }
    .value a { color: #a78bfa; text-decoration: none; }
    .buttons { display: flex; gap: 12px; margin-top: 24px; }
    .btn { display: inline-block; padding: 14px 32px; border-radius: 50px; font-weight: 700; font-size: 15px; text-decoration: none; text-align: center; flex: 1; }
    .btn-approve { background: #a78bfa; color: #fff; }
    .btn-reject { background: #2a2a2a; color: #888; border: 1px solid #333; }
    .header { font-size: 22px; font-weight: 800; margin-bottom: 24px; color: #fff; font-style: italic; }
    .meta { font-size: 12px; color: #555; margin-top: 20px; }
    .pill { display: inline-block; background: #a78bfa22; color: #a78bfa; border-radius: 50px; padding: 4px 12px; font-size: 12px; font-weight: 700; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="card">
      <div class="pill">New Submission</div>
      <div class="header">songs left for me</div>

      <div class="label">To</div>
      <div class="value">${recipient_name ?? 'someone'}</div>

      ${song_title ? `<div class="label">Song</div><div class="value">${song_title}</div>` : ''}

      <div class="label">Spotify Link</div>
      <div class="value"><a href="${spotify_url}">${spotify_url}</a></div>

      ${message ? `<div class="label">Message</div><div class="value">"${message}"</div>` : ''}

      <div class="label">Submitted</div>
      <div class="value">${new Date(created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>

      <div class="buttons">
        <a href="${approveUrl}" class="btn btn-approve">✅ Approve</a>
        <a href="${rejectUrl}" class="btn btn-reject">❌ Reject</a>
      </div>

      <div class="meta">Tap a button to update this submission's status. Links are single-use.</div>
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
        subject: `New submission: "${song_title ?? spotify_url}" for ${recipient_name ?? 'someone'}`,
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
