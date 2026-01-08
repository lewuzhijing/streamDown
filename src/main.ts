import { createApp } from "vue";
import App from "./App.vue";

// 配置 Monaco Editor Worker 路径
if (typeof window !== 'undefined') {
  try {
    // @ts-ignore
    if (!window.MonacoEnvironment) {
      // @ts-ignore
      window.MonacoEnvironment = {
        getWorkerUrl: function (moduleId: string, label: string) {
          // 使用 Vite 的 Worker 导入方式
          const baseUrl = import.meta.env.DEV 
            ? `${window.location.origin}/node_modules/monaco-editor/esm/vs`
            : '/node_modules/monaco-editor/esm/vs';
          
          if (label === 'json') {
            return `${baseUrl}/language/json/json.worker.js`;
          }
          if (label === 'css' || label === 'scss' || label === 'less') {
            return `${baseUrl}/language/css/css.worker.js`;
          }
          if (label === 'html' || label === 'handlebars' || label === 'razor') {
            return `${baseUrl}/language/html/html.worker.js`;
          }
          if (label === 'typescript' || label === 'javascript') {
            return `${baseUrl}/language/typescript/ts.worker.js`;
          }
          return `${baseUrl}/editor/editor.worker.js`;
        }
      };
    }
  } catch (error) {
    console.error('Failed to configure Monaco Editor Worker:', error);
  }
}

createApp(App).mount("#app");
