<script setup>
import AstLab from '../components/AstLab.vue'
</script>

<template>
  <div class="lab-view">
    <AstLab />
  </div>
</template>

<style scoped>
.lab-view {
  height: calc(100vh - 120px);
  display: flex;
  flex-direction: column;
}
</style>
