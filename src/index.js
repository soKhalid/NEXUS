 import express from 'express';
import cors from 'cors';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.get('/', (req, res) => {
  res.json({ status: 'NEXUS online' });
});

app.post('/query', async (req, res) => {
  const { transcript } = req.body;
  if (!transcript) return res.status(400).json({ error: 'No transcript provided' });

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: `You are NEXUS, a wearable AI assistant running on smart glasses.
Your responses must be extremely concise — maximum 2 lines, 10 words each.
Always respond in JSON format:
{
  "mode": "answer" | "research" | "agent",
  "display": "short text for glasses display",
  "full": "slightly longer response if needed"
}`,
      messages: [{ role: 'user', content: transcript }],
    });

    const raw = response.content[0].text;
    const clean = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    res.json(parsed);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'NEXUS error', detail: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`NEXUS running on port ${PORT}`));
