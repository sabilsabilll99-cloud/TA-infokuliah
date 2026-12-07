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
// Halaman Utama Frontend (Vue 3 + CSS Internal Anti-Blokir)
app.get('/', (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>InfoKuliah - Papan Jadwal & Tugas Kelas</title>
  <script src="https://unpkg.com"></script>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #f8fafc; color: #1e293b; }
    header { background: #4f46e5; color: white; padding: 20px 16px; box-shadow: 0 2px 6px rgba(0,0,0,0.1); }
    .container { max-width: 900px; margin: 0 auto; }
    .header-flex { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    header h1 { margin: 0; font-size: 24px; }
    header p { margin: 4px 0 0; font-size: 13px; color: #e0e7ff; }
    .badge-total { background: #6366f1; padding: 6px 14px; border-radius: 99px; font-size: 12px; font-weight: 600; white-space: nowrap; }
    main { padding: 24px 16px; display: flex; flex-direction: column; gap: 20px; }
    .card { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
    .card h2 { margin: 0 0 14px; font-size: 16px; color: #334155; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    input { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; }
    input:focus { outline: none; border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79,70,229,0.15); }
    .btn-primary { background: #4f46e5; color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 14px; cursor: pointer; }
    .btn-primary:hover { background: #4338ca; }
    .toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
    .search-box { max-width: 320px; background: white; }
    .filter-group { display: flex; gap: 8px; }
    .btn-filter { background: white; border: 1px solid #cbd5e1; padding: 7px 14px; border-radius: 8px; font-size: 12px; cursor: pointer; color: #475569; }
    .btn-filter.active { background: #4f46e5; color: white; border-color: #4f46e5; font-weight: 600; }
    .grid-tugas { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .tugas-card { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between; gap: 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.03); }
    .tugas-card.selesai { background: #f1f5f9; opacity: 0.75; }
    .tugas-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    .matkul-tag { background: #eef2ff; color: #4338ca; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 99px; }
    .deadline-text { font-size: 12px; color: #64748b; }
    .tugas-title { margin: 4px 0; font-size: 16px; font-weight: 700; color: #0f172a; }
    .tugas-title.coret { text-decoration: line-through; color: #64748b; }
    .tugas-note { margin: 4px 0 0; font-size: 13px; color: #475569; }
    .tugas-actions { display: flex; justify-content: space-between; padding-top: 10px; border-top: 1px solid #f1f5f9; font-size: 12px; }
    .btn-link { background: none; border: none; padding: 0; cursor: pointer; font-weight: 600; font-size: 12px; }
    .btn-done { color: #059669; }
    .btn-undo { color: #d97706; }
    .btn-del { color: #e11d48; }
    .empty-box { text-align: center; padding: 36px; background: white; border: 1px dashed #cbd5e1; border-radius: 12px; color: #94a3b8; font-size: 14px; }
  </style>
</head>
<body>
  <div id="app">
    <header>
      <div class="container header-flex">
        <div>
          <h1>🎓 InfoKuliah</h1>
          <p>Papan Agenda, Pengumuman & Checklist Tugas Perkuliahan (Vue 3 + Hono + D1)</p>
        </div>
        <span class="badge-total">{{ daftarTugas.length }} Agenda</span>
      </div>
    </header>

    <main class="container">
      <section class="card">
        <h2>+ Tambah Info / Tugas Baru</h2>
        <form @submit.prevent="simpanTugas">
          <div class="form-grid">
            <input v-model="form.matkul" type="text" placeholder="Mata Kuliah (misal: Pemrograman Web)" required />
            <input v-model="form.judul" type="text" placeholder="Judul Tugas / Pengumuman" required />
            <input v-model="form.deadline" type="date" />
            <input v-model="form.catatan" type="text" placeholder="Catatan / Link Pengumpulan" />
          </div>
          <div style="margin-top: 14px; text-align: right;">
            <button type="submit" class="btn-primary">Simpan ke Papan</button>
          </div>
        </form>
      </section>

      <div class="toolbar">
        <input v-model="kataKunci" type="text" placeholder="Cari mata kuliah atau judul tugas..." class="search-box" />
        <div class="filter-group">
          <button @click="filterStatus = 'semua'" :class="['btn-filter', filterStatus === 'semua' ? 'active' : '']">Semua</button>
          <button @click="filterStatus = 'belum'" :class="['btn-filter', filterStatus === 'belum' ? 'active' : '']">Belum Selesai</button>
          <button @click="filterStatus = 'selesai'" :class="['btn-filter', filterStatus === 'selesai' ? 'active' : '']">Selesai</button>
        </div>
      </div>

      <div v-if="loading" class="empty-box">Memuat data dari database D1...</div>
      <div v-else-if="tugasTersaring.length === 0" class="empty-box">Belum ada agenda tugas yang sesuai.</div>

      <section v-else class="grid-tugas">
        <div v-for="item in tugasTersaring" :key="item.id" :class="['tugas-card', item.selesai ? 'selesai' : '']">
          <div>
            <div class="tugas-top">
              <span class="matkul-tag">{{ item.matkul }}</span>
              <span class="deadline-text">Deadline: {{ item.deadline }}</span>
            </div>
            <h3 :class="['tugas-title', item.selesai ? 'coret' : '']">{{ item.judul }}</h3>
            <p class="tugas-note">{{ item.catatan }}</p>
          </div>
          <div class="tugas-actions">
            <button @click="ubahStatus(item.id)" :class="['btn-link', item.selesai ? 'btn-undo' : 'btn-done']">
              {{ item.selesai ? 'Batal Selesai' : '✓ Tandai Selesai' }}
            </button>
            <button @click="hapusTugas(item.id)" class="btn-link btn-del">Hapus</button>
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
        const form = ref({ matkul: '', judul: '', deadline: '', catatan: '' })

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
          daftarTugas, loading, kataKunci, filterStatus, form,
          tugasTersaring, simpanTugas, ubahStatus, hapusTugas
        }
      }
    }).mount('#app')
  </script>
</body>
</html>`)
})

export default app
