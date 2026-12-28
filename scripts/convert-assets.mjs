import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS, EXTTextureWebP} from '@gltf-transform/extensions';
import {prune, dedup, quantize, resample} from '@gltf-transform/functions';
import sharp from 'sharp';
import {execFileSync} from 'child_process';
import fs from 'fs';
// Ishlatish: git clone https://github.com/microsoft/Microsoft-Rocketbox && node scripts/convert-assets.mjs ./Microsoft-Rocketbox
// Kerak: npm i -D fbx2gltf @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp; Python + Pillow
const R=(process.argv[2]??'./Microsoft-Rocketbox')+'/Assets/Avatars/';
fs.mkdirSync('conv',{recursive:true});
const list={victor:'Professions/Business_Male_01',malika:'Professions/Business_Female_01',rustam:'Professions/Business_Male_04',nilufar:'Adults/Female_Adult_15',don:'Professions/Business_Male_02',self:'Professions/Business_Male_05'};
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const [id,p] of Object.entries(list)){
  const n=p.split('/')[1];
  execFileSync(`./node_modules/fbx2gltf/bin/${process.platform==='win32'?'Windows_NT/FBX2glTF.exe':process.platform==='darwin'?'Darwin/FBX2glTF':'Linux/FBX2glTF'}`,['-b','-i',R+p+'/Export/'+n+'.fbx','-o','conv/'+id],{stdio:'ignore'});
  const d=await io.read('conv/'+id+'.glb'); const root=d.getRoot();
  for(const a of root.listAnimations()) a.dispose();
  for(const t of root.listTextures()) t.dispose();
  const files=fs.readdirSync(R+p+'/Textures');
  const tex=async(suffix,size,q,alpha)=>{const f=files.find(x=>x.toLowerCase().endsWith(suffix)); if(!f) return null;
    // TGA -> PNG (PIL), keyin WebP
    execFileSync('python3',['-c','import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2])',R+p+'/Textures/'+f,'conv/t.png']);
    let s=sharp('conv/t.png').resize(size,size); if(!alpha) s=s.removeAlpha();
    return d.createTexture(f.replace('.tga','')).setImage(await s.webp({quality:q,alphaQuality:90}).toBuffer()).setMimeType('image/webp');};
  d.createExtension(EXTTextureWebP).setRequired(true);
  for(const m of root.listMaterials()){
    const nm=m.getName().toLowerCase(); const part=nm.endsWith('head')?'head':nm.endsWith('body')?'body':'opacity';
    const c=await tex(part+'_color.tga', part==='opacity'?512:1024, 86, part==='opacity');
    m.setBaseColorTexture(c).setBaseColorFactor([1,1,1,1]).setMetallicFactor(0).setRoughnessFactor(part==='head'?0.62:0.78).setEmissiveFactor([0,0,0]);
    if(part!=='opacity'){const nt=await tex(part+'_normal.tga',1024,82,false); if(nt) m.setNormalTexture(nt); m.setAlphaMode('OPAQUE');}
    else m.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
    console.log(id,m.getName(),!!c);
  }
  await d.transform(dedup(),prune({keepLeaves:true}),quantize());
  await io.write('public/models/'+id+'.glb',d);
}
