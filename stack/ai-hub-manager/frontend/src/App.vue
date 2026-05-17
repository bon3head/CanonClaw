<script setup>
// Application shell — Win95 title bar + nav across the five hub views.
import { routes } from './router.js'

const navItems = routes.map((r) => ({ path: r.path, label: r.name }))
</script>

<template>
  <div class="app">
    <header class="titlebar">
      <span>&#9619; ANTONIO STACK &mdash; AI HUB MANAGER &#9619;</span>
    </header>
    <nav class="nav">
      <router-link
        v-for="item in navItems"
        :key="item.path"
        :to="item.path"
        class="nav__btn"
      >
        {{ item.label }}
      </router-link>
    </nav>
    <main class="content">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.app {
  min-height: 100vh;
}

.titlebar {
  background: linear-gradient(
    90deg,
    var(--win95-title-bg-start),
    var(--win95-title-bg-end)
  );
  color: var(--color-foreground);
  font-family: var(--win95-font);
  font-weight: bold;
  padding: var(--primitive-spacing-sm);
}

.nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--primitive-spacing-xs);
  background: var(--win95-bg);
  padding: var(--primitive-spacing-xs);
}

.nav__btn {
  background: var(--win95-bg);
  color: var(--win95-text);
  box-shadow: var(--win95-shadow);
  padding: var(--primitive-spacing-xs) var(--primitive-spacing-md);
  font-family: var(--win95-font);
  text-decoration: none;
  text-transform: uppercase;
}

.nav__btn.router-link-active {
  background: var(--color-accent);
  color: var(--color-background);
}

.content {
  padding: var(--primitive-spacing-md);
}
</style>
