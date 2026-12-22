#!/usr/bin/env node
/**
 * 按 `sources.json` 清单，把本仓库的 skill 与各自上游仓库对齐。
 *
 * 清单里每个 skill 记着上游地址、上游目录、上次对齐到的上游提交 `ref`，以及该提交下
 * 上游文件的 sha256。本地文件集合与哈希都等于清单时，说明这个 skill 是上游原件，上游
 * 有新提交就可以整目录覆盖；本地有改写时清单里的哈希与本地对不上，上游一有变动就只报告
 * 不覆盖，等人工合并后用 `--accept` 把 `ref` 推到新的上游提交。
 *
 * 用法：
 *   node scripts/update-skills.mjs                 同步所有能同步的 skill
 *   node scripts/update-skills.mjs --check         只报告，不写文件
 *   node scripts/update-skills.mjs --add <名字> --source <上游地址> --path <上游目录>
 *                                                  [--select <落地文件名,目录>] [--license-local <本地文件>
 *                                                  --license-upstream <上游文件>] [--record]
 *                                                  收录新 skill，整目录取上游原件；加 --record 时
 *                                                  只按上游当前提交给已有目录记账，不动本地文件
 *
 * 上游地址以 `npm:` 开头时按 npm 包取（`npm:modern-web-guidance`），`ref` 记包版本号，
 * 字段 `path` 指包内目录；`--select` 列出的顶层文件或目录才落地，没列的都跳过。这类 skill
 * 不做本地改写，版本一变就整体换新，清单里不记文件哈希，`--accept` 与 `--diff` 用不上。
 *   node scripts/update-skills.mjs --accept <名字> [--check]
 *                                                  人工合并完改写后，把 ref 推到上游当前提交
 *   node scripts/update-skills.mjs --diff <名字>   打印上游自 ref 以来的改动，供人工合并
 *
 * `source` 写 `local` 时表示本仓库原创、没有上游，同步与 `--check` 都归类为「本地维护」直接跳过，
 * `--accept` 与 `--diff` 对它报错。
 *
 * 清单里的哈希始终是「上游文件在该 ref 下的内容哈希」，本地改写不改清单。
 */
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** 仓库根目录，清单与 skill 目录都相对它定位。 */
const root = dirname(dirname(fileURLToPath(import.meta.url)));
/** 清单文件路径。 */
const manifestPath = join(root, "sources.json");
/** 跑一轮的临时目录，跑完就删，位置放在仓库内免得污染系统临时目录。 */
const tmpRoot = join(root, ".tmp");
/** git 网络操作的超时时间，防止某个源挂住整轮同步。 */
const GIT_TIMEOUT_MS = 120_000;
/** 清单格式版本，字段结构变化时递增。 */
const MANIFEST_VERSION = 1;

/**
 * 读取清单；文件不存在时返回空清单，方便第一次收录。
 * @returns {{ version: number, skills: Record<string, any> }}
 */
function readManifest() {
	if (!existsSync(manifestPath)) {
		return { version: MANIFEST_VERSION, skills: {} };
	}
	const parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
	return { version: parsed.version ?? MANIFEST_VERSION, skills: parsed.skills ?? {} };
}

/**
 * 写回清单，键按字典序排列，保证每次输出稳定。
 * @param {{ version: number, skills: Record<string, any> }} manifest
 */
function writeManifest(manifest) {
	const skills = {};
	for (const name of Object.keys(manifest.skills).sort()) {
		const entry = manifest.skills[name];
		if (entry.source === "local") {
			skills[name] = { source: "local" };
			continue;
		}
		const files = {};
		for (const file of Object.keys(entry.files ?? {}).sort()) {
			files[file] = entry.files[file];
		}
		const sorted = { source: entry.source, path: entry.path, ref: entry.ref };
		if (entry.select) {
			sorted.select = entry.select;
		}
		if (entry.license) {
			sorted.license = { local: entry.license.local, upstream: entry.license.upstream };
		}
		if (entry.files) {
			sorted.files = files;
		}
		skills[name] = sorted;
	}
	const text = `${JSON.stringify({ version: MANIFEST_VERSION, skills }, null, 2)}\n`;
	writeFileSync(manifestPath, text);
}

/**
 * 跑一条 git 命令并返回原始输出。
 * @param {string[]} args
 * @param {string} cwd
 * @param {"utf8" | "buffer"} [encoding]
 */
