import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Post,
} from '@nestjs/common';
import { AppService, GenerateInput, InferenceError } from './app.service';

type GenerateResponse = Readonly<{
  lenguaje: string;
  prueba: string;
  modelo: string;
}>;

type IncomingBody = Readonly<{
  lenguaje?: unknown;
  codigo?: unknown;
}>;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function parseIncoming(body: unknown): GenerateInput {
  if (!body || typeof body !== 'object') {
    throw new BadRequestException({
      error: 'invalid_request',
      message: 'Body must be a JSON object.',
    });
  }

  const payload = body as IncomingBody;

  if (!isNonEmptyString(payload.lenguaje) || !isNonEmptyString(payload.codigo)) {
    throw new BadRequestException({
      error: 'invalid_request',
      message: 'Fields "lenguaje" and "codigo" are required.',
    });
  }

  return Object.freeze({
    language: payload.lenguaje.trim(),
    code: payload.codigo.trim(),
  });
}

function logRequest(
  language: string,
  latencyMs: number,
  status: 'Exito' | 'Fallo',
): void {
  const timestamp = new Date().toISOString();
  console.log(`${timestamp} | ${language} | ${latencyMs}ms | ${status}`);
}

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Post('generate')
  @HttpCode(HttpStatus.OK)
  async generate(
    @Body() body: unknown,
    @Headers('content-type') contentType?: string,
  ): Promise<GenerateResponse> {
    let languageForLog = 'unknown';
    let latencyMs = 0;
    let status: 'Exito' | 'Fallo' = 'Fallo';

    try {
      if (!contentType || !contentType.toLowerCase().includes('application/json')) {
        throw new BadRequestException({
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
    } catch (error) {
      if (error instanceof InferenceError) {
        latencyMs = error.latencyMs ?? latencyMs;
      }

      if (error instanceof BadRequestException) {
        throw error;
      }

      const errorCode =
        error instanceof InferenceError ? error.code : 'inference_failed';

      throw new InternalServerErrorException({
        error: errorCode,
        message: 'Inference failed.',
      });
    } finally {
      logRequest(languageForLog, latencyMs, status);
    }
  }
}
