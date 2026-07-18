/**
 * What this file does: Standardizes API route responses, converting domain errors and Zod failures into JSON.
 * What calls it: All route handlers in src/app/api.
 * What it calls: ApiError from src/lib/http/api-error.ts and ZodError from zod.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * duplicating try/catch blocks in every handler and returning inconsistent error shapes.
 */

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { ApiError } from "@/lib/http/api-error";

type RouteAction = () => Promise<NextResponse>;

export async function handleRoute(action: RouteAction) {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Validation failed",
          issues: error.flatten()
        },
        { status: 400 }
      );
    }

    if (error instanceof ApiError) {
      return NextResponse.json(
        {
          error: error.message,
          details: error.details
        },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        error: "Internal server error"
      },
      { status: 500 }
    );
  }
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

// ⚠️ SENIOR NOTE: Keep error translation at the route edge so service code can stay framework-agnostic and testable.