function git(args, cwd, encoding = "utf8") {
	return execFileSync("git", args, {
		cwd,
		encoding,
		stdio: ["ignore", "pipe", "pipe"],
		timeout: GIT_TIMEOUT_MS,
		env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
	});
}

/**
 * 异步跑 git，只给网络克隆用：同步的 execFileSync 会卡住事件循环，
 * 让并发的 npm 下载没法跟着一起跑。
 * @param {string[]} args
 * @param {string} cwd
 * @returns {Promise<string>}
 */
function gitAsync(args, cwd) {
	return new Promise((resolve, reject) => {
		execFile(
			"git",
			args,
			{ cwd, timeout: GIT_TIMEOUT_MS, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
			(error, stdout, stderr) => {
				if (error) {
					error.stderr = stderr;
					reject(error);
				} else {
					resolve(String(stdout));
				}
			},
		);
	});
}

/**
 * 上游 git 仓库的整份克隆壳：拉全部提交与文件，读到本地就一次网络请求搞定。
 * 只按提交 sha 浅取会取不到旧提交（GitHub 不让），人工合并要对比 ref 与最新提交，所以拉全历史；
 * 也不能加 `--filter=blob:none`：那样每个 `git show` 都要单独向 GitHub 取一次 blob，
 * 上百个文件就是上百次串行往返，跑一轮要几分钟。这两个仓库整份克隆也就几 MB。
 */
class Upstream {
	/**
	 * @param {string} url 上游仓库地址
	 * @param {string} dir 本轮的临时克隆目录
	 */
	constructor(url, dir) {
		this.url = url;
		this.dir = dir;
		/** @type {string} 上游默认分支当前提交 */
		this.head = "";
		/** @type {string} 拉取失败的原因，空串表示成功 */
		this.error = "";
	}

	/** 克隆上游并记下默认分支当前提交。 */
	async open() {
		try {
			await gitAsync(["clone", "-q", "--no-checkout", this.url, this.dir], root);
			this.head = git(["rev-parse", "HEAD"], this.dir).trim();
		} catch (error) {
			this.error = firstLine(error);
		}
	}

	/**
	 * 列出某个提交下上游目录里的文件，返回「本地相对路径 → 上游路径」映射；
	 * 配了许可证映射时一并加进来。
	 * @param {string} ref
	 * @param {any} entry
	 * @returns {Map<string, string>}
	 */
	listFiles(ref, entry) {
		const out = git(["ls-tree", "-r", "--name-only", ref, "--", entry.path], this.dir).trim();
		/** @type {Map<string, string>} */
		const files = new Map();
		for (const path of out ? out.split("\n") : []) {
			files.set(path.slice(entry.path.length + 1), path);
		}
		if (entry.license) {
			files.set(entry.license.local, entry.license.upstream);
		}
		return files;
	}

	/**
	 * 读某个提交下的上游文件内容。
	 * @param {string} ref
	 * @param {string} upstreamPath
	 * @returns {Buffer}
	 */
	readFile(ref, upstreamPath) {
		return git(["show", `${ref}:${upstreamPath}`], this.dir, "buffer");
	}

	/**
	 * 上游两个提交之间改动的文件，供人工合并时看清单。
	 * @param {any} entry
	 * @param {string} fromRef
	 * @param {string} toRef
	 * @returns {string[]}
	 */
	changedFiles(entry, fromRef, toRef) {
		const out = git(["diff", "--name-status", fromRef, toRef, "--", entry.path], this.dir).trim();
		return out ? out.split("\n").filter(Boolean) : [];
	}

	/**
	 * 上游两个提交之间的统一格式差异。
	 * @param {any} entry
	 * @param {string} fromRef
	 * @param {string} toRef
	 */
	unifiedDiff(entry, fromRef, toRef) {
		const paths = [entry.path];
		if (entry.license) paths.push(entry.license.upstream);
		return git(["diff", "--no-color", fromRef, toRef, "--", ...paths], this.dir);
	}

	/**
	 * 取某个提交下某 skill 的文件内容与哈希。
	 * @param {string} ref
	 * @param {any} entry
	 * @returns {{ files: Map<string, Buffer>, hashes: Record<string, string> }}
	 */
	snapshot(ref, entry) {
		const listing = this.listFiles(ref, entry);
		/** @type {Map<string, Buffer>} */
		const files = new Map();
		/** @type {Record<string, string>} */
		const hashes = {};
		for (const [local, upstream] of listing) {
			const content = this.readFile(ref, upstream);
			files.set(local, content);
			hashes[local] = sha256(content);
		}
		return { files, hashes };
	}
}

/**
 * npm 包形态的上游：按版本取 tarball 解包，`ref` 是包版本号。
 *
 * 有些 skill 的发布物在 npm 包里、上游 git 仓库里只有构建前的源文件（例如
 * modern-web-guidance 的 guides 各篇走构建才拼成发布用的 markdown），只能按包对齐。
 * 同一版本只下载解包一次，按需取新旧版本做对比。
 */
class NpmUpstream {
	/**
	 * @param {string} pkg npm 包名
	 * @param {string} dir 本轮的临时候选目录
	 */
	constructor(pkg, dir) {
		this.pkg = pkg;
		this.dir = dir;
		/** @type {string} 包的最新版本号 */
		this.head = "";
		/** @type {string} 拉取失败的原因，空串表示成功 */
		this.error = "";
		/** @type {Map<string, any>} 已经解包过的版本 → 包根目录 */
		this.roots = new Map();
	}

	/** 查最新版本并解包。 */
	async open() {
		try {
			const latest = await this.meta("latest");
			this.head = String(latest.version);
			await this.extract(this.head, latest.dist.tarball);
		} catch (error) {
			this.error = firstLine(error);
		}
	}

	/**
	 * 查某个版本的注册表元数据。
	 * @param {string} version 版本号或 `latest`
	 */
	async meta(version) {
		const response = await fetch(`https://registry.npmjs.org/${this.pkg}/${version}`);
		if (!response.ok) throw new Error(`npm registry 返回 ${response.status}`);
		return response.json();
	}

	/**
	 * 下载并解开某个版本的 tarball，记下包根目录。
	 * @param {string} version
	 * @param {string} tarball
	 */
	async extract(version, tarball) {
		if (this.roots.has(version) || existsSync(join(this.dir, version, "package"))) {
			this.roots.set(version, join(this.dir, version, "package"));
			return;
		}
		const response = await fetch(tarball);
		if (!response.ok) throw new Error(`下载 ${tarball} 返回 ${response.status}`);
		const archive = join(this.dir, `${version}.tgz`);
		const target = join(this.dir, version);
		mkdirSync(target, { recursive: true });
		writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
		execFileSync("tar", ["-xzf", archive, "-C", target], { timeout: GIT_TIMEOUT_MS });
		this.roots.set(version, join(target, "package"));
	}

	/**
	 * 确保某个版本已经解包，抛错交给调用方降级。
	 * @param {string} version
	 */
	async ensure(version) {
		if (!existsSync(join(this.dir, version, "package")) && !this.roots.has(version)) {
			const meta = await this.meta(version);
			await this.extract(version, meta.dist.tarball);
		}
		if (!this.roots.has(version)) {
			this.roots.set(version, join(this.dir, version, "package"));
		}
	}

	/**
	 * 某个版本下某 skill 的文件清单，返回「本地相对路径 → 包内路径」映射；
	 * 配了许可证映射时一并加进来。
	 * @param {string} ref
	 * @param {any} entry
	 * @returns {Map<string, string>}
	 */
	listFiles(ref, entry) {
		const packageRoot = this.roots.get(ref);
		const base = join(packageRoot, entry.path);
		if (!existsSync(base)) throw new Error(`包 ${this.pkg}@${ref} 里没有 ${entry.path}`);
		/** @type {Map<string, string>} */
		const files = new Map();
		/** @param {string} current */
		const walk = (current) => {
			for (const name of readdirSync(current).sort()) {
				const path = join(current, name);
				const rel = relative(base, path).split(sep).join("/");
				if (statSync(path).isDirectory()) {
					walk(path);
				} else if (!entry.select || entry.select.some((pick) => rel === pick || rel.startsWith(`${pick}/`))) {
					files.set(rel, `${entry.path}/${rel}`);
				}
			}
		};
		walk(base);
		if (entry.license) {
			files.set(entry.license.local, entry.license.upstream);
		}
		return files;
	}

	/**
	 * 读某个版本包内的文件内容。
	 * @param {string} ref
	 * @param {string} upstreamPath
	 * @returns {Buffer}
	 */
	readFile(ref, upstreamPath) {
		return readFileSync(join(this.roots.get(ref), upstreamPath));
	}

	/**
	 * 取某个版本下某 skill 的文件内容与哈希。
	 * @param {string} ref
	 * @param {any} entry
	 * @returns {{ files: Map<string, Buffer>, hashes: Record<string, string> }}
	 */
	snapshot(ref, entry) {
		const listing = this.listFiles(ref, entry);
		/** @type {Map<string, Buffer>} */
		const files = new Map();
		/** @type {Record<string, string>} */
		const hashes = {};
		for (const [local, upstream] of listing) {
			const content = this.readFile(ref, upstream);
			files.set(local, content);
			hashes[local] = sha256(content);
		}
		return { files, hashes };
	}
}

/**
 * 取第一条非空的错误信息，命令行报错只留最有用的一行。
 * @param {unknown} error
 */
function firstLine(error) {
	const text = error instanceof Error ? error.message : String(error);
	const stderr = /** @type {any} */ (error)?.stderr?.toString?.() ?? "";
	const combined = (stderr || text).trim();
	return combined.split("\n").find((line) => line.trim()) ?? combined;
}

/**
 * 内容的 sha256 十六进制摘要。
 * @param {Buffer} buffer
 */
function sha256(buffer) {
	return createHash("sha256").update(buffer).digest("hex");
}

/**
 * 递归读本地 skill 目录，返回相对路径到内容的映射；目录不存在时返回空映射。
 * @param {string} dir
 * @returns {Map<string, Buffer>}
 */
function readLocal(dir) {
	/** @type {Map<string, Buffer>} */
	const files = new Map();
	if (!existsSync(dir)) return files;
	/** @param {string} current */
	const walk = (current) => {
		for (const name of readdirSync(current).sort()) {
			if (name === ".git") continue;
			const path = join(current, name);
			if (statSync(path).isDirectory()) {
				walk(path);
			} else {
				files.set(relative(dir, path).split(sep).join("/"), readFileSync(path));
			}
		}
	};
	walk(dir);
	return files;
}

/**
 * 把「本地相对路径 → 内容」整份写进 skill 目录：先删掉不在映射里的旧文件，再覆盖写入。
 * @param {string} dir
 * @param {Map<string, Buffer>} files
 */
function mirrorLocal(dir, files) {
	for (const [rel] of readLocal(dir)) {
		if (!files.has(rel)) {
			rmSync(join(dir, rel));
		}
	}
	for (const [rel, content] of files) {
		const path = join(dir, rel);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, content);
	}
	pruneEmptyDirs(dir);
}

