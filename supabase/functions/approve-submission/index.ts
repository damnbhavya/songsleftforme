// Supabase Edge Function: approve-submission
// Called when the admin taps Approve or Reject in the email.
// Updates the submission's status in the database and shows a nice confirmation page.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Simple shared secret so only email links can trigger this
const ACTION_SECRET = Deno.env.get('ACTION_SECRET')!

serve(async (req: Request) => {
  const url = new URL(req.url)
  const id = url.searchParams.get('id')
  const action = url.searchParams.get('action') // 'approve' or 'reject'
  const secret = url.searchParams.get('secret')

  // Validate inputs
  if (!id || !action || !['approve', 'reject'].includes(action)) {
    return htmlResponse('Invalid Request', 'Missing or invalid parameters.', '#ef4444')
  }

  if (secret !== ACTION_SECRET) {
    return htmlResponse('Unauthorized', 'Invalid secret. This link may have been tampered with.', '#ef4444')
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const newStatus = action === 'approve' ? 'approved' : 'rejected'

  const { error } = await supabase
    .from('submissions')
    .update({ status: newStatus })
    .eq('id', id)

  if (error) {
    console.error('DB update error:', error)
    return htmlResponse('Error', 'Could not update the submission. Please try again.', '#ef4444')
  }

  const isApproved = action === 'approve'
  return htmlResponse(
    isApproved ? '✅ Approved!' : '❌ Rejected',
    isApproved
      ? 'The submission is now live on the site.'
      : 'The submission has been rejected and will not appear on the site.',
    isApproved ? '#a78bfa' : '#555'
  )
})

function htmlResponse(title: string, message: string, accentColor: string): Response {
  const isApproved = title.includes('Approved')
  const isError = accentColor === '#ef4444'
  const iconHtml = isApproved ? '&#127925;' : isError ? '&#9888;' : '&#128683;'
  const cleanTitle = title.replace('✅ ', '').replace('❌ ', '')

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${cleanTitle} &mdash; songs left for me</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0d0d0d;
      color: #f0f0f0;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 20px;
    }
    .card {
      background: #1a1a1a;
      border-radius: 24px;
      padding: 40px 36px;
      border: 1px solid #2a2a2a;
      text-align: center;
      max-width: 380px;
      width: 100%;
    }
    .icon { font-size: 48px; margin-bottom: 16px; }
    h1 { font-size: 28px; font-weight: 800; margin: 0 0 12px; color: ${accentColor}; font-style: italic; }
    p { font-size: 15px; color: #888; line-height: 1.6; margin: 0 0 28px; }
    .site-name { font-size: 13px; color: #444; margin-top: 24px; font-style: italic; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${iconHtml}</div>
    <h1>${cleanTitle}</h1>
    <p>${message}</p>
    <div class="site-name">songs left for me</div>
  </div>
</body>
</html>`

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}

