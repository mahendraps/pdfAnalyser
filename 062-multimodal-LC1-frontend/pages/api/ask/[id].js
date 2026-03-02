const BACKEND_PROXY_TARGET = process.env.BACKEND_PROXY_TARGET || 'http://127.0.0.1:8000';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ detail: 'Method not allowed' });
  }

  const { id } = req.query;
  const question = req.body?.question;

  if (!id) {
    return res.status(400).json({ detail: 'Missing PDF id' });
  }

  if (!question || typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ detail: 'Question is required' });
  }

  try {
    const backendResponse = await fetch(
      `${BACKEND_PROXY_TARGET}/pdfs/${encodeURIComponent(id)}/ask`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      }
    );

    const raw = await backendResponse.text();

    if (!raw) {
      return res.status(backendResponse.status).json({
        detail: backendResponse.ok
          ? 'No response body from backend'
          : 'Backend returned an empty error response',
      });
    }

    try {
      const payload = JSON.parse(raw);
      return res.status(backendResponse.status).json(payload);
    } catch {
      return res.status(backendResponse.status).json({ detail: raw });
    }
  } catch (error) {
    return res.status(502).json({
      detail: `Ask proxy failed: ${error?.message || 'Unknown proxy error'}`,
    });
  }
}
