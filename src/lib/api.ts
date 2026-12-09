import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

/** An error that should be shown to the client with a specific HTTP status. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const badRequest = (message: string) => new ApiError(400, message);
export const notFound = (message = "Not found") => new ApiError(404, message);

/** Read and validate a JSON request body. Throws ApiError(400) on bad JSON or invalid fields. */
export async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Request body must be valid JSON");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw badRequest(formatZodError(parsed.error));
  return parsed.data;
}

function formatZodError(err: ZodError) {
  return err.issues
    .slice(0, 5)
    .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
    .join("; ");
}

/** Turn any thrown error into a JSON response with a sensible status code. */
export function errorResponse(e: unknown) {
  if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) return NextResponse.json({ error: formatZodError(e) }, { status: 400 });
  if (e instanceof Error && /not found/i.test(e.message)) return NextResponse.json({ error: e.message }, { status: 404 });
  if (e instanceof Error && /required/i.test(e.message)) return NextResponse.json({ error: e.message }, { status: 400 });
  console.error("[api] unexpected error", e);
  return NextResponse.json({ error: "Something went wrong on the server" }, { status: 500 });
}

/** Wrap a route handler so that thrown errors become JSON error responses instead of crashes. */
export function route<A extends unknown[]>(handler: (...args: A) => Promise<Response> | Response) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      return errorResponse(e);
    }
  };
}
