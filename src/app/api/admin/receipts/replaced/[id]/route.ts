import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getAdmin } from "@/lib/admin";
import { detectImageType } from "@/lib/receipt";
import { getFileStore } from "@/lib/storage";

// A receipt that was replaced by a corrected one (id = the replaced_receipts row). Same protections as the
// current receipt route: admin only, streamed from private storage, no Drive address ever reaches the browser.
const deny = (status: number) => new Response(status === 401 ? "Sign in required" : "Not found", { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, ctx: RouteContext<"/api/admin/receipts/replaced/[id]">) {
  if (!(await getAdmin())) return deny(401);
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return deny(404);

  const [row] = await getDb().select({ fileId: schema.replacedReceipts.driveFileId }).from(schema.replacedReceipts).where(eq(schema.replacedReceipts.id, id)).limit(1);
  if (!row?.fileId) return deny(404);

  const file = await getFileStore().get(row.fileId).catch(() => null);
  const mime = file ? detectImageType(file.bytes) : null;
  if (!file || !mime) return deny(404);

  return new Response(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
    },
  });
}