/**
 * 删掉 mirrorLocal 留下的空目录，免得 skill 目录里挂着空壳。
 * @param {string} dir
 */
function pruneEmptyDirs(dir) {
	if (!existsSync(dir)) return;
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) {
			pruneEmptyDirs(path);
		}
	}
	if (readdirSync(dir).length === 0) {
		rmSync(dir, { recursive: true, force: true });
	}
}

/**
 * 两份哈希表是否记着同一批文件、同一批内容。
 * @param {Record<string, string>} a
 * @param {Record<string, string>} b
 */
function sameHashes(a, b) {
	const keysA = Object.keys(a);
	const keysB = Object.keys(b);
	if (keysA.length !== keysB.length) return false;
	return keysA.every((key) => a[key] === b[key]);
}

/**
 * 本地目录与清单之间的差异：文件少了、多了或内容变了都算本地改写。
 * @param {Map<string, Buffer>} local
 * @param {Record<string, string>} expected 清单里记录的上游哈希
 */
function diffAgainstManifest(local, expected) {
	/** @type {string[]} */
	const missing = [];
	/** @type {string[]} */
	const extra = [];
	/** @type {string[]} */
	const changed = [];
	for (const [rel, content] of local) {
		if (!(rel in expected)) {
			extra.push(rel);
		} else if (sha256(content) !== expected[rel]) {
			changed.push(rel);
		}
	}
	for (const rel of Object.keys(expected)) {
		if (!local.has(rel)) {
			missing.push(rel);
		}
	}
	return { missing, extra, changed, rewritten: missing.length + extra.length + changed.length > 0 };
}

