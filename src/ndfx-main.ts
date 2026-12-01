import { createApp } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from './NdfxApp.vue';
import { session } from './api/ndfx-client';
import LoginPage from './views/LoginPage.vue';
import NdfxResults from './views/ndfx/NdfxResults.vue';
import './ndfx.css';

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/login', name: 'login', component: LoginPage },
    { path: '/ndfx/ndfxImageColorResult', name: 'results', component: NdfxResults },
    { path: '/:pathMatch(.*)*', redirect: { name: 'results' } },
  ],
});

router.beforeEach((to) => {
  if (!session.value && to.name !== 'login') return { name: 'login' };
  if (session.value && to.name === 'login') return { name: 'results' };
});

createApp(App).use(router).mount('#app');
