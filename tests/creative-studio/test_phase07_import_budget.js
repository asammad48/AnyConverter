const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const fs = require('node:fs/promises');
const path = require('node:path');

async function main() {
  const [photo,...large] = process.argv.slice(2);
  assert(photo && large.length===3,'Pass the orientation JPEG followed by three large raster fixtures');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    const origin = process.env.STUDIO_TEST_ORIGIN || 'http://localhost:3000';
    await page.goto(origin + '/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
    const panel=page.locator('#cs-shot-gallery-editor');
    async function shot(){
      await page.locator('#cs-shot-gallery-open').click();
      await page.locator('[data-intent=feature]').click();
      return panel.locator('[data-slot]').first();
    }
    const status=panel.locator('fieldset > span[role=status]').first();
    const input=await shot();
    await input.setInputFiles(photo);
    await status.getByText(path.basename(photo),{exact:false}).waitFor();
    const dimensions=await page.evaluate(()=>app.project.assets.map(asset=>[asset.width,asset.height]));
    assert.deepEqual(dimensions,[[60,120]]);
    await panel.getByLabel('Remove photo metadata on import',{exact:true}).check();
    await input.setInputFiles(photo);
    await status.getByText(path.basename(photo).replace('.jpg','.png'),{exact:false}).waitFor();
    const privacy=await page.evaluate(()=>{
      const asset=app.project.assets.at(-1);
      const bytes=app.assetBlobs.get(asset.id);
      return {method:asset.extractionMethod,png:bytes[0]===137,width:asset.width,height:asset.height,
        exif:new TextDecoder('latin1').decode(bytes).includes('eXIf')};
    });
    assert.deepEqual(privacy,{method:'local-metadata-stripped',png:true,width:60,height:120,exif:false});
    for(const [index,fixture] of large.entries()){
      const target=await shot();
      await target.setInputFiles(fixture);
      await status.getByText(index<2?path.basename(fixture):'reached its local media budget',{exact:false}).waitFor();
    }
    const attachedBeforeRace=await page.evaluate(()=>StudioShotComposition.mediaNodes(app.project).filter(node=>node.assetId).length);
    assert.equal(attachedBeforeRace,3);
    const race=await shot();
    const first=await fs.readFile(large[0]);
    await race.evaluate((input,base64)=>{
      const replace=file=>{
        const transfer=new DataTransfer();
        transfer.items.add(file);
        input.files=transfer.files;
        input.dispatchEvent(new Event('change',{bubbles:true}));
      };
      replace(new File([Uint8Array.from(atob(base64),char=>char.charCodeAt(0))],'earlier.png',{type:'image/png'}));
      replace(new File(['<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#23aa87"/></svg>'],'newer.svg',{type:'image/svg+xml'}));
    },first.toString('base64'));
    await status.getByText('newer.svg',{exact:false}).waitFor();
    const result=await page.evaluate(()=>({
      lastBound:app.project.assets.find(asset=>asset.id===StudioShotComposition.mediaNodes(app.project).at(-1).assetId)?.originalFileName
    }));
    assert.equal(result.lastBound,'newer.svg');
    if(process.env.PHASE07_OUTPUT)await fs.writeFile(path.join(process.env.PHASE07_OUTPUT,'import-budget.json'),JSON.stringify({privacy,attachedBeforeRace,...result},null,2));
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
