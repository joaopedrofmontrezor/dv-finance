import { connect, type Socket } from "node:net";

import { neonConfig } from "@neondatabase/serverless";

/**
 * O driver do Neon só fala WebSocket, com um proxy na frente do banco. Um
 * Postgres comum não tem esse proxy. Aqui a classe do socket é trocada por uma
 * que abre uma conexão TCP direta: os bytes do protocolo do Postgres são os
 * mesmos, e os testes usam o mesmo `src/lib/db` da produção.
 *
 * Implementa só o que o driver usa: `send`, `close`, `binaryType` e os eventos
 * `open`, `message`, `close` e `error`.
 */
class TcpWebSocket extends EventTarget {
  binaryType = "arraybuffer";
  readonly #socket: Socket;

  constructor(address: string) {
    super();
    const { hostname, port } = new URL(address);
    this.#socket = connect({
      host: hostname.replace(/^\[|\]$/g, ""),
      port: Number(port || 5432),
      noDelay: true,
    });
    this.#socket.on("connect", () => this.dispatchEvent(new Event("open")));
    this.#socket.on("data", (chunk) =>
      this.dispatchEvent(
        new MessageEvent("message", { data: new Uint8Array(chunk).buffer }),
      ),
    );
    this.#socket.on("error", () => this.dispatchEvent(new Event("error")));
    this.#socket.on("close", () => this.dispatchEvent(new Event("close")));
  }

  send(data: string | Uint8Array | ArrayBuffer) {
    this.#socket.write(
      data instanceof ArrayBuffer ? new Uint8Array(data) : data,
    );
  }

  close() {
    this.#socket.end();
  }
}

/** Faz o driver do Neon se conectar por TCP. Vale para o processo inteiro. */
export function connectNeonDriverOverTcp() {
  neonConfig.webSocketConstructor =
    TcpWebSocket as unknown as typeof neonConfig.webSocketConstructor;
  neonConfig.wsProxy = (host, port) => `${host}:${port}`;
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineTLS = false;
  // O atalho do Neon supõe senha em texto puro; o Postgres comum usa SCRAM.
  neonConfig.pipelineConnect = false;
  // Sem isto, cada escrita espera um `setTimeout`, que no Windows leva ~15 ms.
  neonConfig.coalesceWrites = false;
}
