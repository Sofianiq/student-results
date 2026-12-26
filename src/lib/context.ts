import { createContext, useContext } from 'react'

/** ما تشترك فيه الشاشات كلها */
export interface Shared {
  /** الدرجات والحالة مخفية (زر العين): يبقى على هذا الجهاز حتى يُظهرها الطالب */
  hidden: boolean
  toggleHidden: () => void
  /** رسالة عابرة أسفل الشاشة */
  notify: (text: string) => void
  /** تُعرض آخر نسخة محفوظة: سببه ووقتها */
  offline: false | 'network' | 'server'
  syncedAt: string | null
  loading: boolean
  refresh: () => void
}
export const SharedContext = createContext<Shared>({ hidden: false, toggleHidden: () => {}, notify: () => {}, offline: false, syncedAt: null, loading: false, refresh: () => {} })
export const useShared = () => useContext(SharedContext)
