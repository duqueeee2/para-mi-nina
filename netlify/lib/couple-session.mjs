import {randomBytes, scrypt, timingSafeEqual, createHmac} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export const USERS=Object.freeze(['Duque0508','AmorMio']);
const TTL=60*60*24*30;
export const validPassword=(p,allowPin=false)=>typeof p==='string'&&((p.length>=12&&p.length<=256)||(allowPin&&/^\d{4}$/.test(p)));
export async function hashPassword(password,{allowPin=false}={}){
 if(!validPassword(password,allowPin))throw new Error('Invalid password length');
 const salt=randomBytes(16);
 const hash=await derive(password,salt,64);
 return salt.toString('hex')+':'+hash.toString('hex');
}
export async function verifyPassword(password,record,{allowPin=false}={}){
 if(!validPassword(password,allowPin)||typeof record!=='string'||!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(record))return false;
 const [salt,hash]=record.split(':');
 return timingSafeEqual(await derive(password,Buffer.from(salt,'hex'),64),Buffer.from(hash,'hex'));
}
function sign(value,key){
 if(typeof key!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(key))throw new Error('Session key not configured');
 return createHmac('sha256',key).update(value).digest('base64url');
}
export function issueSession(user,key,now=Date.now()){
 if(!USERS.includes(user))throw new Error('Unknown user');
 const body=Buffer.from(JSON.stringify({user,exp:Math.floor(now/1000)+TTL,nonce:randomBytes(16).toString('hex')})).toString('base64url');
 return body+'.'+sign(body,key);
}
export function readSession(token,key,now=Date.now()){
 try{
 if(typeof token!=='string'||token.length>1024)return null;
 const parts=token.split('.');if(parts.length!==2)return null;
 const [body,sig]=parts;
 const expected=Buffer.from(sign(body,key)),actual=Buffer.from(sig);
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;
 const data=JSON.parse(Buffer.from(body,'base64url').toString());
 if(!USERS.includes(data.user)||!Number.isSafeInteger(data.exp)||data.exp<=Math.floor(now/1000))return null;
 return data;
 }catch{return null;}
}
export const sessionCookie=token=>'__Host-couple='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+TTL;
export const clearSessionCookie=()=> '__Host-couple=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
