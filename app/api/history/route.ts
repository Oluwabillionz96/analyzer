import pool from "@/libs/db";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  let page = searchParams.get("page") || 1;
  let limit: string | number = searchParams.get("limit") || "";

  const column = searchParams.get("field") || "updated_at";
  const direction = searchParams.get("direction") || "DESC";

  const allowedColumns = ["searchcount", "updated_at"];
  const allowedDirections = ["ASC", "DESC"];

  const safeColumn = allowedColumns.includes(column.toLowerCase())
    ? column.toLowerCase()
    : "updated_at";
  const safeDirection = allowedDirections.includes(direction.toUpperCase())
    ? direction.toUpperCase()
    : "DESC";

  limit = Math.min(Math.max(parseInt(limit as string) || 20, 1), 100);
  page = Math.max(Number(page) || 1, 1);
  const offset = (page - 1) * limit;
  try {
    const [results, totalResult] = await Promise.all([
      pool.query(
        `SELECT origin, id, "companyName", created_at, updated_at, searchcount FROM analyses WHERE is_success = true ORDER BY ${safeColumn} ${safeDirection}, created_at DESC LIMIT $1 OFFSET $2 `,
        [limit, offset],
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total FROM analyses WHERE is_success=true`,
      ),
    ]);
    const data = {success:true, data: results.rows, meta:{ page: Number(page), total: totalResult.rows[0].total }}

    const body = JSON.stringify(data)

     const etag = `${createHash('sha256').update(body).digest('hex').slice(0, 16)}`;

     const ifNoneMatch = req.headers.get("if-none-match")

     const isFresh = ifNoneMatch === etag

     if(isFresh){
       return new NextResponse(null, {status: 304, headers:{
         Etag: etag,
         "Cache-Control": "no-cache"
       }})
     }
    return NextResponse.json(data, {status: 200, headers:{
      "Cache-Control":"no-cache",
      Etag: etag
    }});
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : String(error),
        success: false,
      },
      { status: 500 },
    );
  }
}
