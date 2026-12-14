import { Hono } from 'hono'

type Bindings = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()

app.get('/api/tugas', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM info_kuliah').all()
  return c.json(results)
})

app.post('/api/tugas', async (c) => {
  const { matkul, judul, deadline } = await c.req.json()
  await c.env.DB.prepare(
    'INSERT INTO info_kuliah (matkul, judul, deadline) VALUES (?, ?, ?)'
  )
    .bind(matkul, judul, deadline)
    .run()
  return c.json({ ok: true })
})

app.get('/', (c) => {
  return c.html(`<!DOCTYPE html>
<html>
<head>
  <title>Info Kuliah</title>
  <script src="https://unpkg.com">/vue@3/dist/vue.global.js</script>
</head>
<body>
  <div id="app">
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

  <script>
    const { createApp, ref, onMounted } = Vue
    createApp({
      setup() {
        const list = ref([])
        const matkul = ref('')
        const judul = ref('')
        const deadline = ref('')

        const load = async () => {
          const res = await fetch('/api/tugas')
          list.value = await res.json()
        }

        const tambah = async () => {
          await fetch('/api/tugas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ matkul: matkul.value, judul: judul.value, deadline: deadline.value })
          })
          matkul.value = ''
          judul.value = ''
          deadline.value = ''
          load()
        }

        onMounted(load)
        return { list, matkul, judul, deadline, tambah }
      }
    }).mount('#app')
  </script>
</body>
</html>`)
})

export default app
