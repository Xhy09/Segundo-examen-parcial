"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppController = void 0;
const common_1 = require("@nestjs/common");
const app_service_1 = require("./app.service");
function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}
function parseIncoming(body) {
    if (!body || typeof body !== 'object') {
        throw new common_1.BadRequestException({
            error: 'invalid_request',
            message: 'Body must be a JSON object.',
        });
    }
    const payload = body;
    if (!isNonEmptyString(payload.lenguaje) || !isNonEmptyString(payload.codigo)) {
        throw new common_1.BadRequestException({
            error: 'invalid_request',
            message: 'Fields "lenguaje" and "codigo" are required.',
        });
    }
    return Object.freeze({
        language: payload.lenguaje.trim(),
        code: payload.codigo.trim(),
    });
}
function logRequest(language, latencyMs, status) {
    const timestamp = new Date().toISOString();
    console.log(`${timestamp} | ${language} | ${latencyMs}ms | ${status}`);
}
let AppController = class AppController {
    appService;
    constructor(appService) {
        this.appService = appService;
    }
    getHello() {
        return this.appService.getHello();
    }
    async generate(body, contentType) {
        let languageForLog = 'unknown';
        let latencyMs = 0;
        let status = 'Fallo';
        try {
            if (!contentType || !contentType.toLowerCase().includes('application/json')) {
                throw new common_1.BadRequestException({
                    error: 'invalid_request',
                    message: 'Content-Type must be application/json.',
                });
            }
            const input = parseIncoming(body);
            languageForLog = input.language;
            const result = await this.appService.generateTest(input);
            latencyMs = result.latencyMs;
            status = 'Exito';
            return Object.freeze({
                lenguaje: input.language,
                prueba: result.output,
                modelo: result.model,
            });
        }
        catch (error) {
            if (error instanceof app_service_1.InferenceError) {
                latencyMs = error.latencyMs ?? latencyMs;
            }
            if (error instanceof common_1.BadRequestException) {
                throw error;
            }
            const errorCode = error instanceof app_service_1.InferenceError ? error.code : 'inference_failed';
            throw new common_1.InternalServerErrorException({
                error: errorCode,
                message: 'Inference failed.',
            });
        }
        finally {
            logRequest(languageForLog, latencyMs, status);
        }
    }
};
exports.AppController = AppController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", String)
], AppController.prototype, "getHello", null);
__decorate([
    (0, common_1.Post)('generate'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Headers)('content-type')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AppController.prototype, "generate", null);
exports.AppController = AppController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [app_service_1.AppService])
], AppController);
//# sourceMappingURL=app.controller.js.map