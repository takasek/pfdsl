import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { afterEach, beforeEach, describe, it } from "node:test";
import { promisify } from "node:util";

import { proxyAwareFetch } from "./proxy-fetch.mjs";

describe("proxyAwareFetch", () => {
	let originalFetch;
	let originalHttpsProxy;
	let originalHttpsProxyLower;

	beforeEach(() => {
		originalFetch = globalThis.fetch;
		originalHttpsProxy = process.env.HTTPS_PROXY;
		originalHttpsProxyLower = process.env.https_proxy;
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		if (originalHttpsProxy === undefined) delete process.env.HTTPS_PROXY;
		else process.env.HTTPS_PROXY = originalHttpsProxy;
		if (originalHttpsProxyLower === undefined) delete process.env.https_proxy;
		else process.env.https_proxy = originalHttpsProxyLower;
	});

	it("falls straight through to global fetch when no proxy is configured", async () => {
		delete process.env.HTTPS_PROXY;
		delete process.env.https_proxy;
		let calledWith;
		globalThis.fetch = async (url, init) => {
			calledWith = { url, init };
			return { ok: true, status: 200 };
		};
		const res = await proxyAwareFetch("https://api.github.com/x", {
			method: "GET",
		});
		assert.equal(res.status, 200);
		assert.equal(calledWith.url, "https://api.github.com/x");
	});

	it("sends the request through the configured proxy and returns its response", async (t) => {
		const server = createServer(async (req, res) => {
			let body = "";
			for await (const chunk of req) body += chunk;
			res.writeHead(201);
			res.end(
				JSON.stringify({
					method: req.method,
					url: new URL(req.url, `http://${req.headers.host}`).href,
					body,
				}),
			);
		});
		const tlsDestinations = [];
		server.on("connect", (request, socket, head) => {
			if (request.url !== "service.invalid:80") {
				tlsDestinations.push(request.url);
				socket.end(
					"HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
				);
				return;
			}
			socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
			if (head.length) socket.unshift(head);
			server.emit("connection", socket);
		});
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		t.after(() => server.close());
		const proxy = `http://127.0.0.1:${server.address().port}`;
		const url = "http://service.invalid/issues";
		// A separate caller leaves the test's local proxy free to serve the request.
		const request = (target, httpProxy) =>
			promisify(execFile)(
				process.execPath,
				[
					"--input-type=module",
					"-e",
					`import { proxyAwareFetch } from "./proxy-fetch.mjs";
			const res = await proxyAwareFetch(process.argv[1], { method: "POST", body: "fixture" });
			console.log(JSON.stringify([res.status, await res.json()]));`,
					target,
				],
				{
					cwd: new URL(".", import.meta.url),
					env: {
						HTTP_PROXY: httpProxy,
						HTTPS_PROXY: proxy,
					},
					timeout: 10000,
				},
			);
		const { stdout } = await request(url, proxy);
		assert.deepEqual(JSON.parse(stdout), [
			201,
			{ method: "POST", url, body: "fixture" },
		]);
		// Refuse TLS locally, after observing which destination used HTTPS_PROXY alone.
		await assert.rejects(request("https://service.invalid/issues", ""), {
			code: 1,
		});
		assert.deepEqual(tlsDestinations, ["service.invalid:443"]);
	});
});
