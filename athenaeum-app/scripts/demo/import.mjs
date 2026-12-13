import { createClient } from "@supabase/supabase-js";
import { catalogue, collection } from "./catalogue.mjs";
import { planImport } from "./plan.mjs";
import { prepareVectors, renderFiles } from "./prepare.mjs";

function checked(result, step) {
  if (result.error) throw Error(step + " failed (" + (result.error.code || result.status || "storage") + ")");
  return result.data;
}

async function readPlan(db, bucket) {
  const ids = catalogue.map(item => item.id);
  const [subjects, resources, chunks, aids] = await Promise.all([
    db.from("subjects").select("id,code").in("code", [...new Set(catalogue.map(item => item.code))]),
    db.from("resources").select("id,title,subject_id,uploader_id,file_url,resource_type,academic_year,status").in("id", ids),
    db.from("resource_chunks").select("id,resource_id,chunk_index,content,embedding").in("resource_id", ids),
    db.from("generated_aids").select("resource_id,aid_type").in("resource_id", ids),
  ]);
  return planImport(catalogue, checked(subjects, "Subjects"), path => bucket.getPublicUrl(path).data.publicUrl,
    checked(resources, "Resources"), checked(chunks, "Passages"), checked(aids, "Study cards"));
}

async function syncFiles(bucket, files, apply) {
  const known = checked(await bucket.list(collection, { limit: 100 }), "List demo files");
  let missing = 0;
  for (let start = 0; start < catalogue.length; start += 4) {
    await Promise.all(catalogue.slice(start, start + 4).map(async item => {
      const bytes = files.get(item.id);
      if (!known.some(file => file.name === item.key + ".pdf")) {
        missing++;
        if (!apply) return;
        checked(await bucket.upload(item.path, bytes, { contentType: "application/pdf", upsert: false }), "Upload " + item.key);
      }
      const blob = checked(await bucket.download(item.path), "Verify " + item.key);
      if (!bytes.equals(Buffer.from(await blob.arrayBuffer()))) throw Error("File conflict: " + item.key);
    }));
  }
  return missing;
}

export async function seed(args, env) {
  if (args.length > 1 || (args.length && !["--apply", "--verify"].includes(args[0])))
    throw Error("Use no arguments for preview, --apply to publish or --verify to check.");
  const apply = args[0] === "--apply";
  const database = env.NEXT_PUBLIC_SUPABASE_URL;
  if (!database || !env.SUPABASE_SERVICE_ROLE_KEY) throw Error("Missing database configuration");
  const db = createClient(database, env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const bucket = db.storage.from("resources");
  const files = renderFiles(catalogue);
  const plan = await readPlan(db, bucket);
  const rows = plan.filter(p => p.insert).map(p => p.row);
  const todo = plan.filter(p => p.embed).map(p => p.item);
  const cards = plan.filter(p => p.cards).map(({ item }) => ({
    id: item.id, resource_id: item.id, aid_type: "flashcards", content: item.cards,
  }));
  const publish = plan.filter(p => p.publish).map(p => p.item.id);
  const missing = await syncFiles(bucket, files, false);
  const counts = { files: missing, resources: rows.length, embeddings: todo.length, decks: cards.length, publish: publish.length };
  console.log("Remaining", counts);
  if (args[0] === "--verify" && Object.values(counts).some(Boolean)) throw Error("Demo collection incomplete");
  if (!apply || !Object.values(counts).some(Boolean)) return;

  const vectors = await prepareVectors(todo, env.GEMINI_API_KEY);
  if (missing) await syncFiles(bucket, files, true);
  if (rows.length) checked(await db.from("resources").insert(rows), "Stage resources");
  if (todo.length) checked(await db.from("resource_chunks").insert(todo.map(item => ({
    id: item.id, resource_id: item.id, chunk_index: 0, content: item.text, embedding: vectors.get(item.id),
  }))), "Index passages");
  if (cards.length) checked(await db.from("generated_aids").insert(cards), "Study cards");
  if (publish.length) {
    const result = checked(await db.from("resources").update({ status: "ready" })
      .in("id", publish).eq("status", "processing").is("uploader_id", null).select("id"), "Publish");
    if (result.length !== publish.length) throw Error("Publication changed. Run --verify.");
  }
  const remaining = await readPlan(db, bucket);
  if (remaining.some(p => p.insert || p.embed || p.cards || p.publish)) throw Error("Demo verification failed");
  console.log("Verified", remaining.length, "published demo resources");
}
