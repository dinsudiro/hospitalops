// Opt-in integration probe: parses a real >75 MiB CSV in the production worker.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const padding='x'.repeat(80*1024*1024),file=new Blob(['No.Reg,Nama Pasien,Tanggal Masuk,UNIT,Total Billing,Unused\nSYNTH-1,Synthetic patient,2026-11-01,IGD,100,',padding,'\n']);
Object.defineProperty(file,'name',{value:'synthetic-large.csv'});assert(file.size>75*1024*1024);let result,updates=0;const ctx=vm.createContext({TextDecoder,Uint8Array,ArrayBuffer,console,setTimeout,self:{postMessage(value){if(value.progress)updates++;else result=value;}}});
ctx.importScripts=(...names)=>{for(const name of names)vm.runInContext(fs.readFileSync(name.split('?')[0].replace(/^\.\//,''),'utf8'),ctx);};
vm.runInContext(fs.readFileSync('hospitalops-patient-worker.js','utf8'),ctx);await ctx.self.onmessage({data:{file}});
assert(!result.error,result.error);assert.equal(result.sections[0].rows.length,2);assert.equal(result.sections[0].rows[1][0],'SYNTH-1');assert.equal(result.sections[0].rows[1][5].length,padding.length);assert(updates>1);
console.log('PASS: actual '+file.size+'-byte CSV read and parsed with '+updates+' worker progress updates. No database write.');
