import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * Routes retired following external management migration.
 * These routes are permanently closed and redirected to the home page ("/") for all visitors.
 */
const CLOSED_EXACT_ROUTES = new Set([
  '/admin',
  '/judge',
  '/invigilator',
  '/checkin',
  '/prize',
  '/prize-team',
  '/teamleader',
  '/team-leader',
  '/login',
  '/api/checkin',
])

const CLOSED_PREFIX_ROUTES = [
  '/admin/',
  '/judge/',
  '/invigilator/',
  '/checkin/',
  '/prize/',
  '/prize-team/',
  '/teamleader/',
  '/team-leader/',
  '/api/admin/',
]

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 1. Check exact closed routes
  if (CLOSED_EXACT_ROUTES.has(pathname)) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // 2. Check prefix closed routes
  for (const prefix of CLOSED_PREFIX_ROUTES) {
    if (pathname.startsWith(prefix)) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  // 3. Check /login/* routes (Option A: /login/media remains open, all others redirect to "/")
  if (pathname.startsWith('/login/')) {
    if (pathname !== '/login/media' && !pathname.startsWith('/login/media/')) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  // 4. Pass remaining kept routes (/announce, /media, /media-console, /student, public pages) to Supabase session updater
  return await updateSession(request)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
