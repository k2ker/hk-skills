# SSR prefetch와 Client 래퍼

## 서버 prefetch

```tsx
// app/[locale]/users/page.tsx
import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import { getQueryClient } from '@/lib/react-query'
import { userQueryOptions } from '@/api/user/user.queries'

export default async function UsersPage() {
  const queryClient = getQueryClient()

  try {
    await queryClient.fetchQuery(userQueryOptions.list())
  } catch (error) {
    console.error('users prefetch failed', error)
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <UserList />
    </HydrationBoundary>
  )
}
```

실제 동작을 정확히 알고 써라.

- `prefetchQuery`는 에러를 삼키고 아무것도 알려주지 않는다. `fetchQuery`는 throw하므로 실패를 로깅하거나 분기할 지점이 생긴다.
- 위처럼 catch로 삼키면 **`error.tsx`는 뜨지 않는다**. 페이지는 정상 렌더되고, 성공한 데이터가 없으니 클라이언트의 `useQuery`/`useSuspenseQuery`가 마운트 시 다시 요청한다. 거기서도 실패하면 클라이언트 쪽 에러 처리(에러 상태, 에러 바운더리)가 맡는다.
- 데이터 없으면 페이지가 의미 없는 경우(404·권한 등)는 catch에서 `notFound()`나 `@/i18n/navigation`의 `redirect`를 호출하거나, 다시 throw해서 `error.tsx`로 보낸다.
- 일부만 느린 영역이면 그 부분을 async 서버 컴포넌트로 분리하고 `<Suspense>`로 감싸 스트리밍한다.

## Client 래퍼

`isMounted` 패턴을 컴포넌트마다 쓰지 말고 이 래퍼 하나로 처리한다.

```tsx
// components/Client.tsx
'use client'

import { useEffect, useState, type ReactNode } from 'react'

export default function Client({
  children,
  fallback = null,
}: {
  children: ReactNode
  fallback?: ReactNode
}) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? children : fallback
}
```

- 서버와 첫 클라이언트 렌더는 `fallback`을 그려 mismatch가 없다.
- `fallback`에는 레이아웃이 튀지 않게 같은 크기의 스켈레톤을 준다.
- 라이브러리 자체가 SSR 불가(window 접근 등)면 `next/dynamic`의 `ssr: false`를 클라이언트 컴포넌트 안에서 쓰는 것도 가능하다.