/**
 * 为一个 skill 准备上游壳：同一来源只取一次，失败时所有用它的 skill 都算获取失败。
 * `npm:` 前缀走 npm 包，其余当地址是 git 仓库。
 * @param {Map<string, any>} cache
 * @param {string} source
 * @param {number} index
 */
async function upstreamFor(cache, source, index) {
	let upstream = cache.get(source);
	if (!upstream) {
		const dir = join(tmpRoot, `src-${index}`);
		upstream = source.startsWith("npm:")
			? new NpmUpstream(source.slice(4), dir)
			: new Upstream(source, dir);
		await upstream.open();
		cache.set(source, upstream);
	}
	return upstream;
}

/**
 * 解析命令行参数。
 * @param {string[]} argv
 */
function parseArgs(argv) {
	/** @type {{ check: boolean, record: boolean, add: string, source: string, path: string, select: string[], licenseLocal: string, licenseUpstream: string, accept: string, diff: string }} */
	const options = {
		check: false,
		record: false,
		add: "",
		source: "",
		path: "",
		select: [],
		licenseLocal: "",
		licenseUpstream: "",
		accept: "",
		diff: "",
	};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		const next = () => {
			const value = argv[++i];
			if (!value) throw new Error(`${arg} 后面缺参数`);
			return value;
		};
		if (arg === "--check") options.check = true;
		else if (arg === "--record") options.record = true;
		else if (arg === "--add") options.add = next();
		else if (arg === "--source") options.source = next();
		else if (arg === "--path") options.path = next();
		else if (arg === "--select") options.select = next().split(",").map((item) => item.trim()).filter(Boolean);
		else if (arg === "--license-local") options.licenseLocal = next();
		else if (arg === "--license-upstream") options.licenseUpstream = next();
		else if (arg === "--accept") options.accept = next();
		else if (arg === "--diff") options.diff = next();
		else throw new Error(`不认识的参数：${arg}`);
	}
	return options;
}

