import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const ctx=vm.createContext({TextDecoder,self:{}});vm.runInContext(fs.readFileSync('runtut-csv-reader.js','utf8'),ctx);const read=async text=>(await ctx.self.readPatientCsv(new Blob([text])))[0].rows;
let rows=await read('\uFEFFNo;Nama;Catatan\r\n1;"A;B";"baris 1\nbaris 2"\r\n2;"A ""B""";🏥\r\n');assert.equal(rows.length,3);assert.equal(rows[1][1],'A;B');assert.equal(rows[1][2],'baris 1\nbaris 2');assert.equal(rows[2][1],'A "B"');assert.equal(rows[2][2],'🏥');
rows=await read('ID\tNama\n1\tSatu\n2\tDua');assert.equal(rows[2][1],'Dua');
const prefix='ID,Note\n1,"',padding='x'.repeat(4*1024*1024-prefix.length-1);rows=await read(prefix+padding+'""tail"\r\n2,last');assert.equal(rows.length,3);assert.equal(rows[1][1],padding+'"tail');assert.equal(rows[2][1],'last');
await assert.rejects(()=>read('ID,Note\n1,"unfinished'),/kutip/);
console.log('PASS streaming CSV: BOM, semicolon/tab/comma, CRLF, multiline quoted fields, escaped quotes across 4 MiB boundary, Unicode and malformed quotes.');
