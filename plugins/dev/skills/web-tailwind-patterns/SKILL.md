---
name: web-tailwind-patterns
description: Tailwind CSS v4 팀 컨벤션. cn()(clsx + tailwind-merge), 조건부 클래스, cva/tv variants, @theme 토큰, v4 문법(bg-linear-*, outline-hidden, @utility, @custom-variant dark). Tailwind 클래스를 쓰거나 고칠 때, 스타일 리뷰·v3→v4 문법 정리 시 반드시 참조.
---

# Tailwind CSS v4 팀 컨벤션

Tailwind **v4 전용**이다. v3 문법(tailwind.config.js, purge/JIT 설정, `bg-gradient-*`)을 새로 쓰지 마라. v4 설정·토큰 상세는 [references/v4.md](references/v4.md). 확실하지 않은 유틸리티는 context7 MCP가 있으면 조회, 없으면 공식 문서(tailwindcss.com)로 확인해라.

디자인 시스템 전반(토큰 체계, 테마 설계)은 vendor 스킬 `tailwind-design-system`을 본다.

## cn() 유틸리티

클래스 병합은 항상 `cn()`으로 한다. tailwind-merge가 충돌 클래스(`px-2` vs `px-4`)를 뒤쪽 우선으로 정리해 준다.

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

```tsx
<button className={cn("rounded-md px-4 py-2", isActive && "bg-primary text-white", disabled && "opacity-50", className)} />
```

- 외부 `className`은 맨 뒤에 둔다. 호출 측이 덮어쓸 수 있어야 한다.
- 템플릿 문자열로 클래스를 이어 붙이지 마라. 충돌이 정리되지 않는다.

## 스타일 재사용 우선순위

1. **기존 컴포넌트** 재사용 — 같은 모양이 이미 있으면 그걸 쓴다.
2. **cva / tv variants** — 상태·크기 분기가 있으면 variants로 선언한다.
3. **`@apply`** — 피한다. 클래스 추적이 어려워지고 variants와 겹친다.

## 동적 클래스명 금지

Tailwind는 소스의 완전한 문자열만 감지한다. 조합된 클래스는 생성되지 않는다.

```tsx
// ❌ 생성 안 됨
<div className={`text-${color}-500`} />
// ✅ 완전한 문자열 매핑
const colorClass = { red: "text-red-500", blue: "text-blue-500" } as const;
<div className={colorClass[color]} />
```

꼭 런타임 문자열이 필요하면 CSS에 `@source inline("text-red-500")`로 safelist한다.

## v4 체크리스트

| ❌ 쓰지 마라 | ✅ v4 |
| --- | --- |
| `bg-gradient-to-r` | `bg-linear-to-r` |
| `focus:outline-none` (접근성 의도) | `focus:outline-hidden` — v4의 `outline-none`은 진짜 `outline-style: none`이라 강제 색상 모드에서 사라진다 |
| `flex-shrink-0`, `flex-grow` | `shrink-0`, `grow` |
| `bg-primary-40/90` 같은 임의 조합 | 토큰 + 투명도: `bg-primary/90` |
| `perspective-500` | `perspective-normal`(500px) 또는 `perspective-[500px]` |
| `@layer utilities { .x {} }` | `@utility x { }` |
| `darkMode: "class"` (config) | `@custom-variant dark (&:where(.dark, .dark *));` |
| tailwind.config.js `content`/`safelist` | 자동 소스 감지 + `@source`, `@source inline(...)` |
| config `theme.extend` | CSS `@theme { }` |