/**
 * 收录新 skill：把上游目录原件整份落地并写清单。已有同名目录时报错，避免覆盖本地改写。
 * @param {any} manifest
 * @param {Map<string, Upstream>} cache
 * @param {ReturnType<typeof parseArgs>} options
 */
async function addSkill(manifest, cache, options) {
	const name = options.add;
	if (!options.source || !options.path) throw new Error("--add 需要同时给 --source 与 --path");
	const dir = join(root, name);
	if (existsSync(dir) && !options.record) throw new Error(`${name}/ 已经存在，要重新取上游请先删掉目录`);
	if (!existsSync(dir) && options.record) throw new Error(`${name}/ 不存在，--record 只给已有目录记账`);
	const upstream = await upstreamFor(cache, options.source, cache.size);
	if (upstream.error) throw new Error(`拉取 ${options.source} 失败：${upstream.error}`);
	/** @type {any} */
	const entry = { source: options.source, path: options.path, ref: upstream.head, files: {} };
	if (options.select.length) {
		entry.select = options.select;
	}
	if (options.licenseLocal || options.licenseUpstream) {
		if (!options.licenseLocal || !options.licenseUpstream) {
			throw new Error("--license-local 与 --license-upstream 要么都给，要么都不给");
		}
		entry.license = { local: options.licenseLocal, upstream: options.licenseUpstream };
	}
	const { files, hashes } = upstream.snapshot(upstream.head, entry);
	if (!options.record) mirrorLocal(dir, files);
	if (!entry.source.startsWith("npm:")) {
		entry.files = hashes;
	}
	manifest.skills[name] = entry;
	const verb = options.record ? "已按上游记账" : "已收录";
	console.log(`${verb} ${name}，上游 ${upstream.head.slice(0, 7)}，共 ${files.size} 个上游文件`);
	if (options.record) {
		const diff = diffAgainstManifest(readLocal(dir), hashes);
		if (diff.missing.length) console.log(`  本地缺上游文件：${diff.missing.join("、")}`);
		if (diff.extra.length) console.log(`  本地多出文件：${diff.extra.join("、")}`);
		if (diff.changed.length) console.log(`  本地改写文件：${diff.changed.join("、")}`);
	}
}

/**
 * 把某个 skill 的 ref 推到上游当前提交，用于人工合并完成后记账。
 * @param {any} manifest
 * @param {Map<string, Upstream>} cache
 * @param {ReturnType<typeof parseArgs>} options
 */
