# Axios & SSR 구조

## Client 인스턴스 (싱글톤)

브라우저 요청은 모듈 싱글톤 하나로 보낸다. 인터셉터에서 토큰 주입과 `success: false` 응답 → throw를 처리해, 위쪽 코드는 성공 응답만 받는다.

```typescript
// api/client.ts
import axios, { AxiosError } from 'axios'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => {
    const result = response.data
    if (result?.success) return response
    if (isAuthError(result.code)) clearAuthTokens()
    return Promise.reject(result) // FailResponse
  },
  (error: AxiosError) =>
    Promise.reject({
      success: false,
      code: error.code ?? 'NETWORK_ERROR',
      message: error.message || '네트워크 오류가 발생했습니다',
    } satisfies FailResponse),
)

export default api
```

## Server 인스턴스 (요청마다 팩토리)

서버에서는 요청마다 쿠키가 다르므로 싱글톤을 쓰지 않는다. 모듈 싱글톤에 토큰이 붙으면 다른 사용자 요청에 섞인다.

```typescript
// api/server.ts
import 'server-only'
import axios from 'axios'
import { cookies } from 'next/headers'

export default async function createServerApi() {
  const accessToken = (await cookies()).get('access_token')?.value
  const serverApi = axios.create({
    baseURL: process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL,
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  })
  serverApi.interceptors.response.use((res) =>
    res.data?.success === false ? Promise.reject(res.data) : res,
  )
  return serverApi
}
```

| 환경 | 인스턴스 | 파일 |
| --- | --- | --- |
| Client Component, 훅의 queryFn | `api` (싱글톤) | `{domain}.api.ts` |
| Server Component, SSR prefetch | `await createServerApi()` | `{domain}.server.ts` |

## 공통 응답 타입 (백엔드 규약)

```typescript
// api/types.ts
export interface Response<T> {
  success: boolean
  data: T
}

export interface PaginationResponse<T> {
  success: boolean
  data: { contents: T[]; has_next: boolean; total_count: number; page_token: string }
}

export interface FailResponse<T = string> {
  success: false
  code: T
  message: string
  info?: unknown
}
```

API 함수는 axios 응답의 `response.data`(= `Response<T>`)를 반환한다. 래퍼를 벗기는 건 queries.ts의 queryFn 몫이다.

```typescript
// item/item.api.ts
export const getItemDetail = async (id: string): Promise<Response<Item>> =>
  (await api.get(`/api/v1/items/${id}`)).data

// item/item.server.ts
export const getItemDetailServer = async (id: string): Promise<Item> => {
  const api = await createServerApi()
  return (await api.get(`/api/v1/items/${id}`)).data.data
}
```

## 전역 에러 핸들러

`QueryClient` 생성 시 `QueryCache`의 `onError`에서 `query.meta?.errorHandlers?.[error.code]`가 있으면 그걸 부르고, 없으면 기본 토스트를 띄운다. mutation도 `MutationCache`에서 같은 방식으로 처리한다.

```typescript
new QueryCache({
  onError: (error, query) => {
    const code = (error as FailResponse).code
    const handler = query.meta?.errorHandlers?.[code]
    if (handler) return handler(error)
    toast.error((error as FailResponse).message)
  },
})
```

`meta` 타입은 `declare module '@tanstack/react-query' { interface Register { queryMeta: {...}; mutationMeta: {...} } }`로 등록한다.

## SSR prefetch

### getQueryClient

서버는 요청마다 새 client(요청 간 캐시 공유 방지), 브라우저는 싱글톤(첫 렌더가 suspend돼도 client를 잃지 않게). 서버 판별은 설치 버전의 export를 쓴다 — 최신 문서는 `environmentManager.isServer()`, 이전 v5는 `isServer`.

```typescript
// lib/get-query-client.ts
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 60 * 1000 } }, // 하이드레이션 직후 재요청 방지
  })
}

// import { isServer, QueryClient } from '@tanstack/react-query' (최신은 environmentManager.isServer())
let browserQueryClient: QueryClient | undefined

export function getQueryClient() {
  if (isServer) return makeQueryClient()
  return (browserQueryClient ??= makeQueryClient())
}
```

### page/segment에서 prefetch

데이터가 필요한 `page.tsx`(또는 해당 segment layout)에서 prefetch한다. root layout에서 하면 모든 라우트가 그 요청을 기다리고, 무관한 페이지에도 캐시가 실린다.

```tsx
// app/items/[id]/page.tsx
export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const queryClient = getQueryClient()

  try {
    await queryClient.fetchQuery({
      queryKey: itemKeys.detail(id),             // 클라이언트 훅과 같은 키
      queryFn: () => getItemDetailServer(id),    // 서버 전용 API 함수
    })
  } catch (error) {
    // 실패를 여기서 다룬다: 로깅, 또는 필수 데이터면 notFound()/rethrow
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ItemDetail id={id} />
    </HydrationBoundary>
  )
}
```

규칙:
- 팀 규칙은 `fetchQuery` + `try/catch`다. `prefetchQuery`는 에러를 조용히 삼켜 실패를 다룰 지점이 없다. 삼킨 실패는 dehydrate되지 않아 클라이언트가 다시 요청한다(Next.js 쪽 설명은 `web-nextjs-patterns`의 ssr-client.md).
- queryKey는 반드시 `itemKeys`에서 가져와 클라이언트 `queryOptions`와 일치시킨다. 다르면 하이드레이션이 안 되고 재요청한다.
- 스트리밍: v5.40+에서 `dehydrate.shouldDehydrateQuery`에 `defaultShouldDehydrateQuery(query) || query.state.status === 'pending'`을 주면 await하지 않은 pending 쿼리도 dehydrate돼 클라이언트 `useSuspenseQuery`로 스트리밍된다. 느린 데이터만 이렇게 쓰고 나머지는 await한다.
