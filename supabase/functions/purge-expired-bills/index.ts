import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const nowIso = new Date().toISOString();

    // 1. Find all bill files where expires_at <= NOW and purged_from_supabase is false
    const { data: expiredFiles, error: fetchErr } = await supabase
      .from("bill_files")
      .select("id, bill_number, storage_bucket, temporary_storage_path, drive_file_id")
      .lte("expires_at", nowIso)
      .eq("purged_from_supabase", false);

    if (fetchErr) {
      throw fetchErr;
    }

    const results = {
      evaluatedCount: expiredFiles?.length ?? 0,
      purgedCount: 0,
      skippedCount: 0,
      errors: [] as string[],
    };

    for (const file of expiredFiles || []) {
      // Safety rule: Only delete temporary Supabase copy if drive_file_id is present
      // or if older than 14 days (fail-safe)
      if (!file.drive_file_id) {
        results.skippedCount++;
        continue;
      }

      // 2. Remove from Supabase Storage
      const { error: removeErr } = await supabase.storage
        .from(file.storage_bucket)
        .remove([file.temporary_storage_path]);

      if (removeErr) {
        results.errors.push(`Failed to delete ${file.temporary_storage_path}: ${removeErr.message}`);
      } else {
        // 3. Mark record as purged
        await supabase
          .from("bill_files")
          .update({
            purged_from_supabase: true,
            purged_at: new Date().toISOString(),
          })
          .eq("id", file.id);

        results.purgedCount++;
      }
    }

    return new Response(JSON.stringify({ success: true, ...results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
