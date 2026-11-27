---
name: web-tanstack-query-patterns
description: TanStack Query v5 + Axios 팀 컨벤션 — 훅 네이밍(useGet/usePost/usePatch…), src/api/{domain} 파일 구조, Query Key 팩토리 + queryOptions, 캐시 갱신 선택표, meta.errorHandlers, Next.js SSR prefetch, Axios client/server 분리. API 함수·쿼리 훅·mutation·queryKey를 새로 만들거나 고칠 때, 서버 데이터 fetching을 붙일 때 반드시 먼저 읽는다.
---

# TanStack Query 팀 컨벤션

이 스킬은 **팀 규칙만** 다룬다. v5 API 자체(옵션, useSuspenseQuery, placeholderData 등)는 벤더 스킬 `tanstack-query`, `tanstack-query-best-practices`를 본다. 쓰기 전 API가 헷갈리면 context7 MCP가 있으면 조회, 없으면 공식 문서(tanstack.com/query)를 확인한다.

| 문서 | 내용 |
| --- | --- |
| [references/axios-architecture.md](references/axios-architecture.md) | Axios client/server 분리, 응답 타입, 전역 에러, SSR prefetch |
| [references/mutation-cache.md](references/mutation-cache.md) | mutation 예시, 캐시 갱신 선택표 |

## 파일 구조

```
src/api/
├── client.ts / server.ts / types.ts   # axios 인스턴스, 공통 응답 타입
└── {domain}/
    ├── {domain}.api.ts       # API 함수 (Client)
    ├── {domain}.server.ts    # API 함수 (Server)
    ├── {domain}.queries.ts   # queryKey 팩토리 + queryOptions
    ├── {domain}.hooks.ts     # useQuery/useMutation 훅
    └── {domain}.types.ts     # 도메인 타입
```

컴포넌트에서 axios를 직접 부르지 않는다. 항상 `*.api.ts` → `*.queries.ts` → `*.hooks.ts`를 거친다.

## Hook 네이밍

| 종류 | 형식 | 예 |
| --- | --- | --- |
| useQuery / useSuspenseQuery | `useGet` + 대상 | `useGetUser`, `useGetItems` |
| useInfiniteQuery | `useGetInfinite` + 대상 | `useGetInfiniteMessages` |
| useMutation | `use` + HTTP 메서드 + 대상 | `usePostItem`, `usePutUserProfile`, `usePatchUserSettings`, `useDeleteItem` |

메서드는 실제 호출하는 HTTP 메서드와 일치시킨다(PATCH를 부르면서 `usePut…` 금지).

## Query Key 팩토리 + queryOptions

키와 queryFn은 `{domain}.queries.ts` 한 곳에서 정의한다. 훅·prefetch·setQueryData가 같은 정의를 쓰게 해 키 오타와 타입 불일치를 없애기 위해서다.

```typescript
// item/item.queries.ts
export const itemKeys = {
  all: ['item'] as const,
  lists: () => [...itemKeys.all, 'list'] as const,
  list: (filters?: ItemFilters) => [...itemKeys.lists(), filters] as const,
  details: () => [...itemKeys.all, 'detail'] as const,
  detail: (id: string) => [...itemKeys.details(), id] as const,
}

export const itemQueries = {
  list: (filters?: ItemFilters) =>
    queryOptions({
      queryKey: itemKeys.list(filters),
      queryFn: () => getItems(filters).then((res) => res.data),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: itemKeys.detail(id),
      queryFn: () => getItemDetail(id).then((res) => res.data),
    }),
}
```

규칙:
- 키는 `as const`, `all → lists/details → list/detail` 계층으로 만든다. 무효화 범위를 접두사로 고르기 위해서다.
- queryFn은 `Response<T>`를 벗겨 `data`만 반환한다. 컴포넌트가 `success` 래퍼를 알 필요 없게.
- 훅은 얇게: `export const useGetItemDetail = (id: string) => useQuery(itemQueries.detail(id))`.
- `useSuspenseQuery`를 쓰면 `data`는 항상 정의돼 있다. 로딩 분기는 `Suspense` 경계에서 한다.

## 무한 스크롤 (백엔드 페이지 규약)

목록 API는 `{ contents, has_next, total_count, page_token }`(커서) 형태다. `initialPageParam`을 주면 queryFn에서 `pageParam` 기본값을 또 주지 않는다.

```typescript
export const useGetInfiniteMessages = (pageSize = 20) =>
  useInfiniteQuery({
    queryKey: messageKeys.list(),
    queryFn: ({ pageParam }) =>
      getMessages({ page_size: pageSize, page_token: pageParam }).then((res) => res.data),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.has_next ? last.page_token : undefined),
    select: (data) => data.pages.flatMap((page) => page.contents),
  })
```

offset 기반 API면 `initialPageParam: 0`, `getNextPageParam: (last, all) => last.has_next ? all.length * PAGE_SIZE : undefined`.

## 에러: 전역 기본 + meta.errorHandlers

에러 토스트·인증 처리는 `QueryCache`/`MutationCache`의 전역 `onError`가 한다(구현은 axios 문서). 쿼리별 예외는 `meta.errorHandlers`에 에러 `code`별 핸들러로 넘긴다. 컴포넌트에서 `isError`로 같은 토스트를 다시 띄우지 않는다.

```typescript
useQuery({
  ...itemQueries.list(),
  meta: {
    errorHandlers: {
      TERMS_NOT_ACCEPTED: () => {}, // 이 코드는 전역 처리 무시
      UNAUTHORIZED: () => router.push('/login'),
    },
  },
})
```

## 캐시 갱신

mutation 뒤 `setQueryData`(새 값을 안다)와 `invalidateQueries`(서버가 계산한다) 중 무엇을 쓸지는 [references/mutation-cache.md](references/mutation-cache.md)의 선택표를 따른다.

## SSR

prefetch는 **해당 page/segment**에서 하고 root layout에서 하지 않는다. `getQueryClient`는 서버에서 요청마다 새 client, 브라우저에서 싱글톤. 상세는 [references/axios-architecture.md](references/axios-architecture.md#ssr-prefetch).
