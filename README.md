# Proxy Inteligente LLM

## Descripcion
Servicio HTTP que actua como proxy entre un cliente y un motor LLM para convertir una funcion en una prueba unitaria. La entrada es JSON con `lenguaje` y `codigo`, y la salida es solo el codigo de la prueba.

## Endpoint
`POST /generate`

### Body (JSON)
```json
{
  "lenguaje": "Nombre del lenguaje",
  "codigo": "Cuerpo de la funcion"
}
```

### Respuesta
```json
{
  "lenguaje": "Nombre del lenguaje",
  "prueba": "<codigo de la prueba>",
  "modelo": "nombre del modelo"
}
```

## Variables de entorno
- `OLLAMA_URL`: base del motor LLM. Default: `localhost` puerto `11434`
- `OLLAMA_MODEL`: modelo a usar. Default: `gemma3:270m`
- `OLLAMA_TEMPERATURE`: temperatura. Default: `0.1`
- `OLLAMA_TIMEOUT_MS`: timeout en milisegundos. Default: `20000`
- `PORT`: puerto del servidor. Default: `3000`

## Scripts
```bash
npm install
npm run start
```
