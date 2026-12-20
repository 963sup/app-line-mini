# OpenAI Integration

Bootstrap injects four server capabilities. [Recognition adapters](../../../contexts/engagement/adapters/outbound/recognition) supply task instructions and schemas. [Conversation adapters](../../../contexts/communication/adapters/outbound/integrations/) map evidence and outcomes. Source use cases authorize each request and decide whether to adopt results.

- [Responses](responses/openai-responses.server.ts) handles structured text and diagnostics. [Decoding](responses/openai-responses.response.ts) rejects incomplete output, refusals and malformed JSON.
- [Documents](files/openai-documents.server.ts) sends PDF or image input through Responses. This module does not upload persistent files.
- [Embeddings](embeddings/openai-embeddings.server.ts) validates the supplied model, 512 finite coordinates and unique input positions before restoring input order.
- [Audio](audio/openai-transcription.server.ts) sends multipart transcription requests. Unsupported media and missing credentials remain distinct.

[Transport](transport/openai-execute-request.server.ts) makes one authenticated attempt with a deadline. [Usage](usage/openai-metered-execution.server.ts) reserves before sending when supplied. Unknown usage retains the hold. [Diagnostic usage](responses/openai-responses.usage.ts) settles independently of output validity. Neither transport nor usage is a public entry point.

Run `node --test src/infrastructure/integrations/openai/*/*.test.ts` from the repository root. The tests intercept Fetch with synthetic inputs. They do not verify live credentials or provider availability.
