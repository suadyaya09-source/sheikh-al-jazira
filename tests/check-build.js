import {readFile,readdir,stat} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {resolve,dirname} from 'node:path'
const root=resolve('dist')
const list=await readdir(root,{recursive:true})
for(const path of ['index.html','sand.png','wind.png','wadi.glb','emblem.svg','licenses/Three.txt','licenses/Apache-2.0.txt','licenses/Amiri.txt','licenses/Cinzel.txt','licenses/Noto.txt']){
  assert((await stat(resolve(root,path))).size>128,path)
}
assert(list.some(v=>v.includes('physics-')&&v.endsWith('.js')))
assert(list.some(v=>v.includes('renderer-')&&v.endsWith('.js')))
assert(list.filter(v=>v.endsWith('woff2')).length>=5)
for(let file of list){
  assert(!file.endsWith('.map')&&!file.includes('.env')&&!file.includes('.git'))
  if(!/\.(js|css|html)$/.test(file))continue
  let path=resolve(root,file),content=await readFile(path,'utf8')
  assert(!/(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|sk-proj-[A-Za-z0-9_-]{40,}|-----BEGIN (RSA )?PRIVATE KEY-----)/.test(content))
  if(!file.endsWith('js')){
    let regex=file.endsWith('.css')?/url\(["']?([^"')]+)["']?\)/g:/(?:href|src)="([^"]+)"/g
    for(let [,asset] of content.matchAll(regex)){
      if(asset.startsWith('data:'))continue
      assert(!asset.startsWith('/')&&!asset.includes('://'),asset)
      assert((await stat(resolve(dirname(path),asset))).size>0,asset)
    }
  }
}
console.log('Verified relative HTML and CSS paths, local game assets, licenses and static client bundle.')
