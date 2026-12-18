import {getStore} from '@netlify/blobs-sync';
import {createCoupleHandler} from '../lib/couple-api.mjs';
export default createCoupleHandler({getStore});
export const config={path:'/api/couple'};
