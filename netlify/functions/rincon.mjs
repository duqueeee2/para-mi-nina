import { getStore } from '@netlify/blobs-sync';
import { createHandler } from '../lib/rincon-sync.mjs';
export default createHandler({getStore});
export const config={path:'/api/rincon'};
