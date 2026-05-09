import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useDocumentStore } from '@/stores/document'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/views/HomeView.vue')
    },
    {
      path: '/editor',
      name: 'editor',
      component: () => import('@/views/EditorView.vue'),
      beforeEnter: (_to, _from, next) => {
        const store = useDocumentStore()
        if (store.isEmpty) {
          ElMessage.warning('Import a PDF first')
          next({ name: 'home' })
          return
        }
        next()
      }
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: { name: 'home' }
    }
  ]
})
