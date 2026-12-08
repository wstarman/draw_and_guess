import { createApp } from 'vue'
import App from './App.vue'
import './assets/main.css'
import { registerHandlers } from './net/Handlers.ts';

registerHandlers();
createApp(App)
    .mount('#app')
