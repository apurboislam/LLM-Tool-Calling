# LLM Tool Calling

A minimal Node.js example of **LLM tool calling** (function calling) through [OpenRouter](https://openrouter.ai).

The model never runs code. It only *asks* for a function call; your code runs it and sends the result back. This repo shows that loop in about 80 lines.

## How it works

1. Send the user's question plus a list of tool definitions (name, description, JSON schema).
2. The model replies with `tool_calls` instead of text.
3. Run the matching local function and append the result as a `role: "tool"` message.
4. Repeat until the model answers in plain text (max 5 turns).

```mermaid
sequenceDiagram
    participant C as Your code
    participant M as LLM

    C->>M: question + tools
    loop until answer
        M-->>C: tool_calls
        Note over C: run function
        C->>M: tool result
    end
    M-->>C: final answer
```

Every request and response is printed, so you can see exactly what goes over the wire.

The example tool is `get_current_datetime(timezone)`.

## Request / response shapes

Request body (`POST https://openrouter.ai/api/v1/chat/completions`):

```json
{
  "model": "openai/gpt-6-luna",
  "messages": [
    { "role": "user", "content": "What is the date and time in Dhaka right now?" }
  ],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "get_current_datetime",
        "description": "Get the current date and time for a timezone",
        "parameters": {
          "type": "object",
          "properties": {
            "timezone": { "type": "string", "description": "IANA timezone, e.g. Asia/Dhaka" }
          },
          "required": ["timezone"]
        }
      }
    }
  ]
}
```

**Turn 1 response**: the model asks for a tool (`finish_reason: "tool_calls"`). `arguments` is a JSON *string*.

```json
{
  "choices": [{
    "finish_reason": "tool_calls",
    "message": {
      "role": "assistant",
      "content": null,
      "tool_calls": [{
        "type": "function",
        "id": "call_dd276e34d288452da323eae07d926818",
        "function": {
          "name": "get_current_datetime",
          "arguments": "{\"timezone\":\"Asia/Dhaka\"}"
        }
      }]
    }
  }],
  "usage": { "prompt_tokens": 71, "completion_tokens": 21, "total_tokens": 92 }
}
```

**Turn 2 request**: append the assistant message as received, then the tool result. `tool_call_id` must match the call's `id`; `content` is a string.

```json
"messages": [
  { "role": "user", "content": "What is the date and time in Dhaka right now?" },
  { "role": "assistant", "content": null, "tool_calls": [ /* as received above */ ] },
  {
    "role": "tool",
    "tool_call_id": "call_dd276e34d288452da323eae07d926818",
    "content": "{\"timezone\":\"Asia/Dhaka\",\"datetime\":\"Monday, December 14, 2026 at 7:32:46 PM GMT+6\"}"
  }
]
```

**Turn 2 response**: plain text (`finish_reason: "stop"`), no `tool_calls`, so the loop ends.

```json
{
  "choices": [{
    "finish_reason": "stop",
    "message": {
      "role": "assistant",
      "content": "It\u2019s Monday, December 14, 2026, at 7:32 PM in Dhaka (UTC+6)."
    }
  }],
  "usage": { "prompt_tokens": 134, "completion_tokens": 30, "total_tokens": 164 }
}
```

Responses also carry extra fields (`id`, `provider`, `refusal`, `reasoning`, cost details); trimmed above.

## Run

```bash
npm install
export OPENROUTER_API_KEY=sk-or-...
node index.js "What time is it in Tokyo?"
```

With no argument it asks for the current time in Dhaka.

## Add your own tool

1. Add its schema to `tools`.
2. Add a function with the same name to `functions`.

Change `MODEL` in `index.js` to any OpenRouter model that supports tool calling.
