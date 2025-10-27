<template>
  <div class="app-container">
    <n-config-provider :theme-overrides="themeOverrides">
      <n-message-provider>
        <router-view />
      </n-message-provider>
    </n-config-provider>
  </div>
</template>

<script setup lang="ts">
import { NConfigProvider, NMessageProvider } from 'naive-ui'
import themeOverrides from '@/assets/style/naive-ui-theme-overrides.json'
</script>

<style>
.app-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}
</style>
