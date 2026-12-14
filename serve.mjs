// A local static host for the prebuilt game. Uses only Node built-ins.
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,resolve,sep} from 'node:path'
import {spawn} from 'node:child_process'
const root=fileURLToPath(new URL('./dist/',import.meta.url))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.txt':'text/plain'}
const server=http.createServer(async(req,res)=>{
  try{
    let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    let file=resolve(root,'.'+(path==='/'?'/index.html':path))
    if(!file.startsWith(resolve(root)+sep)||!types[extname(file)])throw 0
    let data=await readFile(file)
    res.writeHead(200,{'Content-Type':types[extname(file)],'X-Content-Type-Options':'nosniff'}).end(data)
  }catch{res.writeHead(404).end('File not found')}
})
server.listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/'
  console.log('Sheikh Al-Jazira   '+url)
  if(process.argv.includes('--open')&&process.platform==='win32')spawn('explorer.exe',[url],{windowsHide:true})
})
server.on('error',e=>{console.error(e.message);process.exitCode=1})
