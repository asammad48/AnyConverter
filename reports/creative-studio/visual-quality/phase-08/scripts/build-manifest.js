const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{const full=path.join(dir,entry.name);return entry.isDirectory()?walk(full):[full];});}
const files=walk(root).filter(file=>path.basename(file)!=='SHA256_MANIFEST.txt').sort();
const rows=files.map(file=>`${crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}  ${path.relative(root,file).replaceAll(path.sep,'/')}`);
fs.writeFileSync(path.join(root,'SHA256_MANIFEST.txt'),rows.join('\n')+'\n');
console.log(`${rows.length} evidence files hashed`);
