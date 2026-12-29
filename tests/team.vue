<script setup lang="ts">
import { ref } from "vue";
const user = ref({ title: "Private value" });
const teams = ref([]);
throw new Error("Do not run");
</script>
<template>
  <main class="mx-auto p-6 max-w-4xl">
    <header class="flex items-center justify-between">
      <h1>Workspace</h1>
      <RouterLink to="/projects">Projects</RouterLink>
    </header>
    <section class="grid md:grid-cols-2 gap-4 my-6">
      <article class="card" :class="'p-4 rounded-xl border'" v-for="team in teams" :key="team.id">
        <h2>{{ team.name }}</h2>
        <template v-if="team.active">
          <p>Project activity</p>
          <NuxtLink to="/read">Details</NuxtLink>
        </template>
        <p v-else>Hidden branch</p>
      </article>
      <article v-if="user" class="card p-4">
        <h2>{{ user.title }}</h2>
        <p>Studio access</p>
      </article>
      <aside v-else-if="guest">Guest view</aside>
    </section>
    <form class="grid gap-3" @submit.prevent="invite">
      <label for="email">Email</label>
      <input id="email" type="email" name="email" class="p-3 border w-full" v-model="email" />
      <input name="accessLevel" class="p-3 border w-full" placeholder="Role" />
      <button class="rounded-xl p-3 bg-blue-600 text-white">Invite</button>
    </form>
  </main>
</template>
<style scoped>
.card { background: #f3f7ff; }
form { max-width: 480px; }
</style>
<style scoped>
h1 { color: #1d4ed8; }
</style>
