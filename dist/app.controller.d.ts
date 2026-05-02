import { AppService } from './app.service';
type GenerateResponse = Readonly<{
    lenguaje: string;
    prueba: string;
    modelo: string;
}>;
export declare class AppController {
    private readonly appService;
    constructor(appService: AppService);
    getHello(): string;
    generate(body: unknown, contentType?: string): Promise<GenerateResponse>;
}
export {};
