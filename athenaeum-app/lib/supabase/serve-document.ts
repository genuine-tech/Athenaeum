import { createHash } from "node:crypto";
import { createServiceClient, requestUser } from "@/lib/supabase/server";
import { checkDocumentPdf, documents, type DocumentKind, documentPath, documentStatus } from "@/lib/campus-document";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Vary": "Authorization",
};

function failure(status: number) {
  return Response.json({ error: "Document unavailable." }, { status, headers });
}

export async function serveDocument(request: Request, kind: DocumentKind) {
  try {
    const db = createServiceClient();
    const user = await requestUser(request, db);
    if (!user) return failure(401);

    const { bucket: bucketName, filename } = documents[kind];
    const path = documentPath(user.id);
    const files = db.storage.from(bucketName);
    const [bucket, info] = await Promise.all([db.storage.getBucket(bucketName), files.info(path)]);
    if (bucket.error || bucket.data.public !== false) return failure(503);

    const download = new URL(request.url).searchParams.get("download") === "1";
    if (info.error) {
      if (info.error.statusCode !== "404") return failure(503);
      return download ? failure(404) : Response.json({ state: "empty" }, { headers });
    }

    const status = documentStatus(info.data);
    if (!download) return Response.json(status, { headers });
    if (status.state !== "ready") return failure(410);
    if (request.headers.get("If-Match") !== '"' + status.revision + '"') return failure(412);

    const file = await files.download(path);
    if (file.error || file.data.size !== status.bytes) return failure(503);
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    const digest = createHash("sha256").update(bytes).digest("hex");
    if (digest !== info.data.metadata?.digest || !checkDocumentPdf(bytes)) return failure(503);

    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(bytes.byteLength),
      },
    });
  } catch {
    return failure(503);
  }
}
