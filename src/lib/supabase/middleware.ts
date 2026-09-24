import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { verifySignedRoleToken, ROLE_COOKIE_NAME } from '@/lib/auth'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const { pathname } = request.nextUrl
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://vsoeijxwqqiilhiwsgdf.supabase.co'
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_S8SqrnwrIgJa-EheFs6UmA_cdf1Ec8C'

  // Read cryptographically verified role token
  const token = request.cookies.get(ROLE_COOKIE_NAME)?.value
  const verifiedRole = await verifySignedRoleToken(token)

  // 1. Role configuration map for portal routes
  const roleRouteConfig: Record<string, { loginRoute: string; allowedRoles: string[] }> = {
    '/judge': { loginRoute: '/login/judge', allowedRoles: ['judge', 'admin'] },
    '/prize': { loginRoute: '/login/prize-team', allowedRoles: ['prize-team', 'admin'] },
    '/prize-team': { loginRoute: '/login/prize-team', allowedRoles: ['prize-team', 'admin'] },
    '/invigilator': { loginRoute: '/login/invigilator', allowedRoles: ['invigilator', 'admin'] },
    '/checkin': { loginRoute: '/login/invigilator', allowedRoles: ['invigilator', 'admin'] },
    '/media': { loginRoute: '/login/media', allowedRoles: ['media', 'admin'] },
    '/media-console': { loginRoute: '/login/media', allowedRoles: ['media', 'admin'] },
    '/teamleader': { loginRoute: '/login', allowedRoles: ['teamleader', 'team-leader', 'admin'] },
    '/team-leader': { loginRoute: '/login', allowedRoles: ['teamleader', 'team-leader', 'admin'] },
  }

  // If Supabase environment variables are missing, fallback to token-only auth without crashing
  if (!supabaseUrl || !supabaseKey) {
    console.warn('[middleware] Supabase environment variables not defined, using HMAC token RBAC.')

    const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
    if (isAdminRoute) {
      if (verifiedRole !== 'admin') {
        const loginUrl = new URL('/login/admin', request.url)
        loginUrl.searchParams.set('redirectTo', pathname)
        return NextResponse.redirect(loginUrl)
      }
      return supabaseResponse
    }

    const matchedPrefix = Object.keys(roleRouteConfig).find(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    )

    if (matchedPrefix) {
      const { loginRoute, allowedRoles } = roleRouteConfig[matchedPrefix]
      if (!verifiedRole || (!allowedRoles.includes(verifiedRole) && verifiedRole !== 'admin')) {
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

  // 2. Protected route check for /admin (requires valid Supabase Auth user OR verified admin token)
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  if (isAdminRoute) {
    if (!user && verifiedRole !== 'admin') {
      const loginUrl = new URL('/login/admin', request.url)
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }
    return supabaseResponse
  }

  // 3. Protection for role-based official portal routes
  const matchedPrefix = Object.keys(roleRouteConfig).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )

  if (matchedPrefix) {
    const { loginRoute, allowedRoles } = roleRouteConfig[matchedPrefix]
    const isSupabaseAdmin = Boolean(user)
    const hasRoleAccess = verifiedRole && (allowedRoles.includes(verifiedRole) || verifiedRole === 'admin')

    if (!hasRoleAccess && !isSupabaseAdmin) {
      const loginUrl = new URL(loginRoute, request.url)
      loginUrl.searchParams.set('redirectTo', pathname)
      return NextResponse.redirect(loginUrl)
    }
  }

  return supabaseResponse
}
