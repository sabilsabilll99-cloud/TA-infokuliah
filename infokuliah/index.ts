import { Hono } from 'hono'

type Bindings = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Bindings }>()

// API: Ambil semua info & tugas kuliah
app.get('/api/tugas', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM info_kuliah ORDER BY selesai ASC, id DESC'
  ).all()
  return c.json(results)
})

// API: Tambah info / tugas baru
app.post('/api/tugas', async (c) => {
  const { matkul, judul, deadline, catatan } = await c.req.json()
  if (!matkul || !judul) return c.json({ error: 'Matkul dan judul wajib diisi' }, 400)
  await c.env.DB.prepare(
    'INSERT INTO info_kuliah (matkul, judul, deadline, catatan) VALUES (?, ?, ?, ?)'
  )
    .bind(matkul, judul, deadline || '-', catatan || '')
    .run()
  return c.json({ success: true })
})

// API: Tandai selesai / belum selesai
app.put('/api/tugas/:id/toggle', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare(
    'UPDATE info_kuliah SET selesai = CASE WHEN selesai = 1 THEN 0 ELSE 1 END WHERE id = ?'
  )
    .bind(id)
    .run()
  return c.json({ success: true })
})

// API: Hapus tugas
app.delete('/api/tugas/:id', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('DELETE FROM info_kuliah WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// Halaman Utama (Dashboard Kartu InfoKuliah)
app.get('/', (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>InfoKuliah - Papan Jadwal & Tugas Kelas</title>
  <script src="https://tailwindcss.com"></script>
</head>
<body class="bg-slate-50 text-slate-800 min-h-screen">
  <header class="bg-indigo-600 text-white shadow">
    <div class="max-w-4xl mx-auto px-4 py-5 flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">🎓 InfoKuliah</h1>
        <p class="text-indigo-100 text-sm">Papan Agenda, Pengumuman & Checklist Tugas Perkuliahan</p>
      </div>
      <span id="counter" class="bg-indigo-500 px-3 py-1 rounded-full text-xs font-semibold">0 Agenda</span>
    </div>
  </header>

  <main class="max-w-4xl mx-auto px-4 py-6 space-y-6">
    <section class="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
      <h2 class="font-semibold text-slate-700 mb-3">+ Tambah Info / Tugas Baru</h2>
      <form id="formTugas" class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input id="matkul" type="text" required placeholder="Mata Kuliah (misal: Pemrograman Web)"
          class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <input id="judul" type="text" required placeholder="Judul Tugas / Info (misal: Progres 1 Website)"
          class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <input id="deadline" type="text" placeholder="Deadline / Jadwal (misal: Rabu, 9 Des)"
          class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <input id="catatan" type="text" placeholder="Catatan / Link Pengumpulan (opsional)"
          class="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <div class="md:col-span-2 flex justify-end">
          <button type="submit"
            class="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm px-5 py-2.5 rounded-lg transition">
            Simpan ke Papan
          </button>
        </div>
      </form>
    </section>

    <div class="flex flex-col sm:flex-row gap-2 justify-between items-center">
      <input id="cari" type="text" placeholder="Cari mata kuliah atau judul tugas..."
        class="w-full sm:w-72 bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm" />
      <p class="text-xs text-slate-500">Klik tombol centang untuk menandai tugas selesai</p>
    </div>

    <section id="daftarKartu" class="grid grid-cols-1 md:grid-cols-2 gap-4"></section>
  </main>

  <script>
    let semuaData = [];

    async function muatData() {
      const res = await fetch('/api/tugas');
      semuaData = await res.json();
      tampilkanKartu();
    }

    function tampilkanKartu() {
      const kata = document.getElementById('cari').value.toLowerCase();
      const filtered = semuaData.filter(item =>
        item.matkul.toLowerCase().includes(kata) || item.judul.toLowerCase().includes(kata)
      );
      document.getElementById('counter').textContent = filtered.length + ' Agenda';

      const wadah = document.getElementById('daftarKartu');
      if (!filtered.length) {
        wadah.innerHTML = '<div class="md:col-span-2 text-center py-12 text-slate-400 bg-white rounded-xl border border-dashed">Belum ada info atau tugas kuliah. Tambahkan di atas!</div>';
        return;
      }

      wadah.innerHTML = filtered.map(item => \`
        <div class="bg-white p-4 rounded-xl border \${item.selesai ? 'border-emerald-200 bg-emerald-50/40 opacity-75' : 'border-slate-200'} shadow-sm flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                \${item.matkul}
              </span>
              <span class="text-xs text-slate-500">⏰ \${item.deadline || '-'}</span>
            </div>
            <h3 class="font-bold text-base \${item.selesai ? 'line-through text-slate-400' : 'text-slate-800'}">
              \${item.judul}
            </h3>
            \${item.catatan ? \`<p class="text-xs text-slate-600 mt-1">\${item.catatan}</p>\` : ''}
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-100">
            <button onclick="ubahStatus(\${item.id})"
              class="text-xs font-medium px-3 py-1.5 rounded-lg \${item.selesai ? 'bg-emerald-600 text-white' : 'bg-slate-100 hover:bg-emerald-100 text-slate-700'}">
              \${item.selesai ? '✓ Selesai' : 'Tandai Selesai'}
            </button>
            <button onclick="hapusData(\${item.id})" class="text-xs text-rose-500 hover:text-rose-700 font-medium">
              Hapus
            </button>
          </div>
        </div>
      \`).join('');
    }

    document.getElementById('formTugas').addEventListener('submit', async (e) => {
      e.preventDefault();
      await fetch('/api/tugas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matkul: document.getElementById('matkul').value,
          judul: document.getElementById('judul').value,
          deadline: document.getElementById('deadline').value,
          catatan: document.getElementById('catatan').value,
        })
      });
      e.target.reset();
      muatData();
    });

    async function ubahStatus(id) {
      await fetch('/api/tugas/' + id + '/toggle', { method: 'PUT' });
      muatData();
    }

    async function hapusData(id) {
      if (!confirm('Hapus agenda ini?')) return;
      await fetch('/api/tugas/' + id, { method: 'DELETE' });
      muatData();
    }

    document.getElementById('cari').addEventListener('input', tampilkanKartu);
    muatData();
  </script>
</body>
</html>`)
})

export default app
