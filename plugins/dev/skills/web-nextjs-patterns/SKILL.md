---
name: web-nextjs-patterns
description: Next.js App Router(16+) 팀 컨벤션. Next.js 프로젝트에서 페이지·레이아웃·라우팅·네비게이션(Link/redirect/useRouter), next-intl 번역 키, 서버 prefetch + HydrationBoundary, 클라이언트 전용 렌더링, 환경변수, 로그아웃, middleware/proxy를 다룰 때 반드시 먼저 읽는다. 기본 습관(next/navigation import, isMounted, next.config env에 시크릿 등)과 다른 규칙이 있다.
---

# Next.js 팀 컨벤션

Next.js는 빠르게 바뀐다. 아래에 없는 API는 context7 MCP가 있으면 조회하고(`/vercel/next.js`, `/amannn/next-intl`), 없으면 공식 문서를 본다. 프로젝트의 `next` 버전부터 확인한다.

| 문서 | 언제 |
| --- | --- |
| [references/i18n.md](references/i18n.md) | next-intl 설정, 번역 키 추가·수정 |
| [references/ssr-client.md](references/ssr-client.md) | 서버 prefetch, `Client` 래퍼 구현 |

## 규칙 요약

| 하지 마라 | 대신 | 이유 |
| --- | --- | --- |
| `next/link`, `next/navigation`의 `Link`·`redirect`·`useRouter`·`usePathname` | `@/i18n/navigation` | locale 접두사가 유실된다 |
| `isMounted` + `useEffect` 직접 구현 | `Client` 래퍼 컴포넌트 | 반복 제거, hydration mismatch 처리 일원화 |
| 서버에서 `prefetchQuery`만 호출 | `fetchQuery` + try/catch → `HydrationBoundary` | 실패를 명시적으로 다룬다 (ssr-client.md) |
| 로그아웃 후 `router.push` | `window.location.replace(...)` | 메모리 캐시·Query 캐시·상태를 통째로 버린다 |
| `__DEV__` | `process.env.NODE_ENV === 'development'` | Next.js에는 `__DEV__`가 없다 |
| 시크릿을 `next.config`의 `env`에 | 서버 코드에서 런타임 `process.env` 직접 읽기 | `env`는 빌드 때 JS 번들에 값이 박힌다 |

`useSearchParams`·`notFound` 등 `@/i18n/navigation`이 제공하지 않는 것은 `next/navigation`에서 가져와도 된다.

## 네비게이션

```tsx
import { Link, redirect, useRouter, usePathname } from '@/i18n/navigation'
```

`@/i18n/navigation`은 next-intl `createNavigation(routing)`으로 만든 모듈이다 (i18n.md). 서버 컴포넌트·서버 액션의 `redirect`도 여기서 가져온다.

## 비동기 Request API

`params`, `searchParams`, `cookies()`, `headers()`는 Promise다. 반드시 `await`한다.

```tsx
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>
}) {
  const { locale, id } = await params
  const cookieStore = await cookies()
  // ...
}
```

## 클라이언트 전용 렌더링

브라우저에서만 값이 정해지는 UI(localStorage, window 크기, 테마 등)는 `Client`로 감싼다.

```tsx
<Client fallback={<Skeleton />}>
  <ClientOnlyWidget />
</Client>
```

프로젝트에 `Client`가 없으면 ssr-client.md의 구현을 `components/Client.tsx`로 추가한다.

## 환경변수

- **서버 코드**(Server Component, Route Handler, Server Action)는 런타임 `process.env.X`를 그대로 읽는다. 별도 등록이 필요 없다.
- **브라우저**에 필요한 값은 `NEXT_PUBLIC_` 접두사를 쓴다. 빌드 때 번들에 인라인되므로 공개해도 되는 값만 넣는다.
- **`next.config`의 `env`** 도 빌드 때 번들에 값을 인라인한다. 시크릿(DB URL, 토큰, 키)은 절대 넣지 마라. 런타임 env가 SSR에 전달되지 않는 호스트(예: Amplify SSR)에서 비밀이 아닌 값을 전달하는 우회책으로만 쓴다.

```ts
// next.config.ts — 우회책. 비밀이 아닌 값만
const nextConfig: NextConfig = {
  env: { API_BASE_URL: process.env.API_BASE_URL },
}
```

호스트가 그런 제약이 있으면 시크릿은 호스트의 시크릿 관리 기능이나 빌드 단계에서 런타임 파일로 전달하는 방식을 따로 검토한다.

## 개발 전용 기능

```tsx
const isDev = process.env.NODE_ENV === 'development'
const items = [...baseItems, ...(isDev ? devItems : [])]
{isDev && <DevPanel />}
```

## 로그아웃

```tsx
const handleLogout = async () => {
  await logout()
  window.location.replace('/login') // 하드 리로드로 모든 클라이언트 상태 폐기
}
```

`router.push`는 SPA 전환이라 Query 캐시·Context 상태가 남아 다른 사용자 데이터가 비칠 수 있다.

## middleware → proxy (Next 16)

- Next 16에서 `middleware.ts`는 deprecated(아직 동작)이고 `proxy.ts` + `export function proxy()`로 이름이 바뀌었다.
- 마이그레이션: `npx @next/codemod@canary middleware-to-proxy .`
- `proxy`는 nodejs 런타임 고정이다. edge 런타임이 필요하면 `middleware.ts`를 유지한다.
- next-intl은 `createMiddleware(routing)`을 그대로 `proxy.ts`에서 export하면 된다 (i18n.md).

## 캐싱 (Next 16)

Next 16은 `cacheComponents: true` 설정과 `'use cache'` 지시어, `cacheLife`·`cacheTag`(`next/cache`) 기반 캐싱 모델을 쓴다. 동작과 기본값이 버전마다 바뀌므로 도입·수정 전에 반드시 공식 문서(또는 context7)로 확인하고, 추측으로 쓰지 마라.
