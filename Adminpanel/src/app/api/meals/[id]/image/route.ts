import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { uuidLikeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const BUCKET_NAME = "meal-images";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const idCheck = uuidLikeSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json({ error: "Invalid meal ID" }, { status: 400 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required" }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();

    // Ensure public bucket exists
    const { data: buckets } = await supabase.storage.listBuckets();
    const hasBucket = buckets?.some((b) => b.name === BUCKET_NAME) ?? false;
    if (!hasBucket) {
      const { error: bucketErr } = await supabase.storage.createBucket(BUCKET_NAME, {
        public: true,
      });
      if (bucketErr && !bucketErr.message.includes("already exists")) {
        throw new Error(`Storage bucket error: ${bucketErr.message}`);
      }
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${idCheck.data}/${Date.now()}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, Buffer.from(arrayBuffer), {
        contentType: file.type || "image/jpeg",
        upsert: true,
      });

    if (uploadErr) {
      throw new Error(`Upload failed: ${uploadErr.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
    const imageUrl = publicUrlData.publicUrl;

    const { error: updateErr } = await supabase
      .from("meals")
      .update({
        image_urls: [imageUrl],
        updated_at: new Date().toISOString(),
      })
      .eq("id", idCheck.data);

    if (updateErr) {
      throw new Error(`Failed to save image URL: ${updateErr.message}`);
    }

    return NextResponse.json({ ok: true, imageUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to upload meal image";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
