<script setup lang="ts">
import { watch } from 'vue';
import { RouterView, useRouter } from 'vue-router';
import { session } from './api/ndfx-client';

const router = useRouter();
watch(session, (value) => {
  if (!value) void router.replace({ name: 'login' });
});
</script>

<template>
  <RouterView />
</template>
