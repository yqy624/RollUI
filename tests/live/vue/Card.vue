<script setup>
defineProps(["item"]);
defineEmits(["select"]);
</script>
<template>
  <article><h2>{{item}}</h2><button type="button" @click="$emit('select')">Open</button></article>
</template>
