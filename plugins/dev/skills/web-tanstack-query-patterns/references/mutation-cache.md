# Mutation & 캐시 갱신

## 선택표

| 상황 | 방식 | 이유 |
| --- | --- | --- |
| 토글/단일 필드 변경 | `setQueryData` | 새 값을 이미 안다 |
| 실시간 이벤트(WebSocket) | `setQueryData` | 재요청 불필요 |
| 목록에서 삭제 | `setQueriesData({ queryKey: itemKeys.lists() })` | 모든 필터의 목록에서 제거 |
| 생성 (정렬/필터/페이지 있음) | `invalidateQueries({ queryKey: itemKeys.lists() })` | 위치를 서버가 정한다 |
| 서버 계산 필요(포인트 차감 등) | `invalidateQueries` | 응답값을 모른다 |
| 여러 도메인 연쇄 변경 | `invalidateQueries` 여러 번 | 전부 다시 받는다 |

목록 키는 필터별로 여러 개(`itemKeys.list(filters)`)라서, 목록을 직접 고칠 땐 `setQueryData(itemKeys.list(), …)`가 아니라 `setQueriesData`로 `lists()` 접두사 전체를 고친다.

## 삭제

```typescript
export const useDeleteItem = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: (_, deletedId) => {
      queryClient.setQueriesData<Item[]>({ queryKey: itemKeys.lists() }, (old) =>
        old?.filter((item) => item.id !== deletedId),
      )
      queryClient.removeQueries({ queryKey: itemKeys.detail(deletedId) })
    },
  })
}
```

무한 쿼리 목록이면 캐시 모양이 `{ pages, pageParams }`이므로 updater에서 `pages`를 map한다.

## 즉시 반영 + 연관 무효화

```typescript
export const usePatchUserSettings = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: patchUserSettings,
    onSuccess: (_, settings) => {
      queryClient.setQueryData<User>(userKeys.me(), (old) => (old ? { ...old, settings } : old))
      queryClient.invalidateQueries({ queryKey: pageKeys.home() })
    },
  })
}
```

## 규칙

- 캐시 갱신은 훅(`{domain}.hooks.ts`)의 `onSuccess`에 둔다. 컴포넌트의 `mutate(…, { onSuccess })`엔 화면 전용 처리(모달 닫기, 이동)만.
- 키는 항상 `itemKeys`로. 문자열 배열 직접 작성 금지.
- 낙관적 업데이트(onMutate/rollback)는 토글처럼 실패가 드물고 즉시성이 중요할 때만 쓴다. 방법은 벤더 스킬 `tanstack-query-best-practices`.
