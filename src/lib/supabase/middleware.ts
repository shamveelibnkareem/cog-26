import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const { pathname } = request.nextUrl

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // 1. Protected route checking specifically for /admin via Supabase Auth
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')

  if (isAdminRoute) {
    if (!user) {
      const loginUrl = new URL('/login/admin', request.url)
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }
    return supabaseResponse
  }

  // 2. Protection for other official portal routes (/judge, /prize-team, /invigilator, /checkin)
  const roleRouteMap: Record<string, string> = {
    '/judge': '/login/judge',
    '/prize-team': '/login/prize-team',
    '/invigilator': '/login/invigilator',
    '/checkin': '/login/invigilator',
  }

  const matchedPrefix = Object.keys(roleRouteMap).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )

  if (matchedPrefix) {
    const authRole = request.cookies.get('mock_auth_role')?.value
    const isAuthenticated = request.cookies.get('mock_auth_authenticated')?.value === 'true'

    if (!isAuthenticated || !authRole) {
      const targetLoginRoute = roleRouteMap[matchedPrefix]
      const loginUrl = new URL(targetLoginRoute, request.url)
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }
  }

  return supabaseResponse
}


