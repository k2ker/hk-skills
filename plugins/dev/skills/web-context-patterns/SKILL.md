---
name: web-context-patterns
description: React Context 설계 팀 컨벤션 — 로직은 커스텀 hook, Provider는 얇은 래퍼, value는 { state, actions }, 타입은 ReturnType<typeof useX>, use-context-selector는 selector hook만 export. Context/Provider를 만들거나 고치거나, 리렌더 최적화·필터 체인을 설계할 때 반드시 먼저 읽어라.
---

# React Context 컨벤션

페이지/Feature 단위 상태를 Context로 공유할 때의 규칙. 4개 핵심 규칙을 지켜라.

## 언제 쓰나

- 쓴다: 여러 깊이의 컴포넌트가 같은 페이지/Feature 상태를 공유할 때 (필터, 선택, 모달, 폼).
- 안 쓴다: 2~3단계 props 전달(그냥 props), 앱 전역 상태(Zustand 등), 서버 상태(TanStack Query로 충분).

## 규칙 1 — 로직은 커스텀 hook, Provider는 얇은 래퍼

Provider에 state·effect·계산을 쓰지 마라. hook에 두면 Provider 없이 테스트·재사용할 수 있다.

```tsx
// hooks/useItems.ts
export const useItems = () => {
  const { data: items = [] } = useItemsQuery()
  const [filter, setFilter] = useState<ItemFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const visibleItems = useMemo(
    () => (filter === 'all' ? items : items.filter((i) => i.status === filter)),
    [items, filter],
  )

  return {
    state: { items, visibleItems, filter, selectedId },
    actions: { setFilter, select: setSelectedId },
  }
}
```

```tsx
// providers/ItemsProvider.tsx
export const ItemsProvider = ({ children }: { children: React.ReactNode }) => {
  const value = useItems() // 로직은 전부 hook에
  return <ItemsContext.Provider value={value}>{children}</ItemsContext.Provider>
}
```

## 규칙 2 — value 모양은 `{ state, actions }`

- `state`: 읽기 전용 값(원본 데이터, 파생 값, UI 상태).
- `actions`: 상태를 바꾸는 함수. 컴포넌트는 setter 대신 의미 있는 이름(`select`, `reset`)을 쓴다.
- 이름: hook `useX`, Provider `XProvider`, Context `XContext`, selector hook `useXState` / `useXActions`.

## 규칙 3 — 타입은 `ReturnType<typeof useX>`

타입을 손으로 중복 선언하지 마라. hook이 바뀌면 타입이 따라온다.

```ts
type ItemsContextValue = ReturnType<typeof useItems>
const ItemsContext = createContext<ItemsContextValue | null>(null)
```

## 규칙 4 — use-context-selector는 selector hook만 export

raw Context는 파일 밖으로 내보내지 마라. 사용처가 전체 구독(`useContext`)을 못 하게 막고, Provider 누락을 한 곳에서 잡는다.

```tsx
// providers/ItemsProvider.tsx
import { createContext, useContextSelector } from 'use-context-selector'

const ItemsContext = createContext<ItemsContextValue | null>(null) // export 안 함

export const useItemsSelector = <T,>(selector: (v: ItemsContextValue) => T): T =>
  useContextSelector(ItemsContext, (v) => {
    if (!v) throw new Error('useItemsSelector는 ItemsProvider 안에서만 쓴다')
    return selector(v)
  })

export const useItemsState = <T,>(pick: (s: ItemsContextValue['state']) => T) =>
  useItemsSelector((v) => pick(v.state))
export const useItemsActions = () => useItemsSelector((v) => v.actions)
```

```tsx
// 사용처
const visibleItems = useItemsState((s) => s.visibleItems)
const filter = useItemsState((s) => s.filter)
const { select } = useItemsActions()
```

- `use-context-selector`의 Context는 React 19에서도 `<ItemsContext.Provider value>`로 렌더한다. `<Ctx value>` 축약은 React 네이티브 `createContext`에만 해당한다.
- 상세(비교 방식, 안정 참조, 한계): [references/use-context-selector.md](references/use-context-selector.md)

