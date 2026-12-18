import { NextResponse } from 'next/server';
import { getStrapiInternalUrl, STRAPI_API_TOKEN } from '@/utils/urls';

const STRAPI_TOKEN = STRAPI_API_TOKEN || process.env.STRAPI_API_TOKEN || process.env.STRAPI_TOKEN;

export const dynamic = 'force-dynamic';
export const revalidate = 60;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    searchParams.delete('_t');
    const apiUrl = `${getStrapiInternalUrl()}/api/customer-reviews?${searchParams.toString()}`;

    const headers = {
      'Content-Type': 'application/json',
    };
    if (STRAPI_TOKEN) {
      headers['Authorization'] = `Bearer ${STRAPI_TOKEN}`;
    }

    const res = await fetch(apiUrl, {
      method: 'GET',
      headers,
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      const errorText = await res.text();
      return NextResponse.json(
        { error: 'Failed to fetch customer reviews', details: errorText },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch (error) {
    console.error('Customer reviews GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const apiUrl = `${getStrapiInternalUrl()}/api/customer-reviews`;

    const headers = {
      'Content-Type': 'application/json',
    };
    if (STRAPI_TOKEN) {
      headers['Authorization'] = `Bearer ${STRAPI_TOKEN}`;
    }

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errorText = await res.text();
      return NextResponse.json(
        { error: 'Failed to create customer review', details: errorText },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Customer reviews POST error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error.message },
      { status: 500 }
    );
  }
}
