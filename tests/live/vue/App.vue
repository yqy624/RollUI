<script setup>
import {ref} from "vue";
import Card from "./Card.vue";
import "./style.css";
const items = ["North","South"];
const name=ref("");
const result=ref("Ready");
</script>
<template>
  <main>
    <h1>Team</h1>
    <a href="#all">All members</a>
    <section><Card v-for="item in items" :key="item" :item="item" @select="result=item"/></section>
    <form @submit.prevent="result='Hello '+name">
      <input aria-label="Name" v-model="name" required><button>Save</button>
    </form>
    <output>{{result}}</output>
  </main>
</template>
