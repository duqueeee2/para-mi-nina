// In-memory conditional store; never reaches any Netlify account.
const { randomBytes }=require('node:crypto');
const secret=randomBytes(32).toString('base64url');
function fixture(){
  const records=new Map();
  let seq=0,reads=0;
  const getStore=({name})=>({
    async getWithMetadata(key){
      reads++;const rec=records.get(name+':'+key);
      return rec?structuredClone(rec):null;
    },
    async delete(key){records.delete(name+':'+key);},
    async setJSON(key,data,condition){
      const k=name+':'+key,existing=records.get(k);
      if(condition.onlyIfNew&&existing || condition.onlyIfMatch&&condition.onlyIfMatch!==existing?.etag)return {modified:false};
      const etag=String(++seq);records.set(k,{data:structuredClone(data),etag});return {modified:true,etag};
    }
  });
  return {getStore,records,get reads(){return reads;}};
}
module.exports={fixture,secret};

