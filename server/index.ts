import { Hono } from 'hono'

const app = new Hono<{ Bindings: Env }>()

app.get('/api/tugas', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM info_kuliah').all()
  return c.json(results)
})

app.post('/api/tugas', async (c) => {
  const { matkul, judul, deadline } = await c.req.json<{
    matkul: string
    judul: string
    deadline: string
  }>()
  await c.env.DB.prepare(
    'INSERT INTO info_kuliah (matkul, judul, deadline) VALUES (?, ?, ?)'
  )
    .bind(matkul, judul, deadline)
    .run()
  return c.json({ ok: true })
})

export default app
