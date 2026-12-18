
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const packageDir = path.resolve(scriptDir, "..");
const root = path.resolve(process.argv[2] ?? path.join(packageDir, "dist"));
const port = Number(process.argv[3] ?? process.env.PORT ?? 4174);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port: ${port}`);
}

const mime = new Map([
    [".json", "application/json; charset=utf-8"],
    [".css", "text/css; charset=utf-8"],
    [".js", "text/javascript; charset=utf-8"]
]);

const server = createServer(async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { Allow: "GET, HEAD" }).end();
        return;
    }

    try {
        const url = new URL(req.url ?? "/", "http://127.0.0.1");
        const decoded = decodeURIComponent(url.pathname);
        const filePath = path.resolve(root, `.${decoded}`);
        const relative = path.relative(root, filePath);

        if (relative.startsWith("..") || path.isAbsolute(relative)) {
            res.writeHead(403).end("Forbidden");
            return;
        }

        const info = await stat(filePath);
        if (!info.isFile()) {
            res.writeHead(404).end("Not found");
            return;
        }

        res.writeHead(200, {
            "Content-Type": mime.get(path.extname(filePath)) ?? "application/octet-stream",
            "Content-Length": info.size,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
        });

        if (req.method === "HEAD") res.end();
        else createReadStream(filePath).pipe(res);
    } catch (error) {
        const status = error?.code === "ENOENT" ? 404 : 500;
        res.writeHead(status).end(status === 404 ? "Not found" : "Server error");
    }
});

server.listen(port, "127.0.0.1", () => {
    console.log(`Matrix UI registry fixture: http://127.0.0.1:${port}/r/registry.json`);
    console.log(`Serving ${root}`);
});
