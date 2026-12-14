// npm install axios
// OPENROUTER_API_KEY=sk-or-... node index.js "what time is it now?"
const axios = require('axios');

const URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = 'openai/gpt-6-luna';

// 1. What the model SEES: only a name, description and parameter schema
const tools = [
  {
    type: 'function',
    function: {
      name: 'get_current_datetime',
      description: 'Get the current date and time for a timezone',
      parameters: {
        type: 'object',
        properties: {
          timezone: { type: 'string', description: 'IANA timezone, e.g. Asia/Dhaka' },
        },
        required: ['timezone'],
      },
    },
  },
];

// 2. What actually RUNS: your own code, on your machine
const functions = {
  get_current_datetime: ({ timezone }) => ({
    timezone,
    datetime: new Date().toLocaleString('en-US', {
      timeZone: timezone,
      dateStyle: 'full',
      timeStyle: 'long',
    }),
  }),
};

const show = (title, data) =>
  console.log(`\n===== ${title} =====\n${JSON.stringify(data, null, 2)}`);

async function main() {
  const question = process.argv[2] || 'What is the date and time in Dhaka right now?';
  const messages = [{ role: 'user', content: question }];

  // Loop until the model answers in text instead of asking for a tool
  for (let turn = 1; turn <= 5; turn++) {
    show(`REQUEST ${turn}: messages sent`, messages);

    const { data } = await axios.post(
      URL,
      { model: MODEL, messages, tools },
      { headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` } }
    );
    show(`RAW RESPONSE ${turn}`, data);
    const choice = data.choices[0];
    const reply = choice.message;
    show(`RESPONSE ${turn} (finish_reason: ${choice.finish_reason})`, reply);

    // Keep the model's message in history, exactly as received
    messages.push(reply);

    if (!reply.tool_calls?.length) {
      console.log(`\nFINAL ANSWER: ${reply.content}`);
      return;
    }

    // The model only ASKED. We run the function and send the result back.
    for (const call of reply.tool_calls) {
      let result;
      try {
        const args = JSON.parse(call.function.arguments); // arguments is a JSON string
        result = functions[call.function.name](args);
      } catch (err) {
        result = { error: err.message };
      }

      messages.push({
        role: 'tool',
        tool_call_id: call.id, // links this result to that request
        content: JSON.stringify(result),
      });
    }
  }
}

main().catch((err) => console.error(err.response?.data || err.message));
