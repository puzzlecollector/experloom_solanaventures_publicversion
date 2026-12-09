import { handleRequest } from '../../backend/index.mjs'
export const onRequest = (context) => handleRequest(context.request, context.env, context)
