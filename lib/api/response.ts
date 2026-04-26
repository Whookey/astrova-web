import { NextResponse } from "next/server";

type ApiErrorShape = {
  code: string;
  message: string;
};

export type ApiSuccess<T> = {
  success: true;
  data: T;
  error: null;
};

export type ApiFailure = {
  success: false;
  data: null;
  error: ApiErrorShape;
};

export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json<ApiSuccess<T>>(
    {
      success: true,
      data,
      error: null,
    },
    { status },
  );
}

export function apiFailure(
  code: string,
  message: string,
  status = 400,
) {
  return NextResponse.json<ApiFailure>(
    {
      success: false,
      data: null,
      error: { code, message },
    },
    { status },
  );
}

