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
    // First pass — route the intent
    const router = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 200,
      system: `You are NEXUS, a wearable AI assistant on smart glasses.
Classify the user's query into one of these modes:
- "answer": general knowledge, no live data needed
- "research": needs current/live information (weather, time, news, prices)
- "agent": needs to do something (calendar, email, reminders)
Respond ONLY with JSON: { "mode": "answer" | "research" | "agent" }`,
      messages: [{ role: 'user', content: transcript }],
    });

    const routerRaw = router.content[0].text.replace(/```json|```/g, '').trim();
    const { mode } = JSON.parse(routerRaw);

    let display = '';
    let full = '';

    if (mode === 'answer') {
      // Direct Claude answer
      const answer = await client.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 300,
        system: `You are NEXUS on smart glasses. Be extremely concise.
Respond ONLY with JSON: { "display": "max 8 words", "full": "max 2 sentences" }`,
        messages: [{ role: 'user', content: transcript }],
      });
      const parsed = JSON.parse(answer.content[0].text.replace(/```json|```/g, '').trim());
      display = parsed.display;
full = parsed.full.replace(/<cite[^>]*>|<\/cite>/g, '').trim();
    } else if (mode === 'research') {
  const research = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    tools: [{ type: 'web_search_20250305', name: 'web_search' }],
    system: `You are NEXUS on smart glasses. Search for the answer, then respond ONLY with JSON:
{ "display": "max 8 words for glasses screen", "full": "max 2 sentences with the real answer" }
No preamble, no markdown, just the JSON.`,
    messages: [{ role: 'user', content: transcript }],
  });

  console.log('RESEARCH BLOCKS:', JSON.stringify(research.content, null, 2));

  const textBlock = research.content.filter(b => b.type === 'text').pop();
  if (textBlock) {
    try {
      const parsed = JSON.parse(textBlock.text.replace(/```json|```/g, '').trim());
      display = parsed.display;
      full = parsed.full;
    } catch(e) {
      console.log('RAW TEXT:', textBlock.text);
      display = textBlock.text.slice(0, 60);
      full = textBlock.text;
    }
  } else {
    display = 'Search complete';
    full = 'Could not extract result.';
  }

    } else if (mode === 'agent') {
      // Placeholder for now
      display = 'Agent mode coming soon';
      full = 'Calendar and email actions will be available soon.';
    }

    res.json({ mode, display, full });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'NEXUS error', detail: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`NEXUS running on port ${PORT}`));