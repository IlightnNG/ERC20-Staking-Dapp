/// <reference types="vite/client" />

/** 后备类型：在未安装 node_modules 时让 TS 能解析 React，安装依赖后由 @types/react 提供完整类型 */
declare module 'react' {
  export const useState: <S>(initial: S | (() => S)) => [S, (value: S | ((prev: S) => S)) => void]
  export function useCallback<T extends (...args: any[]) => any>(fn: T, deps: unknown[]): T
  export function useEffect(effect: () => void | (() => void), deps?: unknown[]): void
  export const StrictMode: (props: { children?: unknown }) => any
  export default unknown
}
declare module 'react-dom/client' {
  export function createRoot(container: Element | DocumentFragment): { render(children: unknown): void }
}
declare module 'react/jsx-runtime' {
  export const jsx: (type: unknown, props: unknown, key?: string) => unknown
  export const jsxs: (type: unknown, props: unknown, key?: string) => unknown
  export const Fragment: unknown
}
declare module 'react/jsx-dev-runtime' {
  export const jsxDEV: unknown
  export const Fragment: unknown
}

/** 后备：内建 JSX 标签（div、button 等）的类型，安装 @types/react 后由 React 提供 */
declare global {
  namespace JSX {
    interface IntrinsicElements {
      [elem: string]: Record<string, unknown> | { children?: unknown; style?: unknown }
    }
  }
}

interface ImportMetaEnv {
  readonly VITE_RPC_URL: string
  readonly VITE_CHAIN_ID: string
  readonly VITE_STAKING_TOKEN_ADDRESS: string
  readonly VITE_STAKING_ADDRESS: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
