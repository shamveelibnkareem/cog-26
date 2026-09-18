import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const { pathname } = request.nextUrl
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vsoeijxwqqiilhiwsgdf.supabase.co'
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_S8SqrnwrIgJa-EheFs6UmA_cdf1Ec8C'

  // If Supabase environment variables are missing, do not crash the entire middleware
  if (!supabaseUrl || !supabaseKey) {
    console.warn('[middleware] NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not defined.')

    const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
    if (isAdminRoute) {
      const loginUrl = new URL('/login/admin', request.url)
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }

    const roleRouteConfig: Record<string, { loginRoute: string; allowedRoles: string[] }> = {
      '/judge': { loginRoute: '/login/judge', allowedRoles: ['judge', 'admin'] },
      '/prize': { loginRoute: '/login/prize-team', allowedRoles: ['prize-team', 'admin'] },
      '/prize-team': { loginRoute: '/login/prize-team', allowedRoles: ['prize-team', 'admin'] },
      '/invigilator': { loginRoute: '/login/invigilator', allowedRoles: ['invigilator', 'admin'] },
      '/checkin': { loginRoute: '/login/invigilator', allowedRoles: ['invigilator', 'admin'] },
      '/media': { loginRoute: '/login/media', allowedRoles: ['media', 'admin'] },
      '/media-console': { loginRoute: '/login/media', allowedRoles: ['media', 'admin'] },
    }

    const matchedPrefix = Object.keys(roleRouteConfig).find(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    )

    if (matchedPrefix) {
      const authRole = request.cookies.get('mock_auth_role')?.value
      const isAuthenticated = request.cookies.get('mock_auth_authenticated')?.value === 'true'
      const { loginRoute, allowedRoles } = roleRouteConfig[matchedPrefix]

      if (!isAuthenticated || !authRole || !allowedRoles.includes(authRole)) {
        const loginUrl = new URL(loginRoute, request.url)
        loginUrl.searchParams.set('redirectTo', pathname)
        return NextResponse.redirect(loginUrl)
      }
    }

    return supabaseResponse
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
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

  let user = null
  try {
    const { data } = await supabase.auth.getUser()
    user = data?.user
  } catch (authErr) {
    console.warn('[middleware] Supabase getUser error:', authErr)
  }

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
  const roleRouteConfig: Record<string, { loginRoute: string; allowedRoles: string[] }> = {
    '/judge': { loginRoute: '/login/judge', allowedRoles: ['judge', 'admin'] },
    '/prize': { loginRoute: '/login/prize-team', allowedRoles: ['prize-team', 'admin'] },
    '/prize-team': { loginRoute: '/login/prize-team', allowedRoles: ['prize-team', 'admin'] },
    '/invigilator': { loginRoute: '/login/invigilator', allowedRoles: ['invigilator', 'admin'] },
    '/checkin': { loginRoute: '/login/invigilator', allowedRoles: ['invigilator', 'admin'] },
    '/media': { loginRoute: '/login/media', allowedRoles: ['media', 'admin'] },
    '/media-console': { loginRoute: '/login/media', allowedRoles: ['media', 'admin'] },
  }

  const matchedPrefix = Object.keys(roleRouteConfig).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )

  if (matchedPrefix) {
    const authRole = request.cookies.get('mock_auth_role')?.value
    const isAuthenticated = request.cookies.get('mock_auth_authenticated')?.value === 'true'
    const { loginRoute, allowedRoles } = roleRouteConfig[matchedPrefix]

    if (!isAuthenticated || !authRole || !allowedRoles.includes(authRole)) {
      const loginUrl = new URL(loginRoute, request.url)
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }
  }

  return supabaseResponse
}


