import { NextResponse } from 'next/server';

function handleNotFound() {
  return NextResponse.json(
    { error: 'API endpoint không tồn tại' },
    { status: 404 }
  );
}

export const GET = handleNotFound;
export const POST = handleNotFound;
export const PUT = handleNotFound;
export const PATCH = handleNotFound;
export const DELETE = handleNotFound;
