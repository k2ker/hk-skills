# use-context-selector 상세

확인 기준: npm `use-context-selector@2.0.0` (peer: `react >=18`, `scheduler >=0.19`), GitHub README.

## 설치

```bash
pnpm add use-context-selector scheduler   # scheduler는 peer 의존성이라 직접 설치
```

## API 요약

| API | 용도 |
| --- | --- |
| `createContext(default)` | selector 전용 Context. React의 `createContext`와 섞어 쓰지 마라 |
| `useContextSelector(ctx, selector)` | 고른 값이 바뀔 때만 리렌더 |
| `useContext(ctx)` | 이 라이브러리 Context의 전체 구독. 우리 컨벤션에선 쓰지 않는다 |
| `useContextUpdate(ctx)` | 동시성 렌더링에서 업데이트를 감싸는 선택 API. 기본 동작이 이상할 때만 |
| `BridgeProvider` / `useBridgeValue` | 다른 React root(예: 3D 렌더러)로 값 전달 |

Provider는 항상 `<Ctx.Provider value={...}>`. React 19의 `<Ctx value>` 축약은 네이티브 Context 전용이다.

## 비교 방식

- 결과는 `Object.is`로 이전 값과 비교한다. shallow 비교 옵션은 없다.
- README: "selector는 같은 입력에 참조가 같은 결과를 반환해야 한다."
- 따라서 원시값이나 hook에서 이미 메모된 참조를 고른다. 여러 값이 필요하면 selector를 여러 번 호출한다.

```ts
// ✅
const filter = useItemsState((s) => s.filter)
const count = useItemsState((s) => s.visibleItems.length) // 숫자는 원시값
```

## 리렌더가 안 막힐 때 확인

1. **value 참조가 매 렌더 새로 생기나?** Provider는 value 참조가 바뀔 때만 전파한다. Compiler 미사용이면 hook 반환을 `useMemo`로 고정했는지 본다.
2. **children이 Provider 밖에서 만들어졌나?** README 한계: 전파를 멈추려면 Provider의 `children`이 Provider 밖에서 생성됐거나 `React.memo`여야 한다. Provider를 감싼 부모가 상태를 가지고 자식을 직접 렌더하면 selector와 무관하게 전부 리렌더된다. `({ children })`을 받는 얇은 Provider가 이 조건을 만족시킨다.
3. **selector가 새 객체/배열을 만드나?** 위 비교 방식 참고.
4. **actions 객체를 통째로 골랐나?** actions 참조가 안정적인지(Compiler 또는 `useMemo`/`useCallback`) 확인한다.

## selector는 렌더 밖에서도 돈다

라이브러리는 Context 값이 바뀌면 각 구독자의 selector를 직접 호출해 비교한다. 그래서 selector 안에서 `useMemo` 등 hook을 부르면 Rules of Hooks 위반이다. selector는 순수 함수로 유지하고, 계산은 hook 본문에서 끝낸다.

## 라이브러리 성격 (README 경고)

이 라이브러리의 목표는 "Concurrent React에서 Context 동작을 흉내 내는 것"이다. 리렌더 회피만이 목적이면 README는 Zustand나 `useSyncExternalStore` 구현을 권한다. 새 앱 전역 상태라면 Zustand를 먼저 고려하고, 기존 페이지 Context 컨벤션에선 이 라이브러리를 그대로 쓴다.
