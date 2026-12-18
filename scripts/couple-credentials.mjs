// Run on your own computer. Do not paste the output into chat or commit it.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {randomBytes} from 'node:crypto';
import {hashPassword} from '../netlify/lib/couple-session.mjs';
if(!process.stdin.isTTY){console.error('Ejecuta este script en una terminal privada.');process.exit(1);}
const context=process.argv.includes('--production')?'PRODUCTION':'PREVIEW';
const hidden=new Writable({write(_chunk,_encoding,done){done();}});
const rl=createInterface({input:process.stdin,output:hidden,terminal:true});
async function ask(name){process.stderr.write('Contraseña nueva para '+name+' (12 caracteres o más, entrada oculta): ');const value=await rl.question('');process.stderr.write('\n');return value;}
try{
 const a=await ask('Duque0508'),b=await ask('AmorMio');
 if(a===b)throw Error('Usa dos contraseñas distintas.');
 const duque=await hashPassword(a),amor=await hashPassword(b);
 console.log('COUPLE_'+context+'_DUQUE_HASH='+duque);
 console.log('COUPLE_'+context+'_AMOR_HASH='+amor);
 console.log('COUPLE_'+context+'_SESSION_KEY='+randomBytes(32).toString('base64url'));
 console.log('Solo para Netlify Functions, contexto seleccionado. No compartir ni guardar en Git.');
}catch(e){console.error(e.message);process.exitCode=1;}finally{rl.close();}
