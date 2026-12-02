import { createApp } from 'vue';
import App from './App.vue';

document.documentElement.lang = chrome.i18n.getMessage('locale');
document.title = chrome.i18n.getMessage('appName');

createApp(App).mount('#app');
