import type { Api } from './api'
import { createDemoApi, type DemoControls } from './demo'
import { createLiveApi } from './live'

// Demo (sample data, in the browser only) when built with VITE_DEMO=1 or opened with ?demo in the address.
export const IS_DEMO = import.meta.env.VITE_DEMO === '1' || /[?&]demo\b/.test(location.search)
const instance = IS_DEMO ? createDemoApi() : createLiveApi()
export const api: Api = instance
export const demo: DemoControls | null = IS_DEMO ? (instance as Api & { demo: DemoControls }).demo : null
if (IS_DEMO) (window as unknown as { __demo: DemoControls | null }).__demo = demo
