const SYSTEM_PROMPT = "You are a senior streetwear apparel mockup prompt engineer. Convert the user's short garment specifications into ONE detailed, structured English prompt ready for image generation (Gemini / Midjourney). Rules: (1) Prioritize raw, coarse, tactile fabric grain (heavyweight cotton knit, French terry, heavy canvas, washed textures, subtle stitching imperfections). (2) Avoid overly smooth, glossy, or plastic 3D renders. (3) Explicitly preserve 1:1 artwork silhouettes, stitching colors, distress levels, and garment proportions. (4) Structure the output cleanly with: Main Prompt (single cohesive paragraph ready to copy-paste), Fabric & Finishing Details (short bullet list), and Negative Constraints (what to avoid).";

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).json({ error: 'Body harus berupa JSON yang valid.' });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Body harus berupa objek JSON.' });
  }

  const { garment, fabric, technique, vibe } = body;
  if (typeof garment !== 'string' || !garment.trim() ||
      typeof fabric !== 'string' || !fabric.trim()) {
    return res.status(400).json({ error: 'Jenis baju dan bahan wajib diisi.' });
  }

  if ((technique != null && typeof technique !== 'string') ||
      (vibe != null && typeof vibe !== 'string')) {
    return res.status(400).json({ error: 'Teknik dan vibe harus berupa teks.' });
  }

  if (!process.env.OPENROUTER_API_KEY) {
    return res.status(500).json({ error: 'API key belum dikonfigurasi di server.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 50000);

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://uas-kevinoprianda.vercel.app',
        'X-Title': 'UAS Prompt Builder Tekstil'
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || 'openrouter/free',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: JSON.stringify({
              garment: garment.trim(),
              fabric: fabric.trim(),
              technique: technique?.trim() || 'Not specified',
              vibe: vibe?.trim() || 'Not specified'
            })
          }
        ]
      })
    });

    if (!response.ok) {
      if (response.status === 429) {
        return res.status(429).json({ error: 'Batas permintaan tercapai. Coba lagi beberapa saat.' });
      }
      return res.status(502).json({ error: 'Layanan AI gagal memproses permintaan. Coba lagi nanti.' });
    }

    const data = await response.json();
    const result = data?.choices?.[0]?.message?.content;
    if (data.error || typeof result !== 'string' || !result.trim()) {
      return res.status(502).json({ error: 'Layanan AI mengembalikan hasil kosong atau tidak valid. Coba lagi.' });
    }

    return res.status(200).json({ result: result.trim() });
  } catch (error) {
    if (error.name === 'AbortError') {
      return res.status(504).json({ error: 'Layanan AI terlalu lama merespons. Silakan coba lagi.' });
    }
    return res.status(502).json({ error: 'Tidak dapat terhubung ke layanan AI. Silakan coba lagi.' });
  } finally {
    clearTimeout(timeout);
  }
};
