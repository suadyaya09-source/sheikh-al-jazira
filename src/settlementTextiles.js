// Original woven bands and weathered local materials. All maps tile, using metres for buildings.
import * as T from 'three'

export function settlementMaterials(random) {
  const N = 512
  function surface(style) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = N
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const rect = (x, y, w, h, color) => {
      ctx.fillStyle = color
      ctx.fillRect(x, y, w, h)
    }
    function shape(vertices, color) {
      ctx.fillStyle = color
      ctx.beginPath()
      for (const [x, y] of vertices) ctx.lineTo(x, y)
      ctx.closePath()
      ctx.fill()
    }
    const gray = x => `rgb(${x},${x},${x})`
    const wine = '#8e2b21', red = '#bd452d', black = '#211c20', gold = '#d99347', bone = '#ffe7ba', teal = '#265863'
    const diamond = (x, y, w, h, col) => shape([[x-w,y],[x,y-h],[x+w,y],[x,y+h]],col)
    const band = (y,h,col) => rect(0,y,N,h,col)
    const chevrons = (y,h,tone,other) => {
      band(y-h,h*2,tone)
      for (let i=0;i<32;i++) {
        const x=i*16+8
        diamond(x,y,8,h,other)
        diamond(x,y,3,h*0.45,tone)
      }
    }
    if (style === 'rug') {
      rect(0,0,N,N,wine)
      for (const i of [0,1]) {
        ctx.save()
        ctx.translate(256,256)
        ctx.rotate(i*Math.PI/2)
        ctx.translate(-256,-256)
        for(const edge of [0,460]) {
          band(edge,52,black)
          band(edge+4,3,gold)
          band(edge+9,2,bone)
          chevrons(edge+26,13,red,bone)
          band(edge+42,2,bone)
          band(edge+47,2,gold)
        }
        ctx.restore()
      }
      for(let i=0;i<8;i++) {
        for(let j=0;j<8;j++) {
          const x=81+50*i, y=81+50*j
          diamond(x,y,17,17,red)
          diamond(x,y,12,12,wine)
          diamond(x,y,5,5,gold)
        }
      }
      for(let i=0;i<4;i++) {
        const x=154+204*(i%2),y=154+204*Math.floor(i/2)
        for(let k=0;k<4;k++) {
          ctx.save()
          ctx.translate(x,y)
          ctx.rotate(k*Math.PI/2)
          shape([[-69,-69],[0,-52],[69,-69],[52,0],[-52,0]],black)
          diamond(0,-65,36,33,bone)
          diamond(0,-65,31,28,black)
          diamond(0,-66,17,15,red)
          diamond(0,-66,9,7,gold)
          ctx.restore()
        }
        diamond(x,y,76,76,gold)
        diamond(x,y,69,69,teal)
        diamond(x,y,57,57,bone)
        diamond(x,y,53,53,red)
        for(let j=0;j<8;j++) diamond(x+32*Math.sin(j*Math.PI/4),y+32*Math.cos(j*Math.PI/4),8,8,black)
        diamond(x,y,18,18,black)
        diamond(x,y,13,13,gold)
        diamond(x,y,8,8,wine)
      }
    } else if (style==='banner') {
      band(0,N,'#862e21')
      for(const side of [0,1]) {
        ctx.save()
        ctx.translate(N*side,0)
        ctx.scale(side?-1:1,1)
        rect(8,0,43,N,black)
        rect(13,0,4,N,gold)
        rect(43,0,4,N,gold)
        for(let j=0;j<N;j+=32) diamond(30,j,10,10,bone)
        ctx.restore()
      }
      for (const dy of [26,50,461,485]) chevrons(dy,11,dy%2?red:black,gold)
      ctx.save()
      ctx.translate(256,253)
      ctx.scale(1,.65)
      for(let i=0;i<8;i++) {
        ctx.rotate(Math.PI/4)
        diamond(0,-118,48,111,gold)
        diamond(0,-118,36,83,black)
        diamond(0,-151,14,35,bone)
        diamond(0,-262,12,21,red)
      }
      for(const [r,fill] of [[101,gold],[88,black],[69,bone],[51,wine]]) {
        shape(Array.from({length:8},(_,i)=>[Math.sin(i*Math.PI/4)*r,Math.cos(i*Math.PI/4)*r]),fill)
      }
      diamond(0,0,34,34,gold)
      diamond(0,0,18,18,black)
      ctx.restore()
    } else if (style==='wool') {
      band(0,N,'#362927')
      for(let i=0;i<N;i+=128) {
        band(i,1,black)
        band(i+4,3,'#715240')
        band(i+92,2,'#785749')
      }
      for(let i=0;i<N;i+=256) {
        band(i+16,4,gold)
        band(i+23,3,black)
        band(i+28,14,bone)
        band(i+46,4,gold)
      }
      band(212,108,black)
      for(let i=0;i<2;i++) {
        const y=i*96+216
        band(y,4,red)
        band(y+6,2,bone)
      }
      chevrons(241,11,wine,bone)
      chevrons(294,11,wine,bone)
      band(255,24,red)
      for(let x=0;x<=N;x+=32) {
        diamond(x,267,16,12,black)
        diamond(x,267,9,9,gold)
        diamond(x,267,5,6,bone)
      }
    } else if(style==='stone') {
      band(0,N,gray(115))
      for(let row=0;row<10;row++) {
        const n=5+Math.floor(random()*3), w=N/n
        const y=row*N/10, h=N/10, shift=row%2?w/2:0
        for(let col=-1;col<=n;col++) {
          const x=w*col+shift
          const a=random()*8+2, b=random()*7+2, c=180+random()*65
          shape([[x+a,y],[x+w-b,y],[x+w-1,y+a],[x+w-b*.4,y+h-3],[x+a,y+h-1],[x+1,y+h-b],[x+1,y+a]],gray(c))
          shape([[x+a,y],[x+w-b,y],[x+w-b*1.2,y+2],[x+2*a,y+a*.7],[x+1,y+2*a],[x+1,y+a]],gray(c+22))
          shape([[x+2,y+h-b],[x+w*.6,y+h-b*.45],[x+w-2,y+h-6],[x+w-b*.4,y+h-3],[x+a,y+h-1]],gray(c-19))
        }
      }
    } else {
      band(0,N,gray(226))
      if(style==='wood') {
        for(let x=0;x<N;x++) {
          const c=140+random()*115
          const width=.4+random()*1.8
          for(let y=0;y<N;y++) {
            rect(x+2*Math.sin(y*.0245+x*.195)+Math.sin(y*.01227+x*.157)*3,y,width,1,gray(c))
          }
        }
      }
      if(style==='clay') {
        for(let i=0;i<9700;i++) {
          const x=random()*N, y=random()*N, r=random()**7
          rect(x,y,.7+r*2,.8+r*2,gray(128+random()*130))
        }
        for(let i=0;i<18;i++) {
          let x=random()*N,y=random()*N
          ctx.beginPath()
          ctx.moveTo(x,y)
          for(let j=0;j<12;j++) ctx.lineTo(x+=(random()-.5)*8,y+=random()*5)
          ctx.strokeStyle='rgba(64,54,40,.19)'
          ctx.lineWidth=random()*1.3
          ctx.stroke()
        }
      }
    }
    // Periodic noise with softened interpolation at large scales.
    const noise=new Float32Array(N*N)
    const textile=['wool','rug','canvas','banner'].includes(style)
    if(!textile) for (const scale of [128,64,32,16,8,4]) {
      const n=N/scale
      const grid=Float32Array.from({length:n*n},()=>random()-.5)
      for(let y=0;y<N;y++) {
        const y0=Math.floor(y/scale)*n, y1=(y0+n)%(n*n), dy=y%scale/scale
        for(let x=0;x<N;x++) {
          const x0=Math.floor(x/scale), x1=(x0+1)%n, dx=x%scale/scale
          const u=grid[x0+y0]*(1-dx)+grid[x1+y0]*dx, v=grid[x0+y1]*(1-dx)+grid[x1+y1]*dx
          noise[x+y*N]+=(u*(1-dy)+v*dy)*(scale>=32?36:25)
        }
      }
    }
    const data=ctx.getImageData(0,0,N,N)
    for(let i=0;i<noise.length;i++) {
      const ripple=textile ? (i%2 ? 4 : -5) + (Math.floor(i/N)%3 ? 5 : -8) : noise[i]
      const delta=(random()-.5)*(textile?18:40)+ripple
      for(let c=0;c<3;c++) data.data[i*4+c]+=delta
    }
    ctx.putImageData(data,0,0)
    const map=new T.CanvasTexture(canvas)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const make = options => new T.MeshStandardMaterial({vertexColors:true,roughness:.94, ...options})
  const result={}
  for(const name of ['stone','wood','clay','wool','canvas','rug','banner']) {
    const map=surface(name)
    const bumpScale={stone:.11,wood:.02,clay:.036}[name]
    result[name]=make({map,...(bumpScale?{bumpMap:map,bumpScale}:{side:T.DoubleSide})})
  }
  result.pottery=make({roughness:.68})
  result.brass=make({metalness:.42,roughness:.39})
  result.lit=make({emissive:0xff9e3e,emissiveIntensity:1})
  return result
}