## selector 작성 규칙 (중요)

selector 결과는 **`Object.is`(참조)로 비교**한다. shallow 비교가 아니다.

```ts
// ❌ 매번 새 객체 → 값이 같아도 매번 리렌더
const { filter, selectedId } = useItemsState((s) => ({ filter: s.filter, selectedId: s.selectedId }))

// ❌ selector 안에서 hook 호출 금지 — selector는 렌더 밖에서도 실행된다 (Rules of Hooks 위반)
const sorted = useItemsState((s) => useMemo(() => sort(s.items), [s.items]))

// ❌ selector 안에서 매번 새 배열 생성 → 매번 리렌더
const done = useItemsState((s) => s.items.filter((i) => i.done))

// ✅ 원시값이나 안정 참조를 하나씩 고른다
const filter = useItemsState((s) => s.filter)
const selectedId = useItemsState((s) => s.selectedId)

// ✅ 파생 배열은 hook에서 useMemo로 만들고 그 참조를 고른다
const visibleItems = useItemsState((s) => s.visibleItems)
```

## 필터 체인 — 파생 값은 hook 안 useMemo 단계로

원본 → 검색 → 필터 → 정렬 순서로 한 단계씩 쌓는다. 각 단계가 자기 입력만 의존하므로 정렬만 바꾸면 정렬 단계만 다시 돈다.

```ts
const useItems = () => {
  const { data: items = [] } = useItemsQuery()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ItemFilter>('all')
  const [sort, setSort] = useState<'name' | 'date'>('date')

  const counts = useMemo(() => countByStatus(items), [items]) // 필터 탭 숫자는 원본 기준
  const searched = useMemo(
    () => (query ? items.filter((i) => i.name.includes(query)) : items),
    [items, query],
  )
  const filtered = useMemo(
    () => (filter === 'all' ? searched : searched.filter((i) => i.status === filter)),
    [searched, filter],
  )
  const visibleItems = useMemo(
    () => [...filtered].sort(sort === 'name' ? byName : byDate),
    [filtered, sort],
  )

  return {
    state: { items, counts, visibleItems, query, filter, sort },
    actions: { setQuery, setFilter, setSort },
  }
}
```

- 필터 상태를 `useEffect`로 동기화하지 마라. 파생 값은 렌더 중 계산한다.
- `sort()`는 원본을 바꾼다. 복사(`[...arr]` 또는 `toSorted`) 후 정렬한다.

## 메모이제이션 (React Compiler 유무)

- **React Compiler 사용 시**: 수동 `useMemo`/`useCallback`은 선택이다. 컴파일러가 안정 참조를 만든다.
- **미사용 시**: 비싼 파생 값은 `useMemo`, 반환 value 객체와 actions는 `useMemo`/`useCallback`으로 참조를 고정해라. 고정하지 않으면 Provider가 렌더될 때마다 모든 selector가 다시 평가되고, `actions`를 통째로 고른 컴포넌트는 매번 리렌더된다.
- 그러니 "useCallback 누락"을 무조건 실수로 지적하지 마라. 먼저 컴파일러 사용 여부를 확인한다.

## 금지 패턴

| 금지 | 대신 | 이유 |
| --- | --- | --- |
| Provider 안에 state·effect·계산 | 커스텀 hook으로 이동 | 테스트·재사용 |
| raw Context export / `useContext`로 전체 구독 | selector hook만 export | 불필요한 리렌더 방지 |
| state·actions 뒤섞인 평평한 value | `{ state, actions }` | 읽기/쓰기 구분 |
| 손으로 쓴 Context 타입 | `ReturnType<typeof useX>` | 타입 드리프트 방지 |
| selector가 객체/배열을 새로 만듦 | 값 하나씩, 파생은 hook에서 | `Object.is` 비교 |
| selector 안 hook 호출 | hook 본문에서 계산 | Rules of Hooks |
| 서버 데이터를 Context state로 복사 | Query 결과를 hook에서 직접 사용 | 캐시 이중화 방지 |
| 거대한 단일 앱 Context | 페이지/Feature 단위로 쪼갬 | 변경 범위 축소 |
