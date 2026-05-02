"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppService = exports.InferenceError = void 0;
const common_1 = require("@nestjs/common");
class InferenceError extends Error {
    code;
    latencyMs;
    constructor(code, message, latencyMs) {
        super(message);
        this.code = code;
        this.latencyMs = latencyMs;
    }
}
exports.InferenceError = InferenceError;
const DEFAULT_MODEL = process.env.OLLAMA_MODEL ?? 'gemma3:270m';
const DEFAULT_BASE_URL = process.env.OLLAMA_URL ?? 'http://localhost:11434';
const DEFAULT_TIMEOUT_MS = parseInt(process.env.OLLAMA_TIMEOUT_MS ?? '20000', 10);
const DEFAULT_TEMPERATURE = parseFloat(process.env.OLLAMA_TEMPERATURE ?? '0');
const SYSTEM_PROMPT = 'You are a strict code generator. Given a programming language and a function body, output ONLY the unit test code in the SAME language. ' +
    'No explanations, no greetings, no markdown fences. Return a complete test file with imports and at least one assertion. ' +
    'Use the standard library: Java -> JUnit, Python -> pytest or unittest (prefer pytest if not specified), JavaScript/TypeScript -> Jest. ' +
    'Do NOT output code from a different language. Return only code.';
const USER_PROMPT_TEMPLATE = 'Language: {{LANGUAGE}}\nFunction:\n{{CODE}}';
const RETRY_PROMPT_TEMPLATE = 'Return ONLY {{LANGUAGE}} unit tests for the function below. Do NOT use any other language. ' +
    'Use the standard test library for {{LANGUAGE}}. Output only code.\nFunction:\n{{CODE}}';
function toFiniteNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}
function buildUserPrompt(input) {
    return USER_PROMPT_TEMPLATE.replace('{{LANGUAGE}}', input.language).replace('{{CODE}}', input.code);
}
function buildRetryPrompt(input) {
    return RETRY_PROMPT_TEMPLATE.replace(/{{LANGUAGE}}/g, input.language).replace('{{CODE}}', input.code);
}
function extractCodeBlock(output) {
    const fenceMatch = output.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
    if (fenceMatch && fenceMatch[1]) {
        return fenceMatch[1].trim();
    }
    const trimmed = output.trim();
    if (trimmed.startsWith('```')) {
        const lines = trimmed.split(/\r?\n/);
        if (lines.length > 1) {
            return lines.slice(1).join('\n').trim();
        }
    }
    return trimmed;
}
function isLikelyCode(output) {
    const trimmed = output.trim();
    if (trimmed.length < 10) {
        return false;
    }
    const signals = [
        'assert',
        'expect(',
        'describe(',
        'it(',
        'test(',
        '@Test',
        'pytest',
        'unittest',
        'JUnit',
        'jest',
        'assertEquals',
        'assertTrue',
        'assertFalse',
        'from ',
        'import ',
        'class ',
        'def test_',
    ];
    return signals.some((token) => trimmed.includes(token));
}
function isValidForLanguage(output, language) {
    const text = output.trim();
    const lang = language.trim().toLowerCase();
    if (lang.includes('python')) {
        return ((text.includes('def test_') ||
            text.includes('pytest') ||
            text.includes('unittest') ||
            text.includes('class Test')) &&
            (text.includes('assert') || text.includes('self.assert')) &&
            !text.includes('org.junit') &&
            !text.includes('@Test'));
    }
    if (lang === 'java' || lang.startsWith('java ')) {
        return ((text.includes('import org.junit') || text.includes('@Test')) &&
            text.includes('class ') &&
            (text.includes('assertEquals') ||
                text.includes('assertTrue') ||
                text.includes('assertFalse') ||
                text.includes('Assertions.')) &&
            !text.includes('def test_') &&
            !text.includes('pytest'));
    }
    if (lang.includes('javascript') || lang.includes('typescript')) {
        return ((text.includes('describe(') ||
            text.includes('it(') ||
            text.includes('test(')) &&
            text.includes('expect(') &&
            !text.includes('org.junit') &&
            !text.includes('@Test'));
    }
    return isLikelyCode(text);
}
let AppService = class AppService {
    getHello() {
        return 'Hello World!';
    }
    async generateTest(input) {
        const model = DEFAULT_MODEL;
        const baseUrl = DEFAULT_BASE_URL.replace(/\/+$/, '');
        const timeoutMs = toFiniteNumber(DEFAULT_TIMEOUT_MS, 20000);
        const temperature = toFiniteNumber(DEFAULT_TEMPERATURE, 0.1);
        const userPrompt = buildUserPrompt(input);
        const payload = Object.freeze({
            model,
            prompt: userPrompt,
            system: SYSTEM_PROMPT,
            stream: false,
            options: Object.freeze({
                temperature,
                num_predict: 512,
                stop: ['```'],
            }),
        });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const start = Date.now();
        try {
            const response = await fetch(`${baseUrl}/api/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
            const latencyMs = Date.now() - start;
            if (!response.ok) {
                throw new InferenceError('model_unavailable', `Model error: ${response.status}`, latencyMs);
            }
            const data = (await response.json());
            const rawOutput = data.response ?? '';
            const output = extractCodeBlock(rawOutput);
            if (!isLikelyCode(output) || !isValidForLanguage(output, input.language)) {
                const retryPayload = Object.freeze({
                    model,
                    prompt: buildRetryPrompt(input),
                    system: SYSTEM_PROMPT,
                    stream: false,
                    options: Object.freeze({
                        temperature,
                        num_predict: 512,
                        stop: ['```'],
                    }),
                });
                const retryResponse = await fetch(`${baseUrl}/api/generate`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(retryPayload),
                    signal: controller.signal,
                });
                if (!retryResponse.ok) {
                    throw new InferenceError('invalid_output', 'Model output is not valid test code.', latencyMs);
                }
                const retryData = (await retryResponse.json());
                const retryOutput = extractCodeBlock(retryData.response ?? '');
                if (!isLikelyCode(retryOutput) || !isValidForLanguage(retryOutput, input.language)) {
                    throw new InferenceError('invalid_output', 'Model output is not valid test code.', latencyMs);
                }
                return Object.freeze({
                    output: retryOutput,
                    latencyMs,
                    model: retryData.model ?? model,
                });
            }
            return Object.freeze({
                output,
                latencyMs,
                model: data.model ?? model,
            });
        }
        catch (error) {
            const latencyMs = Date.now() - start;
            if (error instanceof InferenceError) {
                throw error;
            }
            if (error instanceof Error && error.name === 'AbortError') {
                throw new InferenceError('timeout', 'Inference timed out.', latencyMs);
            }
            throw new InferenceError('model_unavailable', 'Model unavailable.', latencyMs);
        }
        finally {
            clearTimeout(timer);
        }
    }
};
exports.AppService = AppService;
exports.AppService = AppService = __decorate([
    (0, common_1.Injectable)()
], AppService);
//# sourceMappingURL=app.service.js.map