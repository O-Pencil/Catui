/**
 * [WHO]: meaning, similarity and guidance for local bilingual task and diagnostic matching
 * [FROM]: Credential masking in event-signals and a closed vocabulary of software concepts
 * [TO]: Adaptive ranking, repair traces and opt-in transfer of reviewed generic guidance
 * [HERE]: packages/mem-core/src/adaptive/semantics.ts
 */
import { redactCredentials } from "../event-signals.js";

/** Terms can contain workspace words. Only allowlisted concepts have portable guidance. */
export interface Meaning {
	concepts: string[];
	terms: string[];
	negated?: string[];
}

// Order specific symptoms before catch-all failures such as TypeError and AssertionError.
const diagnoses: [string, RegExp, string][] = [
	["missing-module", /\b(?:ts2307|(?:err_)?module_not_found|modulenotfounderror|cannot find (?:the )?(?:module|package)|no module named|(?:could not|cannot|unable to|failed to) resolve (?:the )?(?:module|import|dependency(?! tree))|module not found|missing (?:module|import)|unresolved (?:import|module))\b|(?:找不到|无法(?:找到|解析|加载))[^，。\n]{0,10}(?:模块|依赖包|导入)|模块(?:缺失|不存在|未找到|找不到|解析失败)/,
		"Check the import path, installed dependencies and module resolution settings."],
	["missing-file", /\b(?:enoent|filenotfound(?:error|exception)|no such file|file (?:not found|does not exist|is missing)|missing file|path does not exist)\b|文件(?:不存在|未找到|丢失)|(?:找不到|没有该)(?:这个|该)?文件|路径不存在/,
		"Check the working directory, path casing and whether the input was generated."],
	["missing-export", /\b(?:ts2305|ts2614|ts1192|no exported member|has no default export|does not provide an export|cannot import name|not exported)\b|(?:没有|未|缺少)(?:默认)?导出/,
		"Compare the named and default imports with the public exports."],
	["missing-name", /\b(?:ts2304|ts2552|nameerror|referenceerror|cannot find name|is not defined|undeclared identifier|unresolved reference|unknown identifier)\b|(?:找不到|未声明的)(?:名称|变量|标识符)|(?:变量|名称|标识符)未定义/,
		"Check declarations, lexical scope and imported names."],
	["missing-field", /\b(?:ts2339|ts2741|attributeerror|has no attribute|property .{1,64} (?:does not exist|is missing)|missing (?:property|field|attribute))\b|(?:缺少|不存在的)(?:属性|字段)|(?:属性|字段)不存在/,
		"Compare the actual object shape with the declared fields at the point of use."],
	["implicit-any", /\b(?:ts7006|ts7031|ts7053|ts7005|implicitly has an? .?any.? type|implicit any)\b|隐式(?:具有|的|为)?\s*any/,
		"Check contextual typing and annotate the unresolved input type."],
	["null-access", /\b(?:ts253[12]|ts1804[789]|nullpointerexception|nullreferenceexception|cannot (?:read|set) propert(?:y|ies) of (?:null|undefined)|possibly ['"]?(?:null|undefined)|null (?:dereference|pointer|reference)|dereferenc(?:e|ing) (?:a )?null|nonetype.{0,16}no attribute)\b|空(?:指针|引用|值解引用)|(?:可能|对象)为(?:空|null|undefined)/,
		"Trace the nullable value and validate it before dereferencing."],
	["not-callable", /\b(?:ts2349|not (?:a function|callable)|no call signatures)\b|不可调用|不是函数/,
		"Check the resolved binding and its call signature before invoking it."],
	["argument-count", /\b(?:ts2554|ts2555|ts2556|expected \d+ arguments?,? but got|missing \d+ required positional arguments?|wrong number of arguments|arity mismatch)\b|参数(?:个数|数量)(?:错误|不符|不匹配)/,
		"Compare the call arguments with the current function signature."],
	["duplicate-name", /\b(?:ts2300|ts2451|duplicate (?:identifier|declaration)|cannot redeclare|has already been declared)\b|重复(?:标识符|声明|定义)/,
		"Check the declaration scope for duplicate bindings and generated declarations."],
	["invalid-json", /\b(?:jsondecodeerror|invalid json|malformed json|unexpected end of json|json parse error|json parsing failed|not valid json)\b|json\s*(?:解析失败|格式错误|无效)|无效的?\s*json/,
		"Inspect the serialized value and verify that the input is complete JSON."],
	["syntax-error", /\b(?:syntaxerror|ts1005|ts1109|ts1128|unexpected token|syntax error|unterminated string)\b|语法错误|未闭合的字符串/,
		"Inspect delimiters and syntax immediately before the parser location."],
	["type-mismatch", /\b(?:ts2322|ts2345|ts2769|ts2416|ts2352|typeerror|is not assignable to|incompatible types?|type (?:incompatibility|mismatch)|mismatched types|no overload matches)\b|类型(?:不兼容|不匹配|错误|不一致)|不能将类型|无法将类型/,
		"Compare supplied and expected types at the boundary and check the selected overload."],
	["permission-denied", /\b(?:eacces|eperm|permissionerror|permission denied|operation not permitted|access (?:is )?denied|insufficient permissions?|lacks? permissions?)\b|权限(?:不足|不够|被拒绝)|无权(?:限|访问)|没有权限|拒绝访问/,
		"Check the active identity, resource ownership and required permissions."],
	["address-in-use", /\b(?:eaddrinuse|address already in use|port(?: \d+)? (?:is )?(?:(?:already )?(?:in use|taken|occupied)|busy)|port conflict)\b|端口\s*\d*\s*(?:已|被|已被)?(?:占用|冲突)|地址已被使用/,
		"Check for an existing listener and whether the previous instance released its port."],
	["connection-refused", /\b(?:econnrefused|connectionrefusederror|connection (?:was )?refused|refused (?:the )?connection)\b|(?:连接(?:被|遭)?拒绝|拒绝连接)/,
		"Verify the endpoint, port and service readiness before retrying."],
	["connection-reset", /\b(?:econnreset|epipe|connectionreseterror|connection reset|socket hang up|broken pipe|peer closed the connection)\b|连接(?:被)?重置|管道破裂/,
		"Check the peer lifecycle and connection reuse across retries."],
	["dns-failure", /\b(?:enotfound|eai_again|name or service not known|(?:dns|name resolution) (?:failure|failed)|cannot resolve host|could not resolve host)\b|(?:域名|dns)\s*解析失败/,
		"Check the hostname and resolver configuration."],
	["timeout", /\b(?:etimedout|esockettimedout|(?:connect|read|request|socket|gateway)?timeouts?(?:error|exception)?|tim(?:e|ed|ing) out|(?:exceeded|missed) (?:the )?deadline|deadline (?:exceeded|expired)|ran out of time|took too long to respond)\b|超时|未在规定时间内/,
		"Check the deadline, operation latency and retry budget."],
	["rate-limit", /\b(?:http[ /]429|too many requests|rate[- ]limit(?:ed|ing)?|quota exceeded|throttled requests?)\b|请求(?:过多|过于频繁)|限流|超过配额/,
		"Check request concurrency, server retry hints and backoff."],
	["out-of-memory", /\b(?:enomem|outofmemoryerror|memoryerror|oomkilled|out of memory|heap limit|memory exhausted)\b|内存(?:不足|耗尽|溢出)/,
		"Check peak allocation, retained references and batch sizes."],
	["disk-full", /\b(?:enospc|no space left on device|disk (?:is )?full|insufficient disk space)\b|磁盘(?:已满|空间不足)/,
		"Check free disk space, quotas and available inodes."],
	["stack-overflow", /\b(?:stackoverflowerror|recursionerror|maximum call stack|maximum recursion depth|stack overflow)\b|栈溢出|递归过深/,
		"Check recursive termination and cyclic calls."],
	["race-condition", /\b(?:race condition|data race|concurrent (?:update|modification)|lost update|out[- ]of[- ]order (?:events?|updates?|responses?))\b|竞态(?:条件)?|并发(?:冲突|修改)|数据竞争|乱序(?:更新|响应)/,
		"Check ordering, concurrent writers and cancellation of stale work."],
	["flaky-test", /\b(?:(?:flaky|intermittent|non-?deterministic) (?:tests?|specs?|checks?)|tests? (?:sporadically fail|fail intermittently|(?:is|are) flaky))\b|测试(?:偶尔失败|间歇性失败|不稳定)/,
		"Check order dependence, shared state, timing and nondeterministic fixtures."],
	["stale-cache", /\b(?:stale cache|cache (?:invalidation|is stale)|outdated cache|cached .{1,24} out of date)\b|缓存(?:过期|未刷新|未失效)|陈旧缓存/,
		"Check cache keys, invalidation and freshness after a write."],
	["dependency-conflict", /\b(?:eresolve|dependency conflict|conflicting peer dependency|unable to resolve dependency tree|version conflict|incompatible versions?)\b|(?:依赖|版本)冲突|版本不兼容/,
		"Compare compatible dependency ranges and the resolved lockfile."],
	["assertion-failure", /\b(?:err_assertion|assertionerror|assertion (?:failed|failure)|expected values to be (?:strictly |deeply )?equal)\b|断言(?:失败|错误)/,
		"Compare actual and expected values against the intended contract."],
	["encoding", /\b(?:unicodedecodeerror|unicodeencodeerror|invalid utf-?8|malformed unicode|encoding mismatch|mojibake)\b|乱码|编码(?:错误|不匹配)/,
		"Check encoding at the input and output boundaries."],
];

const specializations = [
	["null-access", "type-mismatch"],
	["null-access", "missing-field"],
	["not-callable", "type-mismatch"],
	["invalid-json", "syntax-error"],
] as const;
const templates = new Map(diagnoses.map(([id, , message]) => [id, message]));

/** Never interpolate a project-controlled value into portable advice. */
export function guidance(id: string): string | undefined {
	return templates.get(id);
}

// Keep broad topics separate from diagnoses. Matching one topic is weak evidence.
const aliases = [
	"auth authenticate authentication signin login 登录 登陆 认证 鉴权",
	"credentials credential password passwords 凭据 凭证 密码",
	"permission permissions authorization authorize 权限 授权",
	"settings setting configuration configurations configure config preferences preference 配置 设置 偏好",
	"session sessions 会话",
	"resume restore restoring recover recovery resumption restored resumed 恢复 重开 续接",
	"persist save saved saving persistence store storage 保留 保存 存储 持久化",
	"cache caching cached caches 缓存",
	"fetch download retrieve retrieval lookup load loading 载入 加载 获取 下载",
	"search searches searching find query queries filter filtering 搜索 查找 查询 过滤",
	"rank ranking rerank prioritization prioritize 排序 排名 优先级",
	"deduplicate dedupe duplicates duplicate duplication redundant 去重 重复 冗余",
	"network networking connect connection connections 网络 连接",
	"startup launch boot start restart relaunch reboot initialize 启动 初始化 重启",
	"shutdown exit quit termination terminate 关机 退出 终止",
	"log logs diagnostic diagnostics logging 日志 诊断",
	"retry retries retrying backoff 重试 退避",
	"concurrency concurrent parallel parallelism simultaneous simultaneously 并发 并行",
	"cancel cancellation canceling cancelled canceled abort aborted interrupt interruption 取消 中止 中断",
	"cleanup dispose disposal release free teardown 清理 销毁 释放",
	"terminal console shell tui 终端 控制台",
	"render rendering redraw painting repaint display 显示 渲染 重绘",
	"layout alignment align sizing 排版 布局 对齐",
	"input typing keyboard keypress keystroke 输入 键盘 按键",
	"clipboard paste copy pasting 剪贴板 粘贴 复制",
	"image images picture pictures 图片 图像",
	"stream streams streaming incremental 流式 增量",
	"speed slow slowly sluggish lag latency delay delayed performance faster 卡顿 缓慢 延迟 性能 提速",
	"hang hangs hanging stall stuck freeze frozen unresponsive deadlock 卡住 卡死 无响应 死锁",
	"dependency dependencies package packages 依赖 软件包",
	"install installation installing installer 安装",
	"compile compiler compilation compiling build building 编译 构建",
	"test tests testing suite 测试",
	"validate validation verify verification check checks 校验 验证 检查",
	"serialize serialization serialized encode encoding 序列化 编码",
	"parse parsing parser decode decoding deserialize 解析 解码 反序列化",
	"limit limits maximum cap quota budget capacity 限制 上限 配额 预算 容量",
	"truncate truncation clipped trimming trim 截断 裁剪",
	"history historical transcript transcripts 历史 会话记录",
	"enable enabled enabling activate activation 启用 开启 打开",
	"disable disabled disabling deactivate 禁用 关闭 停用",
];

const names = new Map<string, string>();
for (const group of aliases) {
	const words = group.split(" ");
	for (const word of words) names.set(word, words[0]!);
}
const chinese = new RegExp([...names.keys()].filter(word => /^[\u4e00-\u9fff]/.test(word))
	.sort((a, b) => b.length - a.length).join("|"), "g");
const ignore = new Set((
	"a an and any are as at be been but by can could did do does for from get have has had how if in into is it its " +
	"make may more no not of on or our out please should so some than that the their then these this to up use " +
	"using when where which will with without you your fix fixes fixed fixing repair bug feature issue problem " +
	"failed fails failing failure error errors exception handle handling support add change changes update " +
	"improve new old code file files path src lib index ts js testdata redacted"
).split(" "));
const negative = /(?:\b(?:no longer|no|not|never|without|exclude|avoid|except|ignore|isn't|don't|rather than|instead of)(?: an?| the| due to| caused by| use| using)?\s*|(?:不是因为|不是|并非|不要(?:使用)?|不再|没有|排除|而非|无需|禁止)\s*)$/;
const weak = new Set(["enable", "disable", "test", "compile", "validate", "fetch", "limit", "persist", "speed"]);

/** Compute a bounded, local profile. No external dictionary, model or index is needed. */
export function meaning(text: string): Meaning {
	const sample = redactCredentials(text.slice(0, 4096)).normalize("NFKC").replace(/\x1b\[[\d;]*m/g, "");
	const lower = sample.toLowerCase().replace(/\bts\((\d{4,5})\)/g, "ts$1  ");
	const concepts = new Set<string>(), excluded = new Set<string>(), terms = new Set<string>();
	const add = (id: string, position: number) => {
		if (negative.test(lower.slice(Math.max(0, position - 40), position))) excluded.add(id);
		else concepts.add(id);
	};
	for (const [id, pattern] of diagnoses) {
		const match = pattern.exec(lower);
		const pos = match ? match.index : lower === id ? 0 : id.includes("-") ? lower.indexOf(id) : -1;
		if (pos !== -1) add(id, pos);
	}
	// A language wrapper often describes the same failure with two labels.
	for (const [specific, generic] of specializations) {
		if (concepts.has(specific)) concepts.delete(generic);
	}
	let scanned = 0;
	for (const hit of sample.matchAll(/[a-zA-Z][a-zA-Z0-9_-]*|[\u4e00-\u9fff]+/g)) {
		if (++scanned > 100 || terms.size >= 48 || concepts.size >= 16) break;
		const word = hit[0];
		if (/^[\u4e00-\u9fff]/.test(word)) {
			for (const chineseWord of word.matchAll(chinese)) add(names.get(chineseWord[0])!, hit.index + chineseWord.index);
			for (let i = 1; i < word.length && terms.size < 48; i++) terms.add(word.slice(i - 1, i + 1));
			continue;
		}
		if (word.length > 64) continue;
		const parts = word.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
			.toLowerCase().split(/[\s_-]+/);
		if (parts.length > 1) terms.add(parts.join(""));
		for (const part of parts) {
			const id = names.get(part);
			if (id) add(id, hit.index);
			else if (part.length > 2 && !ignore.has(part) && /[a-z]/.test(part)) terms.add(part);
		}
	}
	const result: Meaning = { concepts: [...concepts].slice(0, 16), terms: [...terms].slice(0, 48) };
	if (excluded.size) result.negated = [...excluded].filter(id => !concepts.has(id)).slice(0, 16);
	return result;
}

function conflicts(a: Meaning, b: Meaning): boolean {
	return !!a.negated?.some(id => b.concepts.includes(id))
		|| (a.concepts.includes("enable") && b.concepts.includes("disable") && !a.concepts.includes("disable"));
}

/** Scores >= 0.55 indicate one specific diagnosis or at least two aligned semantic features. */
export function similarity(a: Meaning, b: Meaning): number {
	if (conflicts(a, b) || conflicts(b, a)) return 0;
	const shared = a.concepts.filter(id => b.concepts.includes(id));
	const common = a.terms.filter(term => b.terms.includes(term));
	if (!shared.length && !common.length) return 0;
	const coverage = (shared.length + common.length) /
		Math.max(a.concepts.length + a.terms.length, b.concepts.length + b.terms.length);
	if (shared.some(id => templates.has(id))) return Math.min(1, 0.73 + 0.27 * coverage);
	if (a.concepts.some(id => templates.has(id)) && b.concepts.some(id => templates.has(id))) return 0;
	const topics = shared.filter(id => !weak.has(id)).length;
	const words = common.filter(term => term.length >= 4).length;
	if (topics && shared.length + words >= 2) return Math.min(1, 0.55 + 0.4 * coverage);
	if (words >= 2 || common.length >= 4) return Math.min(0.85, 0.25 + 0.63 * coverage);
	return Math.min(0.45, 0.12 * topics + 0.1 * words + 0.05 * shared.length + 0.23 * coverage);
}
