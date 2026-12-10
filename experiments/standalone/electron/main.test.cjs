const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const { createRequire } = require("node:module");
const { pathToFileURL } = require("node:url");
const { test } = require("node:test");
const vm = require("node:vm");

async function harness(t) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "pfdsl-electron-ipc-"));
	t.after(() => fs.rmSync(root, { recursive: true, force: true }));
	for (const name of ["docs/samples", ".pfdsl", "exports"])
		fs.mkdirSync(path.join(root, name), { recursive: true });
	const windows = [];
	const sessions = new Map();
	const handlers = new Map();
	const errors = [];
	const menus = [];
	class BrowserWindow extends EventEmitter {
		constructor(options) {
			super();
			this.options = options;
			this.webContents = new EventEmitter();
			this.webContents.mainFrame = { url: "" };
			this.webContents.setWindowOpenHandler = (callback) => {
				this.openHandler = callback;
			};
			this.webContents.send = (...args) => {
				this.sent = args;
			};
			this.webContents.printToPDF = async (options) => {
				this.pdfOptions = options;
				this.printedURL = this.url;
				return Buffer.from("%PDF-test");
			};
			windows.push(this);
		}
		async loadFile(file) {
			this.webContents.mainFrame.url = pathToFileURL(file).href;
		}
		async loadURL(url) {
			this.url = url;
		}
		destroy() {
			this.destroyed = true;
		}
	}
	const app = new EventEmitter();
	app.whenReady = () => Promise.resolve();
	app.exit = (code) => errors.push(code);
	app.quit = () => {};
	const ipcMain = new EventEmitter();
	ipcMain.handle = (name, handler) => handlers.set(name, handler);
	const session = {
		fromPartition(name) {
			if (!sessions.has(name)) {
				const value = new EventEmitter();
				value.setPermissionRequestHandler = (callback) => {
					value.permissionRequest = callback;
				};
				value.setPermissionCheckHandler = (callback) => {
					value.permissionCheck = callback;
				};
				value.webRequest = {
					onBeforeRequest: (callback) => {
						value.beforeRequest = callback;
					},
				};
				sessions.set(name, value);
			}
			return sessions.get(name);
		},
	};
	const main = path.join(__dirname, "main.cjs");
	const realRequire = createRequire(main);
	vm.runInNewContext(
		fs.readFileSync(main, "utf8"),
		{
			require(name) {
				if (name === "electron")
					return {
						app,
						BrowserWindow,
						ipcMain,
						session,
						Menu: { setApplicationMenu: (menu) => menus.push(menu) },
					};
				return realRequire(name);
			},
			__dirname,
			process: { env: { PFDSL_SPIKE_WORKSPACE: root } },
			console: { error: (error) => errors.push(error) },
		},
		{ filename: main },
	);
	await new Promise(setImmediate);
	assert.deepEqual(errors, []);
	const mainWindow = windows[0];
	const event = {
		sender: mainWindow.webContents,
		senderFrame: mainWindow.webContents.mainFrame,
	};
	return {
		windows,
		handlers,
		root,
		ipcMain,
		event,
		menus,
		invoke: (command, args) =>
			handlers.get("pfdsl:invoke")(event, command, args),
	};
}

test("main-process IPC lists, reads and updates the requested document", async (t) => {
	const { windows, invoke, root, handlers, event, menus } = await harness(t);
	const main = windows[0];
	assert.equal(main.options.width, 1280);
	assert.equal(main.options.height, 768);
	assert.equal(main.options.useContentSize, true);
	assert.equal(main.options.webPreferences.contextIsolation, true);
	assert.equal(main.options.webPreferences.nodeIntegration, false);
	assert.equal(main.options.webPreferences.sandbox, true);
	assert.equal(main.options.webPreferences.devTools, false);
	assert.equal(main.openHandler().action, "deny");
	assert.deepEqual(menus, [null]);
	const sample = "docs/samples/a.pfdsl";
	const roadmap = ".pfdsl/roadmap.pfdsl";
	fs.writeFileSync(path.join(root, sample), "sample");
	fs.writeFileSync(path.join(root, roadmap), "roadmap");
	assert.deepEqual(
		invoke("list_documents").map((doc) => doc.path),
		[roadmap, sample],
	);
	const read = invoke("read_document", { path: roadmap });
	assert.equal(read.path, roadmap);
	assert.equal(read.text, "roadmap");
	invoke("write_document", {
		path: roadmap,
		text: "edited",
		expectedText: read.text,
	});
	assert.equal(fs.readFileSync(path.join(root, roadmap), "utf8"), "edited");
	assert.equal(fs.readFileSync(path.join(root, sample), "utf8"), "sample");
	assert.throws(() => invoke("exec", { command: "anything" }), /Unsupported/);
	assert.throws(
		() =>
			handlers.get("pfdsl:invoke")(
				{ ...event, senderFrame: {} },
				"list_documents",
			),
		/Unexpected/,
	);
});

test("PDF export prints the requested figure at full size in an isolated scriptless window", async (t) => {
	const { windows, invoke, root } = await harness(t);
	await invoke("export_pdf", {
		path: "exports/large.pdf",
		svg: '<svg xmlns="http://www.w3.org/2000/svg"><text>日本語</text></svg>',
		width: 1536,
		height: 2304,
	});
	const printed = windows[1];
	assert.equal(printed.options.show, false);
	assert.equal(printed.options.webPreferences.javascript, false);
	assert.equal(printed.options.webPreferences.preload, undefined);
	assert.equal(printed.options.webPreferences.contextIsolation, true);
	assert.equal(printed.options.webPreferences.nodeIntegration, false);
	assert.equal(printed.options.webPreferences.sandbox, true);
	assert.match(decodeURIComponent(printed.printedURL), /<text>日本語<\/text>/);
	assert.equal(printed.pdfOptions.pageSize.width, 16);
	assert.equal(printed.pdfOptions.pageSize.height, 24);
	assert.equal(printed.pdfOptions.preferCSSPageSize, true);
	assert.equal(printed.destroyed, true);
	assert.equal(
		fs.readFileSync(path.join(root, "exports/large.pdf"), "utf8"),
		"%PDF-test",
	);
	const pdfSession = printed.options.webPreferences.session;
	assert.notEqual(pdfSession, windows[0].options.webPreferences.session);
	for (const [resourceType, url, shouldCancel] of [
		["mainFrame", printed.printedURL, false],
		["image", "https://example.com/a.png", true],
		["image", "file:///etc/passwd", true],
		["script", "data:text/javascript,alert(1)", true],
	]) {
		let cancelled;
		pdfSession.beforeRequest({ resourceType, url }, ({ cancel }) => {
			cancelled = cancel;
		});
		assert.equal(cancelled, shouldCancel);
	}
});

test("close callback holds the main window until the expected renderer allows close", async (t) => {
	const { windows, ipcMain, event } = await harness(t);
	ipcMain.emit("pfdsl:close-subscribe", event, true);
	let prevented = false;
	windows[0].emit("close", {
		preventDefault: () => {
			prevented = true;
		},
	});
	assert.equal(prevented, true);
	assert.equal(windows[0].sent[0], "pfdsl:close-requested");
	ipcMain.emit("pfdsl:close-allow", { ...event, senderFrame: {} });
	assert.equal(windows[0].destroyed, undefined);
	ipcMain.emit("pfdsl:close-allow", event);
	assert.equal(windows[0].destroyed, true);
});