async function acceptSkill(manifest, cache, options) {
	const name = options.accept;
	const entry = manifest.skills[name];
	if (!entry) throw new Error(`清单里没有 ${name}`);
	if (entry.source === "local") {
		throw new Error(`${name} 是本仓库原创 skill，没有上游可对齐`);
	}
	if (entry.source.startsWith("npm:")) {
		throw new Error(`${name} 来自 npm 包，同步时按版本整体替换，不用 --accept`);
	}
	const upstream = await upstreamFor(cache, entry.source, cache.size);
	if (upstream.error) throw new Error(`拉取 ${entry.source} 失败：${upstream.error}`);
	const { hashes } = upstream.snapshot(upstream.head, entry);
	const local = readLocal(join(root, name));
	const diff = diffAgainstManifest(local, hashes);
	if (!options.check) {
		entry.ref = upstream.head;
		entry.files = hashes;
	}
	console.log(`${name} 记为对齐 ${upstream.head.slice(0, 7)}`);
	if (diff.missing.length) console.log(`  本地缺上游文件：${diff.missing.join("、")}`);
	if (diff.extra.length) console.log(`  本地多出文件：${diff.extra.join("、")}`);
	if (diff.changed.length) console.log(`  本地改写文件：${diff.changed.join("、")}`);
}

/**
 * 打印上游自清单 ref 以来的改动，供人工合并改写后的 skill。
 * @param {any} manifest
 * @param {Map<string, Upstream>} cache
 * @param {ReturnType<typeof parseArgs>} options
 */
async function showDiff(manifest, cache, options) {
	const name = options.diff;
	const entry = manifest.skills[name];
	if (!entry) throw new Error(`清单里没有 ${name}`);
	if (entry.source === "local") {
		throw new Error(`${name} 是本仓库原创 skill，没有上游可对比`);
	}
	if (entry.source.startsWith("npm:")) {
		throw new Error(`${name} 来自 npm 包，同步时按版本整体替换，不用 --diff`);
	}
	const upstream = await upstreamFor(cache, entry.source, cache.size);
	if (upstream.error) throw new Error(`拉取 ${entry.source} 失败：${upstream.error}`);
	if (entry.ref === upstream.head) {
		console.log(`${name} 上游自 ${entry.ref.slice(0, 7)} 以来没有新提交`);
		return;
	}
	process.stdout.write(await upstream.unifiedDiff(entry, entry.ref, upstream.head));
}

/**
 * 按清单同步所有 skill，并把每一类的结论汇总成一张表。
 * @param {any} manifest
 * @param {Map<string, Upstream>} cache
 * @param {boolean} check 只报告不写文件
 */
