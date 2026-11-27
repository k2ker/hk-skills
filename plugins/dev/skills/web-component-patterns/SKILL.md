---
name: web-component-patterns
description: React 컴포넌트 작성 컨벤션. 기존 UI 컴포넌트 재사용 우선, X.tsx / X.variants.ts / X.stories.tsx 파일 분리, Modal open/onClose 계약, 레이아웃을 맞춘 Skeleton, React 19 ref-as-prop. 새 컴포넌트를 만들거나 컴포넌트를 리팩터링할 때 반드시 참조.
---

# 컴포넌트 패턴

## 1. 만들기 전에 찾아라

새 컴포넌트를 만들기 전에 프로젝트의 컴포넌트 디렉터리(`components/ui` 등)를 먼저 뒤진다. Button·Modal·Input 같은 기본 요소가 있으면 그걸 쓰거나 variant를 추가한다. 비슷한 컴포넌트가 둘이 되면 디자인이 갈라진다.

## 2. 위치·파일 분리

- `components/` vs `_components/`, 공용 vs feature 전용 위치는 **프로젝트의 기존 컨벤션을 따른다.** 없으면 공용은 공용 디렉터리, 한 화면 전용은 그 화면 옆에 둔다.
- 한 컴포넌트 = 한 폴더 또는 같은 이름 파일 묶음:
  - `X.tsx` — 컴포넌트
  - `X.variants.ts` — cva/tv variants (스타일 분기가 있을 때만)
  - `X.stories.tsx` — Storybook (프로젝트가 Storybook을 쓰면)

variants를 분리하면 스타일 변경이 로직 diff와 섞이지 않는다. cva·컴포지션 상세는 vendor 스킬 `shadcn`을 본다.

## 3. Modal 계약

모달은 **제어형**으로 만든다. 열림 상태는 부모가 가진다.

```tsx
type Props = { open: boolean; onClose: () => void };
```

- 내부에서 열림 상태를 따로 들지 마라.
- 닫기(ESC, 배경 클릭, 닫기 버튼)는 전부 `onClose`로 모은다.
- 포털 대상·z-index는 프로젝트의 기존 Modal/Dialog를 따른다.

## 4. Skeleton

로딩 UI는 `XSkeleton`을 본 컴포넌트 **옆(sibling)** 에 두고 실제 레이아웃(크기·간격·개수)을 그대로 맞춘다. 레이아웃이 다르면 로딩→완료 시 화면이 튄다. Suspense fallback에 그대로 넣는다.

## 5. ref (React 19)

`forwardRef`를 쓰지 마라. React 19는 `ref`를 일반 prop으로 받는다.

```tsx
function Input({ ref, className, ...props }: React.ComponentProps<"input">) {
  return <input ref={ref} className={cn("h-10 rounded-md", className)} {...props} />;
}
```

## 6. 기본 규칙

- props는 `React.ComponentProps<"button">` 등을 확장하고 `className`을 받아 `cn()`으로 병합한다.
- 스타일 규칙은 `web-tailwind-patterns`를 따른다.
