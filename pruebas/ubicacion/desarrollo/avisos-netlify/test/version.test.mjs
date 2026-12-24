import {test} from 'node:test';
import assert from 'node:assert/strict';
import {responder} from '../servicio/version.mjs';
const origin='https://antonio-guillen-peche.github.io';
const sitio='https://circulo-avisos-agp.netlify.app/api/version';
const pedido=(method='GET',headers={origin},body=undefined)=>new Request(sitio,{method,headers,body});
const id='a'.repeat(40);
const git = async (url,opt) => {
  assert.match(url,/^https:\/\/api\.github\.com\/repos\/Antonio-Guillen-Peche\/Circulo\/git\/ref\/heads\/main\?v=\d+$/);
  assert.equal(opt.credentials,'omit');
  assert.equal(opt.headers.Authorization,undefined);
  assert.equal(opt.body,undefined);
  return Response.json({ref:'refs/heads/main', object:{type:'commit',sha:id}});
};
test('La lectura solo comunica la versión pública. Una repetición de la misma versión no la reescribe',async()=>{
 let actual=null,n=0;
 const abrir=()=>({get:()=>actual,getWithMetadata:()=>actual?{etag:'uno',data:actual}:null,
   set:async(k,v,o)=>{n++;assert.equal(k,'main');assert.deepEqual(o,{onlyIfNew:true});actual=v;return {modified:true}}});
 for(const m of ['GET','POST','POST','GET']){
   const r=await responder(pedido(m),abrir,git);
   assert.equal(r.status,200);
   assert.equal(r.headers.get('access-control-allow-origin'),origin);
   assert.equal(r.headers.get('cache-control'),'no-store');
   assert.deepEqual(await r.json(),{revision:actual});
 }
 assert.equal(n,1);assert.equal(actual,id);
});
test('Nadie puede fijar una revisión, enviar credenciales o hacer que se consulte otra ruta',async()=>{
 let n=0;const abrir=()=>{n++;throw Error()};
 for(const [req,status] of [[pedido('POST',{}),403],[pedido('POST',{origin:'https://otro.invalid'}),403],
   [pedido('POST',{origin},'otro'),400],[pedido('POST',{origin,Authorization:'prueba'}),400],
   [pedido('PUT'),405],[new Request(sitio+'?ruta=otra'),400]])
  assert.equal((await responder(req,abrir,git)).status,status);
 assert.equal(n,0);
});
test('Sin confirmación de GitHub o en caso de guardados simultáneos se respeta la última versión',async()=>{
 const abrir=()=>({getWithMetadata:()=>({data:'b'.repeat(40),etag:'v1'}),
 set:async(k,v,o)=>{assert.deepEqual(o,{onlyIfMatch:'v1'});return {modified:false}}});
 assert.equal((await responder(pedido('POST'),abrir,async()=>Response.json({}))).status,503);
 assert.equal((await responder(pedido('POST'),abrir,git)).status,409);
});
