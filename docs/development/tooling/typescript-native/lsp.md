# Native LSP for symbols, types, and references

<a id="native-lsp符號型別與引用"></a>

If the client supports a custom LSP command, launch it with the repository as the workspace root.

```sh
pnpm exec tsc --lsp --stdio
```

Have the client send `initialize` and check `serverInfo.name`, `serverInfo.version`, server capabilities, and the negotiated position encoding. Complete `initialized` and any required `textDocument/didOpen` or `didChange` synchronization. A custom client must respond to server requests such as `workspace/configuration` and `client/registerCapability`; an initialization response alone is not proof that semantic requests work. In an editor, check which project TypeScript version is actually selected. Use the following requests as needed.

- `textDocument/definition`, `textDocument/typeDefinition`, and `textDocument/hover` identify declarations, source types, and intended use from actual call sites.
- `textDocument/references` and `textDocument/implementation` resolve consumers, implementations, aliases, and cross-file impact.
- `textDocument/documentSymbol`, `workspace/symbol`, and `textDocument/diagnostic` assist navigation and diagnostics according to advertised capabilities.
- `textDocument/prepareRename`, `textDocument/rename`, and `textDocument/codeAction` provide candidate edits when supported. Review before applying.

Trace ownership through Definition and consumers through References. Check actual imports, re-exports, public Operations, composition roots, and production entry points. Even when the LSP finds no references, dynamic strings, file-based routes, reflection, runtime injection, event subscriptions, generated code, and external consumers may still exist. Check these relationships separately in source code, framework wiring, contracts, and tests.

LSP diagnostics and symbol queries depend on the document and server capabilities. Do not assume workspace-wide diagnostic support. If the client fails to start, inspect project and resolution results with the [TypeScript CLI](../../standards/typescript.md), then cross-check with the native Compiler API or source code. Send `shutdown` and `exit` when closing your own LSP process, close its input and wait for it to terminate. On timeout, stop only the owned process and report the lifecycle failure.
