import { Hono } from 'hono'

type Bindings = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()

// API 1: Ambil semua data tugas dari Database D1
app.get('/api/tugas', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM info_kuliah ORDER BY selesai ASC, id DESC'
  ).all()
  return c.json(results)
})

// API 2: Tambah tugas baru ke Database D1
app.post('/api/tugas', async (c) => {
  const { matkul, judul, deadline, catatan } = await c.req.json()
  if (!matkul || !judul) {
    return c.json({ error: 'Mata kuliah dan judul wajib diisi' }, 400)
  }
  await c.env.DB.prepare(
    'INSERT INTO info_kuliah (matkul, judul, deadline, catatan) VALUES (?, ?, ?, ?)'
  )
    .bind(matkul, judul, deadline || '-', catatan || '-')
    .run()
  return c.json({ success: true })
})

// API 3: Ubah status selesai (0 <-> 1) di Database D1
app.put('/api/tugas/:id/toggle', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare(
    'UPDATE info_kuliah SET selesai = CASE WHEN selesai = 0 THEN 1 ELSE 0 END WHERE id = ?'
  )
    .bind(id)
    .run()
  return c.json({ success: true })
})

// API 4: Hapus tugas dari Database D1
app.delete('/api/tugas/:id', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('DELETE FROM info_kuliah WHERE id = ?')
    .bind(id)
    .run()
  return c.json({ success: true })
})

// Halaman Utama Frontend (Vue 3 + Tailwind CSS)
app.get('/', (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>InfoKuliah - Papan Jadwal & Tugas Kelas</title>
  <script src="https://cdntailwindcss.com"></script>
  <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
</head>
<body class="bg-slate-50 text-slate-800 min-h-screen">
  <div id="app">
    <header class="bg-indigo-600 text-white shadow">
      <div class="max-w-4xl mx-auto px-4 py-5 flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">🎓 InfoKuliah</h1>
          <p class="text-indigo-100 text-sm">Papan Agenda, Pengumuman & Checklist Tugas Perkuliahan (Vue 3 + Hono + D1)</p>
        </div>
        <span class="bg-indigo-500 px-3 py-1 rounded-full text-xs font-semibold">
          {{ daftarTugas.length }} Agenda
        </span>
      </div>
    </header>

    <main class="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <section class="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
        <h2 class="font-semibold text-slate-700 mb-3">+ Tambah Info / Tugas Baru</h2>
        <form @submit.prevent="simpanTugas" class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input v-model="form.matkul" type="text" placeholder="Mata Kuliah (misal: Pemrograman Web)" required
            class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <input v-model="form.judul" type="text" placeholder="Judul Tugas / Pengumuman" required
            class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <input v-model="form.deadline" type="date"
            class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <input v-model="form.catatan" type="text" placeholder="Catatan / Link Pengumpulan"
            class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <div class="md:col-span-2 flex justify-end">
            <button type="submit"
              class="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm px-5 py-2 rounded-lg transition">
              Simpan ke Papan
            </button>
          </div>
        </form>
      </section>

      <div class="flex flex-col sm:flex-row gap-3 justify-between items-center">
        <input v-model="kataKunci" type="text" placeholder="Cari mata kuliah atau judul tugas..."
          class="w-full sm:w-80 bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <div class="flex gap-2 text-xs">
          <button @click="filterStatus = 'semua'" :class="filterStatus === 'semua' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'" class="px-3 py-1.5 rounded-lg border">Semua</button>
          <button @click="filterStatus = 'belum'" :class="filterStatus === 'belum' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'" class="px-3 py-1.5 rounded-lg border">Belum Selesai</button>
          <button @click="filterStatus = 'selesai'" :class="filterStatus === 'selesai' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'" class="px-3 py-1.5 rounded-lg border">Selesai</button>
        </div>
      </div>

      <div v-if="loading" class="text-center py-10 text-slate-400 text-sm">Memuat data dari database D1...</div>
      <div v-else-if="tugasTersaring.length === 0" class="text-center py-10 bg-white rounded-xl border border-dashed border-slate-300 text-slate-400 text-sm">
        Belum ada agenda tugas yang sesuai.
      </div>

      <section v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div v-for="item in tugasTersaring" :key="item.id"
          :class="item.selesai ? 'bg-slate-100 border-slate-200 opacity-75' : 'bg-white border-slate-200'"
          class="p-4 rounded-xl shadow-sm border flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                {{ item.matkul }}
              </span>
              <span class="text-xs text-slate-500">Deadline: {{ item.deadline }}</span>
            </div>
            <h3 :class="item.selesai ? 'line-through text-slate-500' : 'text-slate-800'" class="font-bold text-base">
              {{ item.judul }}
            </h3>
            <p class="text-sm text-slate-600 mt-1">{{ item.catatan }}</p>
          </div>

          <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <button @click="ubahStatus(item.id)"
              :class="item.selesai ? 'text-amber-600 hover:underline' : 'text-emerald-600 font-semibold hover:underline'">
              {{ item.selesai ? 'Batal Selesai' : '✓ Tandai Selesai' }}
            </button>
            <button @click="hapusTugas(item.id)" class="text-rose-500 hover:underline">Hapus</button>
          </div>
        </div>
      </section>
    </main>
  </div>

  <script>
    const { createApp, ref, computed, onMounted } = Vue

    createApp({
      setup() {
        const daftarTugas = ref([])
        const loading = ref(true)
        const kataKunci = ref('')
        const filterStatus = ref('semua')
        const form = ref({
          matkul: '',
          judul: '',
          deadline: '',
          catatan: ''
        })

        const tugasTersaring = computed(() => {
          return daftarTugas.value.filter((item) => {
            const cocokCari =
              item.matkul.toLowerCase().includes(kataKunci.value.toLowerCase()) ||
              item.judul.toLowerCase().includes(kataKunci.value.toLowerCase())
            const cocokStatus =
              filterStatus.value === 'semua' ||
              (filterStatus.value === 'belum' && item.selesai === 0) ||
              (filterStatus.value === 'selesai' && item.selesai === 1)
            return cocokCari && cocokStatus
          })
        })

        async function muatData() {
          loading.value = true
          const res = await fetch('/api/tugas')
          daftarTugas.value = await res.json()
          loading.value = false
        }

        async function simpanTugas() {
          await fetch('/api/tugas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form.value)
          })
          form.value = { matkul: '', judul: '', deadline: '', catatan: '' }
          await muatData()
        }

        async function ubahStatus(id) {
          await fetch('/api/tugas/' + id + '/toggle', { method: 'PUT' })
          await muatData()
        }

        async function hapusTugas(id) {
          if (!confirm('Hapus agenda ini?')) return
          await fetch('/api/tugas/' + id, { method: 'DELETE' })
          await muatData()
        }

        onMounted(muatData)

        return {
          daftarTugas,
          loading,
          kataKunci,
          filterStatus,
          form,
          tugasTersaring,
          simpanTugas,
          ubahStatus,
          hapusTugas
        }
      }
    }).mount('#app')
  </script>
</body>
</html>`)
})

export default app
