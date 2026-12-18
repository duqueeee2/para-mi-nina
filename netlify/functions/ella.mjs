import {getStore} from '@netlify/blobs-sync';
import {createEllaHandler} from '../lib/ella-space.mjs';
export default createEllaHandler({getStore});
export const config={path:'/api/ella'};
