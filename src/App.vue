<script setup lang="ts">
import { ref, onMounted } from 'vue'

interface Tugas {
  id: number
  matkul: string
  judul: string
  deadline: string
}

const list = ref<Tugas[]>([])
const matkul = ref('')
const judul = ref('')
const deadline = ref('')

const load = async () => {
  const res = await fetch('/api/tugas')
  list.value = await res.json()
}

const tambah = async () => {
  if (!matkul.value || !judul.value) return
  await fetch('/api/tugas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matkul: matkul.value,
      judul: judul.value,
      deadline: deadline.value
    })
  })
  matkul.value = ''
  judul.value = ''
  deadline.value = ''
  load()
}

onMounted(load)
</script>

<template>
  <div>
    <h3>Daftar Tugas Kuliah</h3>
    <input v-model="matkul" placeholder="Mata kuliah" />
    <input v-model="judul" placeholder="Judul tugas" />
    <input v-model="deadline" placeholder="Deadline" />
    <button @click="tambah">Simpan</button>

    <ul>
      <li v-for="item in list" :key="item.id">
        {{ item.matkul }} - {{ item.judul }} ({{ item.deadline }})
      </li>
    </ul>
  </div>
</template>
