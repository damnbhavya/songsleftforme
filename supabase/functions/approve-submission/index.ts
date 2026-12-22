// Supabase Edge Function: approve-submission
// Called when the admin taps Remove in the notification email
// (also keeps approve/reject working for older emails).
// Updates the submission's status in the database and redirects to the site.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ACTION_SECRET = Deno.env.get('ACTION_SECRET')!
const SITE_URL = Deno.env.get('SITE_URL') ?? 'https://songsleftfor.me'

serve(async (req: Request) => {
  const url = new URL(req.url)
  const id = url.searchParams.get('id')
  const action = url.searchParams.get('action') // 'remove' (or legacy 'approve' / 'reject')
  const secret = url.searchParams.get('secret')

  // Validate inputs
  if (!id || !action || !['remove', 'approve', 'reject'].includes(action)) {
    return redirect(`${SITE_URL}/?action=invalid`)
  }

  if (!ACTION_SECRET || secret !== ACTION_SECRET) {
    return redirect(`${SITE_URL}/?action=unauthorized`)
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)
  const newStatus = action === 'approve' ? 'approved' : 'rejected'
  const redirectAction = action === 'remove' ? 'removed' : newStatus

  const { error } = await supabase
    .from('submissions')
    .update({ status: newStatus })
    .eq('id', id)

  if (error) {
    console.error('DB update error:', error)
    return redirect(`${SITE_URL}/?action=error`)
  }

  return redirect(`${SITE_URL}/?action=${redirectAction}`)
})

function redirect(url: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: url },
  })
}
