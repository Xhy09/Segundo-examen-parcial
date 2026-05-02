export type GenerateInput = Readonly<{
    language: string;
    code: string;
}>;
export type GenerateResult = Readonly<{
    output: string;
    latencyMs: number;
    model: string;
}>;
export declare class InferenceError extends Error {
    readonly code: string;
    readonly latencyMs?: number;
    constructor(code: string, message: string, latencyMs?: number);
}
export declare class AppService {
    getHello(): string;
    generateTest(input: GenerateInput): Promise<GenerateResult>;
}