async function syncAll(manifest, cache, check) {
	/** @type {Array<{ name: string, status: string, detail: string }>} */
	const rows = [];
	let manifestChanged = false;
	let sourceIndex = 0;

	// 各个上游互不相干，先把它们并发取回来，省得克隆与下载串行排队；本地原创条目没有上游，跳过拉取
	const sources = [
		...new Set(
			Object.values(manifest.skills)
				.map((entry) => entry.source)
				.filter((source) => source !== "local"),
		),
	];
	await Promise.all(sources.map((source, index) => upstreamFor(cache, source, index)));

	for (const name of Object.keys(manifest.skills).sort()) {
		const entry = manifest.skills[name];
		if (entry.source === "local") {
			rows.push({ name, status: "本地维护", detail: "本仓库原创，不同步上游" });
			continue;
		}
		const upstream = await upstreamFor(cache, entry.source, sourceIndex++);
		if (upstream.error) {
			rows.push({ name, status: "获取失败", detail: `拉取 ${entry.source} 失败：${upstream.error}` });
			continue;
		}
		if (entry.source.startsWith("npm:")) {
			if (upstream.head === entry.ref) {
				rows.push({ name, status: "无更新", detail: `上游停在 ${entry.ref}` });
				continue;
			}
			if (check) {
				rows.push({ name, status: "可更新", detail: `${entry.ref} → ${upstream.head}` });
				continue;
			}
			try {
				const { files } = upstream.snapshot(upstream.head, entry);
				mirrorLocal(join(root, name), files);
				entry.ref = upstream.head;
				manifestChanged = true;
				rows.push({ name, status: "已更新", detail: `${upstream.head}，${files.size} 个文件` });
			} catch (error) {
				rows.push({ name, status: "获取失败", detail: `读取上游 ${entry.path} 失败：${firstLine(error)}` });
			}
			continue;
		}
		let snapshot;
		try {
			snapshot = upstream.snapshot(upstream.head, entry);
		} catch (error) {
			rows.push({ name, status: "获取失败", detail: `读取上游 ${entry.path} 失败：${firstLine(error)}` });
			continue;
		}
		const local = readLocal(join(root, name));
		const rewritten = diffAgainstManifest(local, entry.files).rewritten;
		const upstreamMoved = upstream.head !== entry.ref;
		const upstreamSame = sameHashes(entry.files, snapshot.hashes);
		if (!upstreamMoved) {
			rows.push({
				name,
				status: "无更新",
				detail: rewritten ? `本地有改写，上游停在 ${entry.ref.slice(0, 7)}` : `上游停在 ${entry.ref.slice(0, 7)}`,
			});
			continue;
		}
		if (upstreamSame) {
			if (!check) {
				entry.ref = upstream.head;
				manifestChanged = true;
			}
			rows.push({ name, status: "无更新", detail: `上游推进到 ${upstream.head.slice(0, 7)}，该 skill 未变` });
			continue;
		}
		if (rewritten) {
			let changed = [];
			try {
				changed = await upstream.changedFiles(entry, entry.ref, upstream.head);
			} catch {
				changed = [];
			}
			const summary = changed.length ? `改动文件：${changed.join("；")}` : `改动文件取不到，用 --diff ${name} 查看`;
			rows.push({
				name,
				status: "不能自动更新",
				detail: `上游 ${entry.ref.slice(0, 7)} → ${upstream.head.slice(0, 7)}，本地有改写，需人工合并；${summary}`,
			});
			continue;
		}
		if (check) {
			rows.push({ name, status: "可更新", detail: `${entry.ref.slice(0, 7)} → ${upstream.head.slice(0, 7)}` });
			continue;
		}
		mirrorLocal(join(root, name), snapshot.files);
		entry.ref = upstream.head;
		entry.files = snapshot.hashes;
		manifestChanged = true;
		rows.push({ name, status: "已更新", detail: `${upstream.head.slice(0, 7)}，${snapshot.files.size} 个文件` });
	}
	if (manifestChanged) writeManifest(manifest);

	const order = ["已更新", "可更新", "无更新", "本地维护", "不能自动更新", "获取失败"];
	const width = Math.max(...rows.map((row) => [...row.name].length), 4);
	for (const status of order) {
		const group = rows.filter((row) => row.status === status);
		if (!group.length) continue;
		console.log(`\n${status}（${group.length}）`);
		for (const row of group) {
			const pad = " ".repeat(width - [...row.name].length);
			console.log(`  ${row.name}${pad}  ${row.detail}`);
		}
	}
	// --check 连「可更新」也算待办：仓库里有能自动同步却还没同步的 skill，门禁不该放过去
	const blocking = check ? ["可更新", "不能自动更新", "获取失败"] : ["不能自动更新", "获取失败"];
	console.log(`\n共 ${rows.length} 个 skill：${order.map((s) => `${s} ${rows.filter((r) => r.status === s).length}`).join("，")}`);
	return rows.every((row) => !blocking.includes(row.status));
}

/**
 * 入口：解析参数、准备临时目录、跑对应模式、清理临时目录。
 */
async function main() {
	const options = parseArgs(process.argv.slice(2));
	const manifest = readManifest();
	/** @type {Map<string, any>} */
	const cache = new Map();
	let ok = true;
	try {
		rmSync(tmpRoot, { recursive: true, force: true });
		mkdirSync(tmpRoot, { recursive: true });
		if (options.add) {
			await addSkill(manifest, cache, options);
			writeManifest(manifest);
		} else if (options.accept) {
			await acceptSkill(manifest, cache, options);
			if (!options.check) writeManifest(manifest);
		} else if (options.diff) {
			await showDiff(manifest, cache, options);
		} else {
			ok = await syncAll(manifest, cache, options.check);
		}
	} catch (error) {
		console.error(`失败：${firstLine(error)}`);
		ok = false;
	} finally {
		rmSync(tmpRoot, { recursive: true, force: true });
	}
	if (!ok) process.exitCode = 1;
}

// --diff 的输出常接 head：上游提前关管道时别让 EPIPE 盖住真正结果
process.stdout.on("error", (error) => {
	if (/** @type {any} */ (error).code !== "EPIPE") throw error;
});

main().catch((error) => {
	console.error(`失败：${firstLine(error)}`);
	process.exitCode = 1;
});
