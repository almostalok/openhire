import { createServer } from "node:net";
import { once } from "node:events";

// Loopback only. Capture codes in memory without relaying or recording mail.
export async function mailbox() {
  const inbox = new Map();
  const server = createServer((socket) => {
    let buffer = "",
      address = "",
      data = false;
    socket.setTimeout(5000, () => socket.destroy());
    socket.on("error", () => socket.destroy());
    socket.write("220 localhost ready\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const end = buffer.indexOf("\r\n");
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data && line !== ".") {
          const code = line.match(/\b[a-f0-9]{16,32}\b/)?.[0];
          if (code && address) inbox.set(address, code);
          continue;
        }
        if (line === ".") data = false;
        if (/^RCPT TO:/i.test(line)) address = line.match(/<([^>]+)>/)?.[1];
        if (/^QUIT/i.test(line)) return socket.end("221 Bye\r\n");
        if (/^DATA$/i.test(line)) data = true;
        socket.write(data ? "354 Send message\r\n" : "250 OK\r\n");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    url: "smtp://127.0.0.1:" + server.address().port,
    code: (address) => inbox.get(address),
    close: () => server.close(),
  };
}
