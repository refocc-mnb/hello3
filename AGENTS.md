不执行命令，只修改文件

前端：nuxt nuxtui axios、SSG页面

后端：nodejs express POST 数据存储用json 

## Project Structure & Module Organization

This is a Nuxt 4 application using Vue 3, TypeScript, Tailwind CSS, and Nuxt UI. Application source lives in `app/`: `app.vue` defines the root shell, `pages/` contains route components, and `assets/css/main.css` imports Tailwind and Nuxt UI styles. Static files that must be served directly belong in `public/`, such as `fav.jpg`, `pay.jpg`, and `robots.txt`. Generated output and caches (`.nuxt/`, `.output/`, `dist/`, `node_modules/`) should not be edited by hand.


The app is configured with `baseURL: '/shop/'` in `nuxt.config.ts`; verify routes and assets under that path before deployment.

## Coding Style & Naming Conventions

Write Vue single-file components with `<script setup lang="ts">` and keep route files in `app/pages/` named after their route paths, for example `submit.php.vue`. Prefer Composition API helpers such as `ref`, `computed`, `reactive`, and lifecycle hooks. Use two-space indentation in Vue, TypeScript, and JSON files. Style UI with Tailwind utility classes and Nuxt UI components (`UApp`, `UButton`, `UPage`) before adding custom CSS. Keep shared global CSS in `app/assets/css/main.css`.




## Agent-Specific Instructions

Do not modify generated directories or dependency files unless the task requires it. Preserve existing Chinese UI text and confirm encoding before editing text that appears garbled in the terminal.
